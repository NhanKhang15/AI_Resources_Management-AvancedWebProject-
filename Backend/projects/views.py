from django.db.models import Prefetch
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .models import Project, WorkspaceComment
from companies.models import Company, Department
from integrations.google_drive import create_drive_folder, get_root_folder_id, trash_drive_item, run_async_drive_op
from tasks.models import Task
from tasks.serializers import progress_percent_of_tasks
from tasks.notifications import _task_company_id
from employees.services import get_employee_from_request, employee_has_company_access


@api_view(['POST'])
def create_project(request):
    name = request.data.get('name')
    proj_status = request.data.get('status', 'Triển khai')
    company_id = request.data.get('company_id')
    department_id = request.data.get('department_id')
    parent_id = request.data.get('parent_id')

    if not name or not name.strip():
        return Response({'detail': 'Tên folder / dự án không được để trống'}, status=status.HTTP_400_BAD_REQUEST)

    company = None
    department = None
    parent = None

    if parent_id:
        try:
            parent = Project.objects.get(id=parent_id)
            company = parent.company
            department = parent.department
        except Project.DoesNotExist:
            return Response({'detail': 'Folder cha không tồn tại'}, status=status.HTTP_404_NOT_FOUND)

    if department_id and not department:
        try:
            department = Department.objects.get(id=department_id)
            if not company:
                company = department.company
        except Department.DoesNotExist:
            return Response({'detail': 'Phòng ban không tồn tại'}, status=status.HTTP_404_NOT_FOUND)

    if company_id and not company:
        try:
            company = Company.objects.get(id=company_id)
        except Company.DoesNotExist:
            return Response({'detail': 'Công ty không tồn tại'}, status=status.HTTP_404_NOT_FOUND)

    if not company:
        return Response({'detail': 'Không xác định được công ty tương ứng'}, status=status.HTTP_400_BAD_REQUEST)

    # Xác định parent folder trên Google Drive
    drive_company_id = company.drive_account_company_id
    drive_folder_id = None
    drive_folder_url = None
    parent_drive_folder_id = None
    if parent and parent.drive_folder_id:
        parent_drive_folder_id = parent.drive_folder_id
    elif department and department.drive_folder_id:
        parent_drive_folder_id = department.drive_folder_id
    elif company and company.drive_folder_id:
        parent_drive_folder_id = company.drive_folder_id
    else:
        parent_drive_folder_id = get_root_folder_id(drive_company_id)

    if parent_drive_folder_id:
        try:
            drive_res = create_drive_folder(drive_company_id, name.strip(), parent_drive_folder_id)
            drive_folder_id = drive_res.get('id')
            drive_folder_url = drive_res.get('webViewLink')
        except Exception as e:
            print(f"Error creating project Drive folder: {e}")

    order_index = request.data.get('order_index', 0)

    project = Project.objects.create(
        company=company,
        department=department,
        parent=parent,
        name=name.strip(),
        status=proj_status,
        order_index=order_index if isinstance(order_index, int) else 0,
        drive_folder_id=drive_folder_id,
        drive_folder_url=drive_folder_url,
    )

    res_data = {
        'id': str(project.id),
        'type': 'project',
        'name': project.name,
        'status': project.status,
        'company_id': str(company.id),
        'department_id': str(department.id) if department else None,
        'order_index': project.order_index,
        'drive_folder_id': project.drive_folder_id,
        'drive_folder_url': project.drive_folder_url,
        'children': []
    }
    return Response(res_data, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
def project_detail(request, pk):
    try:
        project = Project.objects.get(id=pk)
    except Project.DoesNotExist:
        return Response({'detail': 'Dự án không tồn tại'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'PATCH':
        name = request.data.get('name')
        if name is not None:
            if not name.strip():
                return Response({'detail': 'Tên folder / dự án không được để trống'}, status=status.HTTP_400_BAD_REQUEST)
            new_name = name.strip()
            if new_name != project.name and project.drive_folder_id:
                from integrations.google_drive import rename_drive_item
                run_async_drive_op(rename_drive_item, project.company.drive_account_company_id, project.drive_folder_id, new_name)
            project.name = new_name
        if 'status' in request.data:
            project.status = request.data.get('status')
        if 'order_index' in request.data:
            project.order_index = request.data.get('order_index') or 0
        project.save()
        return Response({
            'id': str(project.id),
            'type': 'project',
            'name': project.name,
            'status': project.status,
            'order_index': project.order_index,
            'drive_folder_id': project.drive_folder_id,
            'drive_folder_url': project.drive_folder_url,
        })

    if project.drive_folder_id:
        run_async_drive_op(trash_drive_item, project.company.drive_account_company_id, project.drive_folder_id)
    project.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET'])
def project_options(request):
    """
    Endpoint siêu nhẹ trả danh sách dự án phẳng để phục vụ dropdown lọc (ở trang Tasks, Dashboard, v.v.).
    """
    company_id = request.query_params.get('company_id')
    department_id = request.query_params.get('department_id')

    # company_id trước đây là filter tuỳ chọn — bỏ trống (hoặc chỉ truyền
    # department_id) thì trả về TOÀN BỘ dự án của mọi công ty (audit bảo
    # mật). Suy company_id từ department_id nếu cần, rồi bắt buộc xác minh
    # nhân viên thuộc đúng công ty đó.
    if not company_id and department_id:
        dept = Department.objects.filter(id=department_id).first()
        company_id = str(dept.company_id) if dept else None
    if not employee_has_company_access(request, company_id):
        return Response({'detail': 'Thiếu hoặc không có quyền truy cập company_id'}, status=status.HTTP_403_FORBIDDEN)

    # Gộp cả công ty con (đệ quy) — khớp đúng số folder hiển thị bên trang
    # Dự án → Thư mục (company_tree cũng duyệt sub-companies đệ quy).
    company_ids = [company_id]
    frontier = [company_id]
    while frontier:
        child_ids = list(Company.objects.filter(parent_id__in=frontier).values_list('id', flat=True))
        company_ids.extend(child_ids)
        frontier = child_ids
    qs = Project.objects.filter(company_id__in=company_ids)
    if department_id:
        qs = qs.filter(department_id=department_id)

    qs = qs.order_by('order_index', 'name').prefetch_related(
        Prefetch(
            'tasks',
            # % tiến độ dự án phải khớp công thức dùng ở trang Dự án (progress_percent_of_tasks/leaf_progress,
            # theo checklist/việc con) — không tự tính lại theo kiểu đếm phẳng ở frontend (dễ lệch số).
            queryset=Task.objects.filter(parent__isnull=True).prefetch_related('checklist_items', 'children__checklist_items'),
            to_attr='top_tasks',
        ),
    )
    data = [
        {
            'id': str(p.id),
            'name': p.name,
            'status': p.status,
            'company_id': str(p.company_id),
            'department_id': str(p.department_id) if p.department_id else None,
            'parent_id': str(p.parent_id) if p.parent_id else None,
            'progress_percent': progress_percent_of_tasks(p.top_tasks),
        }
        for p in qs
    ]
    return Response(data)


def _serialize_workspace_comment(cm):
    return {
        'id': cm.id,
        'author_name': cm.author.full_name if cm.author_id else 'Ẩn danh',
        'content': cm.content,
        'is_internal': cm.is_internal,
        'created_at': cm.created_at,
    }


@api_view(['GET', 'POST'])
def workspace_comments_view(request):
    """Trao đổi nội bộ/khách hàng ở trang Dự án › Thư mục — gắn vào đúng 1
    Project hoặc 1 Task, khớp `nodeKey` ("project-<id>"/"task-<id>") bên
    frontend (xem WorkspaceBrowser.tsx)."""
    project_id = request.query_params.get('project_id') or request.data.get('project_id')
    task_id = request.query_params.get('task_id') or request.data.get('task_id')
    if not project_id and not task_id:
        return Response({'detail': 'Thiếu project_id hoặc task_id'}, status=status.HTTP_400_BAD_REQUEST)

    # Trước đây không xác minh người gọi có quyền trên project_id/task_id được
    # truyền lên hay không (audit bảo mật) — suy company từ đúng đối tượng rồi
    # kiểm tra nhân viên thuộc công ty đó.
    if project_id:
        project = Project.objects.filter(id=project_id).only('id', 'company_id').first()
        if not project:
            return Response({'detail': 'Dự án không tồn tại'}, status=status.HTTP_404_NOT_FOUND)
        target_company_id = project.company_id
    else:
        task = Task.objects.filter(id=task_id).first()
        if not task:
            return Response({'detail': 'Công việc không tồn tại'}, status=status.HTTP_404_NOT_FOUND)
        target_company_id = _task_company_id(task)
    if not employee_has_company_access(request, target_company_id):
        return Response({'detail': 'Bạn không có quyền truy cập'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'POST':
        content = (request.data.get('content') or '').strip()
        if not content:
            return Response({'detail': 'Nội dung không được để trống'}, status=status.HTTP_400_BAD_REQUEST)
        author = get_employee_from_request(request)
        comment = WorkspaceComment.objects.create(
            project_id=project_id or None,
            task_id=task_id or None,
            author=author,
            content=content,
            is_internal=bool(request.data.get('is_internal', True)),
        )
        return Response(_serialize_workspace_comment(comment), status=status.HTTP_201_CREATED)

    qs = WorkspaceComment.objects.all()
    qs = qs.filter(project_id=project_id) if project_id else qs.filter(task_id=task_id)
    is_internal = request.query_params.get('is_internal')
    if is_internal is not None:
        qs = qs.filter(is_internal=is_internal.lower() in ('true', '1'))
    return Response([_serialize_workspace_comment(cm) for cm in qs.select_related('author')])

