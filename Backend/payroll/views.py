from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.models import Employee, EmployeeCompany
from employees.services import get_employee_from_request
from .models import Payslip

MANAGER_ROLES = ('Giám đốc', 'Quản lý')


def _can_manage(employee, company_id):
    return EmployeeCompany.objects.filter(
        employee=employee, company_id=company_id, role_in_company__in=MANAGER_ROLES
    ).exists()


def _primary_department_name(employee):
    depts = list(employee.employee_departments.all())
    emp_dept = next((d for d in depts if d.is_primary), depts[0] if depts else None)
    return emp_dept.department.name if emp_dept and emp_dept.department else None


def _serialize(p):
    return {
        'id': p.id,
        'employee_id': p.employee_id,
        'employee_name': p.employee.full_name,
        'department': _primary_department_name(p.employee),
        'period': p.period,
        'base_salary': p.base_salary,
        'allowance': p.allowance,
        'bonus': p.bonus,
        'insurance_deduction': p.insurance_deduction,
        'tax_deduction': p.tax_deduction,
        'other_deduction': p.other_deduction,
        'work_days': p.work_days,
        'gross': p.gross,
        'net_pay': p.net_pay,
        'status': p.status,
        'decided_by_name': p.decided_by.full_name if p.decided_by_id else None,
        'decided_at': p.decided_at,
        'created_at': p.created_at,
    }


@api_view(['GET', 'POST'])
def payslips_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'POST':
        if not _can_manage(employee, company_id):
            return Response({'detail': 'Only directors and managers can propose payroll'}, status=status.HTTP_403_FORBIDDEN)
        data = request.data
        target_employee_id = data.get('employee_id')
        period = (data.get('period') or '').strip()
        if not target_employee_id or not period:
            return Response({'detail': 'Employee and period are required'}, status=status.HTTP_400_BAD_REQUEST)
        if Payslip.objects.filter(employee_id=target_employee_id, period=period).exists():
            return Response({'detail': 'This employee already has a payslip for this period'}, status=status.HTTP_400_BAD_REQUEST)

        payslip = Payslip.objects.create(
            company_id=company_id,
            employee_id=target_employee_id,
            period=period,
            base_salary=data.get('base_salary') or 0,
            allowance=data.get('allowance') or 0,
            bonus=data.get('bonus') or 0,
            insurance_deduction=data.get('insurance_deduction') or 0,
            tax_deduction=data.get('tax_deduction') or 0,
            other_deduction=data.get('other_deduction') or 0,
            work_days=data.get('work_days') or 0,
            created_by=employee,
        )
        return Response(_serialize(payslip), status=status.HTTP_201_CREATED)

    scope = request.query_params.get('scope', 'mine')  # mine | pending | all
    qs = Payslip.objects.filter(company_id=company_id).select_related('employee', 'decided_by')
    if scope == 'mine':
        qs = qs.filter(employee=employee)
    elif scope == 'pending':
        qs = qs.filter(status='pending')
    period = request.query_params.get('period')
    if period:
        qs = qs.filter(period=period)
    return Response([_serialize(p) for p in qs])


@api_view(['PATCH'])
def payslip_decide_view(request, pk):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    try:
        payslip = Payslip.objects.select_related('employee').get(id=pk)
    except Payslip.DoesNotExist:
        return Response({'detail': 'Payslip not found'}, status=status.HTTP_404_NOT_FOUND)

    if not _can_manage(employee, payslip.company_id):
        return Response({'detail': 'You can\'t approve payroll'}, status=status.HTTP_403_FORBIDDEN)

    decision = request.data.get('status')
    if decision not in ('approved', 'rejected'):
        return Response({'detail': 'status must be approved or rejected'}, status=status.HTTP_400_BAD_REQUEST)
    if payslip.status != 'pending':
        return Response({'detail': 'This payslip has already been handled'}, status=status.HTTP_400_BAD_REQUEST)

    payslip.status = decision
    payslip.decided_by = employee
    payslip.decided_at = timezone.now()
    payslip.save(update_fields=['status', 'decided_by', 'decided_at', 'updated_at'])
    return Response(_serialize(payslip))


@api_view(['GET'])
def payroll_summary_view(request):
    """Báo cáo tài chính quỹ lương — tổng hợp thật từ Payslip đã duyệt, không phải KPI giả."""
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    company_id = request.query_params.get('company_id')
    period = request.query_params.get('period')
    if not company_id or not period:
        return Response({'detail': 'company_id and period are required'}, status=status.HTTP_400_BAD_REQUEST)
    if not _can_manage(employee, company_id):
        return Response({'detail': 'You can\'t view the financial report'}, status=status.HTTP_403_FORBIDDEN)

    year, month = period.split('-')
    prev_month = int(month) - 1 or 12
    prev_year = int(year) if int(month) > 1 else int(year) - 1
    prev_period = f"{prev_year:04d}-{prev_month:02d}"

    def total_for(p):
        qs = Payslip.objects.filter(company_id=company_id, period=p, status='approved')
        return sum(x.net_pay for x in qs), qs.count()

    current_total, current_count = total_for(period)
    prev_total, _ = total_for(prev_period)
    growth_pct = round((current_total - prev_total) / prev_total * 100, 1) if prev_total else None

    return Response({
        'period': period,
        'total_net_pay': current_total,
        'payslip_count': current_count,
        'previous_period': prev_period,
        'previous_total_net_pay': prev_total,
        'growth_percent': growth_pct,
    })
