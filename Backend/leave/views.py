import datetime

from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.models import EmployeeCompany
from employees.services import get_employee_from_request
from .models import LeaveRequest, ANNUAL_LEAVE_DAYS_PER_YEAR

MANAGER_ROLES = ('Giám đốc', 'Quản lý')


def _can_manage(employee, company_id):
    return EmployeeCompany.objects.filter(
        employee=employee, company_id=company_id, role_in_company__in=MANAGER_ROLES
    ).exists()


def _serialize(r):
    return {
        'id': r.id,
        'employee_id': r.employee_id,
        'employee_name': r.employee.full_name,
        'leave_type': r.leave_type,
        'leave_type_label': dict(LeaveRequest.TYPE_CHOICES).get(r.leave_type, r.leave_type),
        'start_date': str(r.start_date),
        'end_date': str(r.end_date),
        'days': r.days,
        'reason': r.reason,
        'status': r.status,
        'status_label': dict(LeaveRequest.STATUS_CHOICES).get(r.status, r.status),
        'created_at': r.created_at,
    }


@api_view(['GET', 'POST'])
def leave_requests_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'POST':
        data = request.data
        start_date = data.get('start_date')
        end_date = data.get('end_date')
        if not start_date or not end_date:
            return Response({'detail': 'Start and end dates are required'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            start_date = datetime.date.fromisoformat(start_date)
            end_date = datetime.date.fromisoformat(end_date)
        except ValueError:
            return Response({'detail': 'Invalid date'}, status=status.HTTP_400_BAD_REQUEST)
        leave = LeaveRequest.objects.create(
            company_id=company_id, employee=employee, leave_type=data.get('leave_type') or 'annual',
            start_date=start_date, end_date=end_date, reason=(data.get('reason') or '').strip(),
        )
        return Response(_serialize(leave), status=status.HTTP_201_CREATED)

    scope = request.query_params.get('scope', 'mine')
    if scope == 'mine':
        qs = LeaveRequest.objects.filter(company_id=company_id, employee=employee)
    else:
        dept_ids = employee.employee_departments.values_list('department_id', flat=True)
        qs = LeaveRequest.objects.filter(
            company_id=company_id, employee__employee_departments__department_id__in=dept_ids,
        ).exclude(employee=employee).distinct()
    return Response([_serialize(r) for r in qs.select_related('employee')[:50]])


@api_view(['PATCH'])
def leave_decide_view(request, pk):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    try:
        leave = LeaveRequest.objects.get(id=pk)
    except LeaveRequest.DoesNotExist:
        return Response({'detail': 'Leave request not found'}, status=status.HTTP_404_NOT_FOUND)

    if not _can_manage(employee, leave.company_id):
        return Response({'detail': 'You can\'t approve leave requests'}, status=status.HTTP_403_FORBIDDEN)

    decision = request.data.get('status')
    if decision not in ('approved', 'rejected'):
        return Response({'detail': 'status must be approved or rejected'}, status=status.HTTP_400_BAD_REQUEST)
    if leave.status != 'pending':
        return Response({'detail': 'This request has already been handled'}, status=status.HTTP_400_BAD_REQUEST)

    leave.status = decision
    leave.decided_by = employee
    leave.decided_at = timezone.now()
    leave.save(update_fields=['status', 'decided_by', 'decided_at'])
    return Response(_serialize(leave))


@api_view(['GET'])
def leave_balance_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    company_id = request.query_params.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    year = timezone.localdate().year
    approved = LeaveRequest.objects.filter(
        company_id=company_id, employee=employee, leave_type='annual', status='approved', start_date__year=year,
    )
    used = sum(r.days for r in approved)
    return Response({
        'year': year,
        'total': ANNUAL_LEAVE_DAYS_PER_YEAR,
        'used': used,
        'remaining': max(0, ANNUAL_LEAVE_DAYS_PER_YEAR - used),
    })
