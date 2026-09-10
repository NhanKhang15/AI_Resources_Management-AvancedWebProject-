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
        return Response({'detail': 'Chưa xác thực'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id')
    if not company_id:
        return Response({'detail': 'Thiếu company_id'}, status=status.HTTP_400_BAD_REQUEST)
    period = request.query_params.get('period', 'week')
    return Response(_compute_work_report(employee, company_id, period))


PERIOD_LABEL = {'today': 'hôm nay', 'week': 'tuần này', 'month': 'tháng này'}


@api_view(['POST'])
def send_work_report_view(request):
    """Gửi báo cáo công việc cho cấp trên (Employee.manager) qua thông báo trong hệ
    thống — không phải email, khớp đúng nút 'Gửi Sếp trong hệ thống'."""
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Chưa xác thực'}, status=status.HTTP_403_FORBIDDEN)
    if employee.manager_id is None:
        return Response({'detail': 'Bạn chưa có cấp trên được gán để gửi báo cáo'}, status=status.HTTP_400_BAD_REQUEST)

    company_id = request.data.get('company_id')
    period = request.data.get('period', 'week')
    if not company_id:
        return Response({'detail': 'Thiếu company_id'}, status=status.HTTP_400_BAD_REQUEST)

    s = _compute_work_report(employee, company_id, period)

    Notification.objects.create(
        company_id=company_id,
        recipient_id=employee.manager_id,
        type='work_report',
        icon_key='dashboard',
        title=f"Báo cáo công việc {PERIOD_LABEL.get(period, period)} từ {employee.full_name}",
        body=f"Hoàn thành {s['completed_in_period']}/{s['total_in_period']} · Đang làm {s['in_progress']} · Trễ hạn {s['overdue_count']} · {s['project_count']} dự án.",
        link_url='/reports',
        triggered_by=employee,
    )
    return Response({'detail': 'Đã gửi báo cáo cho cấp trên'})
