from collections import defaultdict
from datetime import datetime

from django.db.models import Q
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.models import EmployeeCompany
from employees.services import get_employee_from_request
from employees.scoring import get_or_create_formula, _task_points
from payroll.models import Payslip
from .models import PerformanceReview

MANAGER_ROLES = ('Giám đốc', 'Quản lý')
WEIGHTS = {'result': 0.30, 'ontime': 0.15, 'quality': 0.20, 'proactive': 0.15, 'value': 0.20}


def _can_manage(employee, company_id):
    return EmployeeCompany.objects.filter(
        employee=employee, company_id=company_id, role_in_company__in=MANAGER_ROLES
    ).exists()


def _period_bounds(period):
    year, month = (int(x) for x in period.split('-'))
    start = datetime(year, month, 1)
    end = datetime(year + 1, 1, 1) if month == 12 else datetime(year, month + 1, 1)
    return start, end


def _primary_department_name(employee):
    depts = list(employee.employee_departments.all())
    emp_dept = next((d for d in depts if d.is_primary), depts[0] if depts else None)
    return emp_dept.department.name if emp_dept and emp_dept.department else None


def compute_result_ontime(employee_ids, company_id, period):
    """-> {employee_id: {result_score, ontime_score, completed_count, effort_points}}.
    Kết quả tính tương đối trong nhóm (người có điểm nỗ lực cao nhất kỳ = 100),
    Đúng hạn = % task hoàn thành đúng hạn trong kỳ. Không có task hoàn thành nào
    trong kỳ -> cả 2 chỉ số = 0 (khớp hành vi trang mẫu)."""
    from tasks.models import Task

    start, end = _period_bounds(period)
    config = get_or_create_formula(company_id)
    qs = Task.objects.filter(
        Q(project__company_id=company_id) | Q(department__company_id=company_id),
        is_completed=True,
        assignments__employee_id__in=employee_ids,
        assignments__role='assignee',
        completed_at__gte=start, completed_at__lt=end,
    ).values('assignments__employee_id', 'effort_points', 'due_date', 'completed_at')

    points = defaultdict(int)
    completed = defaultdict(int)
    on_time = defaultdict(int)
    for row in qs:
        eid = row['assignments__employee_id']
        points[eid] += _task_points(row['effort_points'], row['due_date'], row['completed_at'], config)
        completed[eid] += 1
        due_date, completed_at = row['due_date'], row['completed_at']
        if due_date is None or (completed_at is not None and completed_at.date() <= due_date):
            on_time[eid] += 1

    max_points = max(points.values(), default=0)
    result = {}
    for eid in employee_ids:
        done = completed.get(eid, 0)
        result[eid] = {
            'result_score': round(points.get(eid, 0) / max_points * 100) if max_points else 0,
            'ontime_score': round(on_time.get(eid, 0) / done * 100) if done else 0,
            'completed_count': done,
            'on_time_count': on_time.get(eid, 0),
            'effort_points': points.get(eid, 0),
        }
    return result


def _weighted_total(scores):
    return round(
        scores['result_score'] * WEIGHTS['result']
        + scores['ontime_score'] * WEIGHTS['ontime']
        + (scores['quality_score'] or 0) * WEIGHTS['quality']
        + (scores['proactive_score'] or 0) * WEIGHTS['proactive']
        + (scores['value_score'] or 0) * WEIGHTS['value']
    )


def _status_for(score):
    if score >= 80:
        return 'Tốt'
    if score >= 65:
        return 'Khá'
    if score >= 40:
        return 'Cần cải thiện'
    return 'Thấp'


@api_view(['GET'])
def team_performance_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    company_id = request.query_params.get('company_id')
    period = request.query_params.get('period')
    if not company_id or not period:
        return Response({'detail': 'company_id and period are required'}, status=status.HTTP_400_BAD_REQUEST)

    emp_ids = list(EmployeeCompany.objects.filter(company_id=company_id).values_list('employee_id', flat=True))
    computed = compute_result_ontime(emp_ids, company_id, period)
    reviews = {r.employee_id: r for r in PerformanceReview.objects.filter(company_id=company_id, period=period)}
    payslips = {
        p.employee_id: p for p in Payslip.objects.filter(company_id=company_id, period=period, status='approved')
    }
    employees_by_id = {
        ec.employee_id: ec.employee
        for ec in EmployeeCompany.objects.filter(company_id=company_id, employee_id__in=emp_ids).select_related('employee')
    }

    data = []
    for eid in emp_ids:
        emp = employees_by_id.get(eid)
        if emp is None:
            continue
        review = reviews.get(eid)
        c = computed[eid]
        scores = {
            'result_score': c['result_score'],
            'ontime_score': c['ontime_score'],
            'quality_score': review.quality_score if review else None,
            'proactive_score': review.proactive_score if review else None,
            'value_score': review.value_score if review else None,
        }
        total = _weighted_total(scores)
        payslip = payslips.get(eid)
        data.append({
            'employee_id': eid,
            'full_name': emp.full_name,
            'position_title': emp.position_title,
            'department': _primary_department_name(emp),
            'completed_count': c['completed_count'],
            'on_time_count': c['on_time_count'],
            'effort_points': c['effort_points'],
            **scores,
            'total_score': total,
            'status': _status_for(total),
            'is_reviewed': review is not None,
            'cost_net_pay': payslip.net_pay if payslip else None,
        })

    data.sort(key=lambda x: -x['total_score'])
    return Response({'period': period, 'weights': WEIGHTS, 'members': data})


@api_view(['POST'])
def submit_review_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    data = request.data
    company_id = data.get('company_id')
    target_employee_id = data.get('employee_id')
    period = (data.get('period') or '').strip()
    if not company_id or not target_employee_id or not period:
        return Response({'detail': 'company_id, employee_id and period are required'}, status=status.HTTP_400_BAD_REQUEST)
    if not _can_manage(employee, company_id):
        return Response({'detail': 'Only directors and managers can review performance'}, status=status.HTTP_403_FORBIDDEN)

    from django.utils import timezone
    review, _ = PerformanceReview.objects.update_or_create(
        company_id=company_id, employee_id=target_employee_id, period=period,
        defaults={
            'quality_score': data.get('quality_score'),
            'proactive_score': data.get('proactive_score'),
            'value_score': data.get('value_score'),
            'reviewed_by': employee,
            'reviewed_at': timezone.now(),
        },
    )
    return Response({
        'employee_id': review.employee_id,
        'period': review.period,
        'quality_score': review.quality_score,
        'proactive_score': review.proactive_score,
        'value_score': review.value_score,
    })
