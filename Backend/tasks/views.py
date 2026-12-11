from django.db.models import F, Q, Case, When, Value, IntegerField, Max
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .models import Task, TaskAssignment, TaskChecklistItem
from .serializers import TaskFlatSerializer, TaskTreeSerializer, TaskChecklistItemSerializer
from .notifications import notify_task_event, _task_company_id, _task_recipients
from .recurrence import spawn_next_occurrence
from .labels import status_label
from projects.models import Project
from employees.models import Employee
from companies.models import Department
from employees.services import get_employee_from_request, employee_has_company_access

VALID_STATUSES = {choice[0] for choice in Task.STATUS_CHOICES}


def _descendant_ids(task):
    ids = set()
    stack = list(task.children.all())
    while stack:
        node = stack.pop()
        ids.add(node.id)
        stack.extend(node.children.all())
    return ids


def _build_paginated_task_response(qs, request):
    status_param = request.query_params.get('status')
    if status_param and status_param.strip() and status_param.lower() != 'all':
        qs = qs.filter(status=status_param.strip())

    search_param = request.query_params.get('search', '').strip()
    if search_param:
        qs = qs.filter(name__icontains=search_param)

    project_id = request.query_params.get('project_id')
    if project_id:
        qs = qs.filter(project_id=project_id)

    department_id = request.query_params.get('department_id')
    if department_id:
        # department giờ là FK trực tiếp trên Task (không còn suy ra qua
        # assignments), nên lọc thẳng, không cần join/distinct nữa.
        qs = qs.filter(department_id=department_id)

    flag_filter = request.query_params.get('flag_filter', '').strip().lower()
    if flag_filter == 'flag':
        qs = qs.filter(is_flagged=True)
    elif flag_filter == 'problem':
        qs = qs.filter(is_problem=True)
    elif flag_filter == 'overdue':
        today = timezone.now().date()
        qs = qs.filter(due_date__lt=today, is_completed=False)
    elif flag_filter == 'auto':
        qs = qs.filter(can_automate=True)

    ordering = request.query_params.get('ordering', '').strip()
    ORDER_MAP = {
        'due_date': F('due_date').asc(nulls_last=True),
        'due_date_asc': F('due_date').asc(nulls_last=True),
        '-due_date': F('due_date').desc(nulls_last=True),
        'due_date_desc': F('due_date').desc(nulls_last=True),
        'created_at': 'created_at',
        'created_at_asc': 'created_at',
        '-created_at': '-created_at',
        'created_at_desc': '-created_at',
        'name': 'name',
        'name_asc': 'name',
        '-name': '-name',
        'name_desc': '-name',
        'status': 'status',
        'status_asc': 'status',
        '-status': '-status',
        'status_desc': '-status',
        # FK trực tiếp trên Task (project, pic, department) nên order_by qua
        # quan hệ được thẳng, không cần subquery nữa.
        'project_asc': F('project__name').asc(nulls_last=True),
        'project_desc': F('project__name').desc(nulls_last=True),
        'pic_asc': F('pic__full_name').asc(nulls_last=True),
        'pic_desc': F('pic__full_name').desc(nulls_last=True),
        'department_asc': F('department__name').asc(nulls_last=True),
        'department_desc': F('department__name').desc(nulls_last=True),
        # "% hoàn thành" hiển thị trên FE chỉ có 2 mức 0%/100% theo is_completed
        # (xem TaskTable.tsx) nên dùng thẳng cờ này làm khoá sắp xếp.
        'progress_asc': F('is_completed').asc(),
        'progress_desc': F('is_completed').desc(),
    }

    if ordering in ('alert_asc', 'alert_desc'):
        # "Cảnh báo" cũng là giá trị suy ra (AlertTag ở FE): xếp hạng mức độ
        # khẩn cấp — Trễ hạn (0) → chưa có cảnh báo (1) → Hoàn tất (2).
        today = timezone.now().date()
        qs = qs.annotate(
            alert_rank=Case(
                When(is_completed=True, then=Value(2)),
                When(due_date__lt=today, then=Value(0)),
                default=Value(1),
                output_field=IntegerField(),
            )
        )
        alert_order = 'alert_rank' if ordering == 'alert_asc' else '-alert_rank'
        qs = qs.order_by(alert_order, 'created_at')
    else:
        order_expr = ORDER_MAP.get(ordering, F('due_date').asc(nulls_last=True))
        if isinstance(order_expr, str):
            qs = qs.order_by(order_expr)
        else:
            qs = qs.order_by(order_expr, 'created_at')

    total_count = qs.count()

    has_limit_param = 'limit' in request.query_params
    has_offset_param = 'offset' in request.query_params
    has_page_param = 'page' in request.query_params

    try:
        limit = min(int(request.query_params.get('limit', 10)), 100)
    except ValueError:
        limit = 10

    try:
        offset = max(int(request.query_params.get('offset', 0)), 0)
    except ValueError:
        offset = 0

    page_qs = qs.select_related('project', 'pic', 'department').prefetch_related(
        'assignments__employee', 'checklist_items', 'children__checklist_items'
    )[offset:offset + limit]
    serialized_data = TaskFlatSerializer(page_qs, many=True).data

    if has_limit_param or has_offset_param or has_page_param:
        return Response({
            'total': total_count,
            'limit': limit,
            'offset': offset,
            'has_more': (offset + limit) < total_count,
            'results': serialized_data
        })

    return Response(serialized_data)


@api_view(['POST'])
def create_task(request):
    name = request.data.get('name')
    if not name or not name.strip():
        return Response({'detail': 'The task name can\'t be empty'}, status=status.HTTP_400_BAD_REQUEST)

    parent = None
    parent_id = request.data.get('parent_id')

    department = None
    department_id = request.data.get('department_id')
    if department_id:
        try:
            department = Department.objects.get(id=department_id)
        except Department.DoesNotExist:
            return Response({'detail': 'Department not found'}, status=status.HTTP_404_NOT_FOUND)

    if parent_id:
        try:
            parent = Task.objects.get(id=parent_id)
        except Task.DoesNotExist:
            return Response({'detail': 'Parent task not found'}, status=status.HTTP_404_NOT_FOUND)
        project = parent.project
        if not department and parent.department:
            department = parent.department
    else:
        project_id = request.data.get('project_id')
        if project_id:
            try:
                project = Project.objects.get(id=project_id)
            except Project.DoesNotExist:
                return Response({'detail': 'Project not found'}, status=status.HTTP_404_NOT_FOUND)
        elif department:
            # Lấy dự án đầu tiên của công ty thuộc phòng ban, hoặc tạo dự án chung
            project = department.company.projects.order_by('order_index').first()
            if not project:
                project = Project.objects.create(
                    company=department.company,
                    name=f"General project - {department.company.name}"
                )
        else:
            return Response({'detail': 'Choose a project or a department'}, status=status.HTTP_400_BAD_REQUEST)

    pic = None
    pic_id = request.data.get('pic_id')
    if pic_id:
        try:
            pic = Employee.objects.get(id=pic_id)
        except Employee.DoesNotExist:
            return Response({'detail': 'Owner not found'}, status=status.HTTP_404_NOT_FOUND)

    drive_file_id = None
    drive_file_url = None
    task_company = (project.company if project else None) or (department.company if department else None)
    drive_company_id = task_company.drive_account_company_id if task_company else None
    parent_drive_folder_id = None
    if project and project.drive_folder_id:
        parent_drive_folder_id = project.drive_folder_id
    elif department and department.drive_folder_id:
        parent_drive_folder_id = department.drive_folder_id
    elif project and project.company and project.company.drive_folder_id:
        parent_drive_folder_id = project.company.drive_folder_id
    elif department and department.company and department.company.drive_folder_id:
        parent_drive_folder_id = department.company.drive_folder_id
    elif drive_company_id:
        from integrations.google_drive import get_root_folder_id
        parent_drive_folder_id = get_root_folder_id(drive_company_id)

    raw_status = request.data.get('status', 'Cần làm')
    task_status = raw_status if raw_status in VALID_STATUSES else 'Cần làm'
    due_date = request.data.get('due_date') or None
    order_index = request.data.get('order_index', 0)

    if parent_drive_folder_id:
        try:
            from integrations.google_drive import create_task_google_doc
            meta = {
                'company': department.company.name if (department and department.company) else (project.company.name if (project and project.company) else ''),
                'department': department.name if department else '',
                'project': project.name if project else '',
                'pic': pic.full_name if pic else '',
                'status': task_status,
                'notes': (request.data.get('notes') or '').strip()
            }
            drive_res = create_task_google_doc(drive_company_id, name.strip(), parent_drive_folder_id, meta)
            drive_file_id = drive_res.get('id')
            drive_file_url = drive_res.get('webViewLink')
        except Exception as e:
            print(f"Error creating Google Doc for task: {e}")

    task = Task.objects.create(
        project=project,
        parent=parent,
        name=name.strip(),
        status=task_status,
        is_completed=(task_status == 'Hoàn thành'),
        completed_at=timezone.now() if task_status == 'Hoàn thành' else None,
        due_date=due_date,
        order_index=order_index if isinstance(order_index, int) else 0,
        pic=pic,
        department=department,
        is_milestone=bool(request.data.get('is_milestone', False)),
        is_flagged=bool(request.data.get('is_flagged', False)),
        is_problem=bool(request.data.get('is_problem', False)),
        can_automate=bool(request.data.get('can_automate', False)),
        effort_points=request.data.get('effort_points') or None,
        notes=(request.data.get('notes') or '').strip(),
        drive_file_id=drive_file_id,
        drive_file_url=drive_file_url,
    )

    assignee_ids = request.data.get('assignee_ids', [])
    if isinstance(assignee_ids, list) and assignee_ids:
        for emp_id in assignee_ids:
            try:
                emp = Employee.objects.get(id=emp_id)
                TaskAssignment.objects.get_or_create(task=task, employee=emp, defaults={'role': 'assignee'})
            except Employee.DoesNotExist:
                pass

    actor = get_employee_from_request(request)
    # Không loại actor khỏi người nhận ở đây (khác các notify_task_event khác):
    # nếu người tạo tự giao việc cho chính mình (PIC/assignee = actor), họ vẫn
    # phải được báo — trước đây bị loại nên tự giao việc cho mình sẽ im lặng.
    notify_task_event(
        task, actor, 'general',
        f"New task: {task.name}",
        body=f"{actor.full_name if actor else 'Someone'} assigned this task to you.",
        recipient_ids=_task_recipients(task),
    )

    return Response(TaskTreeSerializer(task).data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PATCH', 'DELETE'])
def task_detail(request, pk):
    try:
        task = Task.objects.get(id=pk)
    except Task.DoesNotExist:
        return Response({'detail': 'Task not found'}, status=status.HTTP_404_NOT_FOUND)

    # Trước đây bất kỳ user đã đăng nhập nào biết UUID task là xem/sửa/xoá được,
    # kể cả task của công ty khác (audit bảo mật) — chặn ở đây, trước mọi nhánh.
    task_company_id = _task_company_id(task)
    if task_company_id and not employee_has_company_access(request, task_company_id):
        return Response({'detail': 'You don\'t have access to this task'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        return Response(TaskTreeSerializer(task).data)

    if request.method == 'DELETE':
        from events.models import Notification
        actor = get_employee_from_request(request)
        company_id = _task_company_id(task)
        recipient_ids = _task_recipients(task, exclude_employee_id=actor.id if actor else None)
        task_name = task.name

        if task.drive_file_id:
            from integrations.google_drive import trash_drive_item, run_async_drive_op
            run_async_drive_op(trash_drive_item, task.drive_account_company_id, task.drive_file_id)
        task_id_before_delete = task.id
        task.delete()

        if company_id and recipient_ids:
            Notification.objects.bulk_create([
                Notification(
                    company_id=company_id,
                    recipient_id=rid,
                    type='general',
                    icon_key='task',
                    title=f"Task deleted: {task_name}",
                    body=f"{actor.full_name if actor else 'Someone'} deleted this task.",
                    related_table='tasks',
                    related_id=str(task_id_before_delete),
                    triggered_by=actor,
                )
                for rid in recipient_ids
            ])
        return Response(status=status.HTTP_204_NO_CONTENT)

    data = request.data
    changed_labels = []

    # Phụ thuộc giữa các việc (trang Mẫu việc, Panel 3): việc bị chặn không được
    # chuyển "Đang làm"/"Hoàn thành" cho tới khi mọi việc nó phụ thuộc đã xong.
    wants_progress = data.get('status') in ('Đang làm', 'Hoàn thành') or data.get('is_completed') is True
    if wants_progress:
        blocking_names = [
            dep.depends_on.name for dep in task.dependencies.select_related('depends_on').all()
            if not dep.depends_on.is_completed
        ]
        if blocking_names:
            return Response(
                {'detail': f"This task is blocked by: {', '.join(blocking_names)}. Finish those first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    if 'name' in data:
        if not data['name'] or not str(data['name']).strip():
            return Response({'detail': 'The task name can\'t be empty'}, status=status.HTTP_400_BAD_REQUEST)
        new_name = data['name'].strip()
        if new_name != task.name and task.drive_file_id:
            from integrations.google_drive import rename_drive_item, run_async_drive_op
            run_async_drive_op(rename_drive_item, task.drive_account_company_id, task.drive_file_id, new_name)
        if new_name != task.name:
            changed_labels.append(f"renamed it to \"{new_name}\"")
        task.name = new_name

    if 'status' in data:
        if data['status'] not in VALID_STATUSES:
            return Response({'detail': f'Invalid status (allowed: {sorted(VALID_STATUSES)})'}, status=status.HTTP_400_BAD_REQUEST)
        if data['status'] != task.status:
            changed_labels.append(f"changed the status to {status_label(data['status'])}")
        task.status = data['status']

    just_completed = False
    if 'is_completed' in data:
        was_completed = task.is_completed
        task.is_completed = data['is_completed']
        just_completed = task.is_completed and not was_completed
        if task.is_completed and not was_completed:
            task.completed_at = timezone.now()
            changed_labels.append("marked it done")
        elif not task.is_completed and was_completed:
            task.completed_at = None
            changed_labels.append("marked it not done")
        if task.is_completed and 'status' not in data:
            task.status = 'Hoàn thành'
        elif not task.is_completed and 'status' not in data:
            task.status = 'Cần làm'

    if 'pic_id' in data:
        pic_id = data['pic_id']
        if not pic_id:
            task.pic = None
            changed_labels.append("removed the owner")
        else:
            try:
                task.pic = Employee.objects.get(id=pic_id)
                changed_labels.append(f"giao cho {task.pic.full_name}")
            except Employee.DoesNotExist:
                return Response({'detail': 'Owner not found'}, status=status.HTTP_404_NOT_FOUND)

    if 'assignee_ids' in data:
        assignee_ids = data['assignee_ids'] or []
        if not isinstance(assignee_ids, list):
            return Response({'detail': 'assignee_ids must be a list'}, status=status.HTTP_400_BAD_REQUEST)
        existing_ids = set(task.assignments.values_list('employee_id', flat=True))
        new_ids = set(assignee_ids)
        to_remove = existing_ids - new_ids
        to_add = new_ids - existing_ids
        if to_remove:
            task.assignments.filter(employee_id__in=to_remove).delete()
        for emp_id in to_add:
            try:
                emp = Employee.objects.get(id=emp_id)
                TaskAssignment.objects.get_or_create(task=task, employee=emp, defaults={'role': 'assignee'})
            except Employee.DoesNotExist:
                pass
        if to_remove or to_add:
            changed_labels.append("changed the collaborators")

    if 'department_id' in data:
        department_id = data['department_id']
        if not department_id:
            task.department = None
        else:
            try:
                task.department = Department.objects.get(id=department_id)
            except Department.DoesNotExist:
                return Response({'detail': 'Department not found'}, status=status.HTTP_404_NOT_FOUND)
        changed_labels.append("changed the department")

    if 'is_milestone' in data:
        task.is_milestone = bool(data['is_milestone'])

    if 'is_flagged' in data:
        task.is_flagged = bool(data['is_flagged'])
        changed_labels.append("flagged it as important" if task.is_flagged else "removed the important flag")

    if 'is_problem' in data:
        task.is_problem = bool(data['is_problem'])
        changed_labels.append("marked it as having an issue" if task.is_problem else "cleared the issue")

    if 'can_automate' in data:
        task.can_automate = bool(data['can_automate'])

    if 'effort_points' in data:
        task.effort_points = data['effort_points'] or None

    if 'estimate_hours' in data:
        task.estimate_hours = data['estimate_hours'] if data['estimate_hours'] not in ('', None) else None

    if 'notes' in data:
        task.notes = (data['notes'] or '').strip()
        changed_labels.append("updated the notes")

    if 'due_date' in data:
        task.due_date = data['due_date'] or None
        changed_labels.append("changed the due date")

    if 'parent_id' in data:
        new_parent_id = data['parent_id']
        if not new_parent_id:
            task.parent = None
        else:
            if new_parent_id == task.id:
                return Response({'detail': 'A task can\'t be its own parent'}, status=status.HTTP_400_BAD_REQUEST)
            try:
                new_parent = Task.objects.get(id=new_parent_id)
            except Task.DoesNotExist:
                return Response({'detail': 'Parent task not found'}, status=status.HTTP_404_NOT_FOUND)
            if new_parent.id in _descendant_ids(task):
                return Response({'detail': 'A subtask can\'t become its parent\'s parent (that would create a loop)'}, status=status.HTTP_400_BAD_REQUEST)
            task.parent = new_parent
            task.project = new_parent.project

    task.save()

    if just_completed:
        spawn_next_occurrence(task)

    if changed_labels:
        actor = get_employee_from_request(request)
        notif_type = 'task_completed' if task.is_completed and 'is_completed' in data or data.get('status') == 'Hoàn thành' else 'general'
        notify_task_event(
            task, actor, notif_type,
            f"Task updated: {task.name}",
            body=f"{actor.full_name if actor else 'Someone'} {', '.join(changed_labels)}.",
        )

    return Response(TaskTreeSerializer(task).data)


@api_view(['PATCH'])
def reorder_tasks(request):
    task_ids = request.data.get('taskIds', [])
    new_parent_target = request.data.get('newProjectId')
    new_index = request.data.get('newIndex', 0)

    if not new_parent_target:
        return Response({'detail': 'Invalid target'}, status=status.HTTP_400_BAD_REQUEST)

    project = Project.objects.filter(id=new_parent_target).first()
    department = Department.objects.filter(id=new_parent_target).first()
    parent_task = Task.objects.filter(id=new_parent_target).first()

    if not project and not department and not parent_task:
        return Response({'detail': 'Target not found'}, status=status.HTTP_404_NOT_FOUND)

    for idx, tid in enumerate(task_ids):
        task = Task.objects.filter(id=tid).first()
        proj_item = Project.objects.filter(id=tid).first()

        if task:
            target_drive_folder_id = None
            if project:
                task.project = project
                task.department = project.department
                task.parent = None
                task.order_index = new_index + idx
                task.save()
                target_drive_folder_id = project.drive_folder_id
            elif department:
                task.department = department
                task.project = None
                task.parent = None
                task.order_index = new_index + idx
                task.save()
                target_drive_folder_id = department.drive_folder_id
            elif parent_task:
                if parent_task.id != task.id:
                    task.parent = parent_task
                    task.project = parent_task.project
                    task.department = parent_task.department
                    task.order_index = new_index + idx
                    task.save()
                    target_drive_folder_id = parent_task.project.drive_folder_id if parent_task.project else None

            if task.drive_file_id and target_drive_folder_id:
                from integrations.google_drive import move_drive_item, run_async_drive_op
                run_async_drive_op(move_drive_item, task.drive_account_company_id, task.drive_file_id, target_drive_folder_id)

        elif proj_item:
            target_drive_folder_id = None
            if department:
                proj_item.department = department
                proj_item.parent = None
                proj_item.order_index = new_index + idx
                proj_item.save()
                target_drive_folder_id = department.drive_folder_id
            elif project:
                if project.id != proj_item.id:
                    proj_item.parent = project
                    proj_item.department = project.department
                    proj_item.order_index = new_index + idx
                    proj_item.save()
                    target_drive_folder_id = project.drive_folder_id

            if proj_item.drive_folder_id and target_drive_folder_id:
                from integrations.google_drive import move_drive_item, run_async_drive_op
                run_async_drive_op(move_drive_item, proj_item.company.drive_account_company_id, proj_item.drive_folder_id, target_drive_folder_id)

    return Response({'detail': 'Reordered successfully'}, status=status.HTTP_200_OK)


@api_view(['GET'])
def my_tasks_view(request):
    employee = getattr(request.user, 'employee', None)
    if employee is None:
        return Response({'detail': 'This account isn\'t linked to an employee'}, status=status.HTTP_404_NOT_FOUND)

    company_id = request.query_params.get('company_id')
    # "Của tôi" = việc mình là người phụ trách (PIC) HOẶC người phối hợp
    # (assignment) — trước đây chỉ lọc theo assignments nên việc chỉ gán PIC
    # (không kèm assignee) bị thiếu khỏi Checklist của tôi.
    qs = Task.objects.filter(Q(pic=employee) | Q(assignments__employee=employee)).distinct()
    if company_id:
        qs = qs.filter(project__company_id=company_id)

    return _build_paginated_task_response(qs, request)


@api_view(['GET'])
def department_tasks_view(request):
    employee = getattr(request.user, 'employee', None)
    if employee is None:
        return Response({'detail': 'This account isn\'t linked to an employee'}, status=status.HTTP_404_NOT_FOUND)

    dept_ids = list(employee.employee_departments.values_list('department_id', flat=True))
    if not dept_ids:
        has_pagination = 'limit' in request.query_params or 'offset' in request.query_params or 'page' in request.query_params
        if has_pagination:
            return Response({'total': 0, 'limit': 10, 'offset': 0, 'has_more': False, 'results': []})
        return Response([])

    company_id = request.query_params.get('company_id')
    qs = Task.objects.filter(
        assignments__employee__employee_departments__department_id__in=dept_ids
    ).distinct()
    if company_id:
        qs = qs.filter(project__company_id=company_id)

    return _build_paginated_task_response(qs, request)


@api_view(['GET'])
def all_tasks_view(request):
    company_id = request.query_params.get('company_id')
    # company_id trước đây là filter tuỳ chọn — bỏ trống thì trả về TOÀN BỘ
    # task của mọi công ty trong hệ thống (audit bảo mật). Bắt buộc + xác minh
    # nhân viên thuộc đúng công ty đó.
    if not employee_has_company_access(request, company_id):
        return Response({'detail': 'company_id is missing or you don\'t have access to it'}, status=status.HTTP_403_FORBIDDEN)
    qs = Task.objects.filter(project__company_id=company_id)

    return _build_paginated_task_response(qs, request)


@api_view(['POST'])
def create_task_assignment(request):
    task_id = request.data.get('task_id')
    employee_id = request.data.get('employee_id')
    role = request.data.get('role', 'assignee')

    try:
        task = Task.objects.get(id=task_id)
        employee = Employee.objects.get(id=employee_id)
    except (Task.DoesNotExist, Employee.DoesNotExist):
        return Response({'detail': 'Task or employee not found'}, status=status.HTTP_404_NOT_FOUND)

    assignment, created = TaskAssignment.objects.get_or_create(
        task=task,
        employee=employee,
        role=role
    )
    return Response({'id': str(assignment.id), 'role': assignment.role}, status=status.HTTP_201_CREATED)


@api_view(['POST'])
def task_remind_view(request, pk):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    try:
        task = Task.objects.get(id=pk)
    except Task.DoesNotExist:
        return Response({'detail': 'Task not found'}, status=status.HTTP_404_NOT_FOUND)

    due_note = f" (due {task.due_date})" if task.due_date else ""
    notify_task_event(
        task, employee, 'overdue_task',
        f"Overdue reminder: {task.name}",
        body=f"{employee.full_name} is reminding you that \"{task.name}\" is overdue{due_note}.",
    )
    return Response({'detail': 'Reminder sent'})


@api_view(['GET', 'POST'])
def task_checklist(request, task_id):
    try:
        task = Task.objects.get(id=task_id)
    except Task.DoesNotExist:
        return Response({'detail': 'Task not found'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'POST':
        text = (request.data.get('text') or '').strip()
        if not text:
            return Response({'detail': 'The checklist item can\'t be empty'}, status=status.HTTP_400_BAD_REQUEST)
        max_order = task.checklist_items.aggregate(m=Max('order_index'))['m'] or 0
        item = TaskChecklistItem.objects.create(task=task, text=text, order_index=max_order + 1)

        actor = get_employee_from_request(request)
        notify_task_event(
            task, actor, 'general', f"New checklist item: {task.name}",
            body=f"{actor.full_name if actor else 'Someone'} added \"{text}\".",
        )
        return Response(TaskChecklistItemSerializer(item).data, status=status.HTTP_201_CREATED)

    items = task.checklist_items.all()
    return Response(TaskChecklistItemSerializer(items, many=True).data)


@api_view(['PATCH', 'DELETE'])
def checklist_item_detail(request, pk):
    try:
        item = TaskChecklistItem.objects.get(id=pk)
    except TaskChecklistItem.DoesNotExist:
        return Response({'detail': 'Checklist item not found'}, status=status.HTTP_404_NOT_FOUND)

    actor = get_employee_from_request(request)

    if request.method == 'DELETE':
        task, text = item.task, item.text
        item.delete()
        notify_task_event(
            task, actor, 'general', f"Checklist: {task.name}",
            body=f"{actor.full_name if actor else 'Someone'} removed \"{text}\".",
        )
        return Response(status=status.HTTP_204_NO_CONTENT)

    data = request.data
    if 'text' in data:
        text = (data.get('text') or '').strip()
        if not text:
            return Response({'detail': 'The checklist item can\'t be empty'}, status=status.HTTP_400_BAD_REQUEST)
        item.text = text
    if 'is_checked' in data:
        new_checked = bool(data['is_checked'])
        if new_checked != item.is_checked:
            item.is_checked = new_checked
            remaining = item.task.checklist_items.exclude(id=item.id).filter(is_checked=False).count()
            all_done = new_checked and remaining == 0
            notify_task_event(
                item.task, actor,
                'task_completed' if all_done else 'general',
                f"Checklist: {item.task.name}",
                body=(
                    f"{actor.full_name if actor else 'Someone'} finished the checklist (last item: \"{item.text}\")."
                    if all_done else
                    f"{actor.full_name if actor else 'Someone'} {'checked' if new_checked else 'unchecked'} \"{item.text}\"."
                ),
            )
    if 'order_index' in data:
        item.order_index = data['order_index']
    item.save()
    return Response(TaskChecklistItemSerializer(item).data)
