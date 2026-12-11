"""Định nghĩa function-calling tools cho Trợ lý AI: schema (OpenAI chuẩn) +
hàm thực thi tương ứng. Mỗi hàm nhận (employee, company_id, args) và trả về
dict JSON-serializable — luôn có khoá "ok"; khi ok=False, "error" giải thích
lý do (LLM đọc để hỏi lại người dùng) hoặc "candidates" khi tên bị mơ hồ.
"""
import ast
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from employees.models import Employee, EmployeeCompany
from events.models import Event
from events.services import create_event
from projects.models import Project
from tasks.models import Task, TaskAssignment


def _resolve_project(company_id, name_or_id):
    qs = Project.objects.filter(company_id=company_id)
    if not name_or_id:
        return None, []
    exact = qs.filter(id=name_or_id).first()
    if exact:
        return exact, []
    matches = list(qs.filter(name__icontains=name_or_id)[:6])
    if len(matches) == 1:
        return matches[0], []
    return None, matches


def _normalize_names(names):
    """Model nhỏ (vd Llama 8B local) hay trả mảng dạng chuỗi ("['Nam']" hoặc
    "Nam, Lan") thay vì mảng JSON — nếu lặp thẳng qua chuỗi sẽ thành từng ký tự
    và icontains khớp nhầm nhân viên bất kỳ."""
    if not names:
        return []
    if isinstance(names, str):
        try:
            parsed = ast.literal_eval(names)
        except (ValueError, SyntaxError):
            parsed = names.split(',')
        names = parsed if isinstance(parsed, (list, tuple)) else [parsed]
    return [str(n).strip() for n in names if str(n).strip()]


def _resolve_employees(company_id, names):
    resolved, unresolved = [], []
    emp_ids = EmployeeCompany.objects.filter(company_id=company_id).values_list('employee_id', flat=True)
    for name in _normalize_names(names):
        match = Employee.objects.filter(id__in=emp_ids, full_name__icontains=name).first()
        (resolved if match else unresolved).append(match or name)
    return resolved, unresolved


def tool_search_employees(employee, company_id, args):
    query = (args.get('query') or '').strip()
    if not query:
        return {"ok": False, "error": "Missing search term"}
    emp_ids = EmployeeCompany.objects.filter(company_id=company_id).values_list('employee_id', flat=True)
    matches = Employee.objects.filter(id__in=emp_ids, full_name__icontains=query)[:10]
    return {"ok": True, "data": [
        {"id": e.id, "full_name": e.full_name, "position_title": e.position_title} for e in matches
    ]}


def tool_list_projects(employee, company_id, args):
    qs = Project.objects.filter(company_id=company_id)
    if args.get('status'):
        qs = qs.filter(status=args['status'])
    data = []
    for p in qs:
        total = p.tasks.count()
        done = p.tasks.filter(is_completed=True).count()
        data.append({
            "id": p.id, "name": p.name, "status": p.status,
            "total_tasks": total, "completed_tasks": done,
            "progress_percent": round(done / total * 100, 1) if total else 0,
        })
    return {"ok": True, "data": data}


def tool_project_summary(employee, company_id, args):
    project, candidates = _resolve_project(company_id, args.get('project'))
    if project is None:
        if candidates:
            return {"ok": False, "error": "The project name is ambiguous; several projects match",
                     "candidates": [c.name for c in candidates]}
        return {"ok": False, "error": "No matching project found"}

    tasks = project.tasks.all()
    total = tasks.count()
    done = tasks.filter(is_completed=True).count()
    today = timezone.localdate()
    overdue = tasks.filter(is_completed=False, due_date__lt=today).count()

    # Dự báo đơn giản: ngoại suy tuyến tính theo tốc độ hoàn thành trung bình/ngày
    # kể từ ngày tạo dự án — chỉ mang tính tham khảo, bỏ qua khi chưa đủ dữ liệu.
    forecast = None
    days_elapsed = (today - project.created_at.date()).days
    if 0 < done < total and days_elapsed > 0:
        remaining_days = round((total - done) / (done / days_elapsed))
        forecast = str(today + timedelta(days=remaining_days))

    return {"ok": True, "data": {
        "project": project.name,
        "total_tasks": total,
        "completed_tasks": done,
        "overdue_tasks": overdue,
        "progress_percent": round(done / total * 100, 1) if total else 0,
        "estimated_completion_date": forecast,
    }}


def tool_list_my_tasks(employee, company_id, args):
    qs = Task.objects.filter(project__company_id=company_id, assignments__employee=employee).distinct()
    status_filter = args.get('status', 'all')
    if status_filter == 'pending':
        qs = qs.filter(is_completed=False)
    elif status_filter == 'completed':
        qs = qs.filter(is_completed=True)
    elif status_filter == 'overdue':
        qs = qs.filter(is_completed=False, due_date__lt=timezone.localdate())
    if args.get('project'):
        qs = qs.filter(project__name__icontains=args['project'])

    data = [{
        "id": t.id, "name": t.name, "project": t.project.name,
        "status": t.status, "is_completed": t.is_completed,
        "due_date": str(t.due_date) if t.due_date else None,
    } for t in qs.order_by('due_date')[:30]]
    return {"ok": True, "data": data}


def tool_list_events(employee, company_id, args):
    date_from = args.get('date_from') or str(timezone.localdate())
    date_to = args.get('date_to') or str(timezone.localdate() + timedelta(days=14))
    qs = Event.objects.filter(company_id=company_id, event_date__gte=date_from, event_date__lte=date_to)

    emp_dept_ids = employee.employee_departments.values_list('department_id', flat=True)
    visible = Q(type='meeting') & (
        Q(created_by=employee) |
        Q(invite_all_company=True) |
        Q(employee_invites__employee=employee) |
        Q(department_invites__department_id__in=emp_dept_ids)
    )
    visible |= Q(type__in=['personal', 'reminder'], created_by=employee)
    qs = qs.filter(visible).distinct().order_by('event_date', 'start_time')

    data = [{
        "id": e.id, "title": e.title, "type": e.type, "date": str(e.event_date),
        "start_time": str(e.start_time) if e.start_time else None,
        "end_time": str(e.end_time) if e.end_time else None,
        "location": e.location,
    } for e in qs[:30]]
    return {"ok": True, "data": data}


def tool_create_meeting(employee, company_id, args):
    event_type = args.get('type')
    title = args.get('title')
    event_date = args.get('event_date')
    if event_type not in ('meeting', 'personal'):
        return {"ok": False, "error": "Specify the event type: 'meeting' (company meeting) or 'personal'"}
    if not title or not event_date:
        return {"ok": False, "error": "Missing title or date"}

    resolved, unresolved = _resolve_employees(company_id, args.get('invited_employee_names'))

    try:
        event = create_event(
            data={
                "company_id": company_id,
                "type": event_type,
                "title": title,
                "content": args.get('content', ''),
                "event_date": event_date,
                "start_time": args.get('start_time'),
                "end_time": args.get('end_time'),
                "location": args.get('location'),
                "online_meeting_link": args.get('online_meeting_link'),
                "invite_all_company": bool(args.get('invite_all_company', False)),
            },
            creator=employee,
            invited_employee_ids=[e.id for e in resolved],
        )
    except ValueError as exc:
        return {"ok": False, "error": str(exc)}

    result = {"ok": True, "data": {"id": event.id, "title": event.title, "type": event.type, "date": str(event.event_date)}}
    if unresolved:
        result["warning"] = f"Employees not found: {', '.join(unresolved)}"
    return result


def tool_create_task(employee, company_id, args):
    project, candidates = _resolve_project(company_id, args.get('project'))
    if project is None:
        if candidates:
            return {"ok": False, "error": "The project name is ambiguous", "candidates": [c.name for c in candidates]}
        return {"ok": False, "error": "No matching project found"}

    name = (args.get('name') or '').strip()
    if not name:
        return {"ok": False, "error": "Missing task name"}

    task = Task.objects.create(project=project, name=name, due_date=args.get('due_date'))

    resolved, unresolved = _resolve_employees(company_id, args.get('assignee_names'))
    for emp in resolved:
        TaskAssignment.objects.get_or_create(task=task, employee=emp, role='assignee', defaults={'assigned_by': employee})

    result = {"ok": True, "data": {"id": task.id, "name": task.name, "project": project.name}}
    if unresolved:
        result["warning"] = f"Employees not found: {', '.join(unresolved)}"
    return result


TOOL_DISPATCH = {
    "search_employees": tool_search_employees,
    "list_projects": tool_list_projects,
    "project_summary": tool_project_summary,
    "list_my_tasks": tool_list_my_tasks,
    "list_events": tool_list_events,
    "create_meeting": tool_create_meeting,
    "create_task": tool_create_task,
}


def dispatch_tool(name, employee, company_id, args):
    fn = TOOL_DISPATCH.get(name)
    if fn is None:
        return {"ok": False, "error": f"Unknown tool: {name}"}
    return fn(employee, company_id, args)


TOOL_SCHEMAS = [
    {"type": "function", "function": {
        "name": "search_employees",
        "description": "Find employees by name in the current company. Use it to identify the right person before inviting them or assigning work.",
        "parameters": {"type": "object", "properties": {
            "query": {"type": "string", "description": "Full or partial employee name"},
        }, "required": ["query"]},
    }},
    {"type": "function", "function": {
        "name": "list_projects",
        "description": "List the company's projects with progress (% complete).",
        "parameters": {"type": "object", "properties": {
            "status": {"type": "string", "description": "Filter by project status (optional)"},
        }},
    }},
    {"type": "function", "function": {
        "name": "project_summary",
        "description": "Summarise one project's progress: task count, completed, overdue and forecast finish date.",
        "parameters": {"type": "object", "properties": {
            "project": {"type": "string", "description": "Project name or ID"},
        }, "required": ["project"]},
    }},
    {"type": "function", "function": {
        "name": "list_my_tasks",
        "description": "List the tasks assigned to the employee who is asking.",
        "parameters": {"type": "object", "properties": {
            "status": {"type": "string", "enum": ["all", "pending", "completed", "overdue"]},
            "project": {"type": "string", "description": "Filter by project name (optional)"},
        }},
    }},
    {"type": "function", "function": {
        "name": "list_events",
        "description": "List meetings and personal events in a date range.",
        "parameters": {"type": "object", "properties": {
            "date_from": {"type": "string", "description": "YYYY-MM-DD, defaults to today"},
            "date_to": {"type": "string", "description": "YYYY-MM-DD, defaults to 14 days from today"},
        }},
    }},
    {"type": "function", "function": {
        "name": "create_meeting",
        "description": "Create an event. You MUST ask whether 'type' is 'meeting' (company meeting, can invite people) or 'personal' (private) if the user hasn't said.",
        "parameters": {"type": "object", "properties": {
            "type": {"type": "string", "enum": ["meeting", "personal"]},
            "title": {"type": "string"},
            "event_date": {"type": "string", "description": "YYYY-MM-DD"},
            "start_time": {"type": "string", "description": "HH:MM (optional)"},
            "end_time": {"type": "string", "description": "HH:MM (optional)"},
            "location": {"type": "string"},
            "online_meeting_link": {"type": "string"},
            "content": {"type": "string", "description": "Description or notes (optional)"},
            "invite_all_company": {"type": "boolean", "description": "Invite the whole company (type=meeting only)"},
            "invited_employee_names": {"type": "array", "items": {"type": "string"}, "description": "Names of employees to invite (type=meeting only)"},
        }, "required": ["type", "title", "event_date"]},
    }},
    {"type": "function", "function": {
        "name": "create_task",
        "description": "Create a task in a project and optionally assign it to an owner.",
        "parameters": {"type": "object", "properties": {
            "project": {"type": "string", "description": "Project name or ID"},
            "name": {"type": "string"},
            "due_date": {"type": "string", "description": "YYYY-MM-DD (optional)"},
            "assignee_names": {"type": "array", "items": {"type": "string"}, "description": "Owner's name (optional)"},
        }, "required": ["project", "name"]},
    }},
]
