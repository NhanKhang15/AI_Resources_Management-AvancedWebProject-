from datetime import timedelta

from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.services import get_employee_from_request
from events.models import Notification
from .models import Task


def _period_bounds(period):
    today = timezone.localdate()
    if period == 'today':
        return today, today + timedelta(days=1)
    if period == 'month':
        start = today.replace(day=1)
        next_month = (start.month % 12) + 1
        next_year = start.year + (1 if start.month == 12 else 0)
        return start, start.replace(year=next_year, month=next_month)
    # week (mặc định): Thứ Hai -> Chủ nhật tuần chứa hôm nay.
    start = today - timedelta(days=today.weekday())
    return start, start + timedelta(days=7)


def _compute_work_report(employee, company_id, period):
    start, end = _period_bounds(period)
    today = timezone.localdate()

    my_tasks = Task.objects.filter(
        Q(pic=employee) | Q(assignments__employee=employee), project__company_id=company_id,
    ).distinct()

    period_tasks = my_tasks.filter(due_date__gte=start, due_date__lt=end)
    total_in_period = period_tasks.count()
    completed_in_period = period_tasks.filter(is_completed=True).count()

    open_tasks = my_tasks.filter(is_completed=False)
    in_progress = open_tasks.filter(Q(due_date__isnull=True) | Q(due_date__gte=today)).count()
    overdue_qs = open_tasks.filter(due_date__lt=today).select_related('project').order_by('due_date')
    project_count = open_tasks.exclude(project__isnull=True).values('project_id').distinct().count()

    return {
        'period': period,
        'start_date': str(start),
        'end_date': str(end - timedelta(days=1)),
        'completed_in_period': completed_in_period,
        'total_in_period': total_in_period,
        'in_progress': in_progress,
        'overdue_count': overdue_qs.count(),
        'project_count': project_count,
        'overdue_tasks': [
            {
                'id': t.id, 'name': t.name,
                'project_name': t.project.name if t.project_id else None,
                'due_date': str(t.due_date) if t.due_date else None,
            }
            for t in overdue_qs[:20]
        ],
    }


@api_view(['GET'])
def work_report_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)
    period = request.query_params.get('period', 'week')
    return Response(_compute_work_report(employee, company_id, period))


PERIOD_LABEL = {'today': 'today', 'week': 'this week', 'month': 'this month'}


@api_view(['GET'])
def work_report_export_view(request):
    """Xuất báo cáo công việc ra file .docx thật — cùng 1 nguồn dữ liệu với
    work_report_view (trang Báo cáo), dùng python-docx (đã có sẵn trong
    requirements.txt, dùng để đọc file đính kèm cho AI Trợ lý)."""
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)
    period = request.query_params.get('period', 'week')
    s = _compute_work_report(employee, company_id, period)

    import io
    from django.http import HttpResponse
    from docx import Document

    doc = Document()
    doc.add_heading('Work report', level=1)
    doc.add_paragraph(f"Prepared by: {employee.full_name}")
    doc.add_paragraph(f"Period: {PERIOD_LABEL.get(period, period)} ({s['start_date']} → {s['end_date']})")

    doc.add_heading('Overview', level=2)
    table = doc.add_table(rows=1, cols=2)
    table.style = 'Light Grid Accent 1'
    table.rows[0].cells[0].text = 'Metric'
    table.rows[0].cells[1].text = 'Value'
    for label, value in [
        ('Done / total in period', f"{s['completed_in_period']}/{s['total_in_period']}"),
        ('In progress', str(s['in_progress'])),
        ('Overdue', str(s['overdue_count'])),
        ('Projects tracked', str(s['project_count'])),
    ]:
        cells = table.add_row().cells
        cells[0].text = label
        cells[1].text = value

    doc.add_heading(f"Overdue tasks ({s['overdue_count']})", level=2)
    if not s['overdue_tasks']:
        doc.add_paragraph('Nothing is overdue.')
    else:
        t2 = doc.add_table(rows=1, cols=3)
        t2.style = 'Light Grid Accent 1'
        t2.rows[0].cells[0].text = 'Task'
        t2.rows[0].cells[1].text = 'Project'
        t2.rows[0].cells[2].text = 'Due'
        for task in s['overdue_tasks']:
            cells = t2.add_row().cells
            cells[0].text = task['name']
            cells[1].text = task['project_name'] or '-'
            cells[2].text = task['due_date'] or '-'

    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    response = HttpResponse(
        buf.read(),
        content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    )
    response['Content-Disposition'] = f'attachment; filename="bao-cao-cong-viec-{period}.docx"'
    return response


@api_view(['POST'])
def send_work_report_view(request):
    """Gửi báo cáo công việc cho cấp trên (Employee.manager) qua thông báo trong hệ
    thống — không phải email, khớp đúng nút 'Gửi Sếp trong hệ thống'."""
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    if employee.manager_id is None:
        return Response({'detail': 'You don\'t have a manager assigned to send the report to'}, status=status.HTTP_400_BAD_REQUEST)

    company_id = request.data.get('company_id')
    period = request.data.get('period', 'week')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    s = _compute_work_report(employee, company_id, period)

    Notification.objects.create(
        company_id=company_id,
        recipient_id=employee.manager_id,
        type='work_report',
        icon_key='dashboard',
        title=f"Work report for {PERIOD_LABEL.get(period, period)} from {employee.full_name}",
        body=f"Done {s['completed_in_period']}/{s['total_in_period']} · In progress {s['in_progress']} · Overdue {s['overdue_count']} · {s['project_count']} projects.",
        link_url='/reports',
        triggered_by=employee,
    )
    return Response({'detail': 'Report sent to your manager'})
