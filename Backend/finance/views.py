from datetime import date

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.models import EmployeeCompany
from employees.services import get_employee_from_request
from integrations.ai_client import call_llm, AIConfigError
from payroll.models import Payslip
from proposals.models import Proposal
from .models import FinanceEntry

MANAGER_ROLES = ('Giám đốc', 'Quản lý')


def _can_manage(employee, company_id):
    return EmployeeCompany.objects.filter(
        employee=employee, company_id=company_id, role_in_company__in=MANAGER_ROLES
    ).exists()


def _period_bounds(period):
    year, month = (int(x) for x in period.split('-'))
    start = date(year, month, 1)
    end = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
    return start, end


def _serialize_entry(e):
    return {
        'id': e.id,
        'entry_date': str(e.entry_date),
        'type': e.type,
        'description': e.description,
        'amount': e.amount,
        'created_at': e.created_at,
    }


@api_view(['GET', 'POST'])
def finance_entries_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'POST':
        if not _can_manage(employee, company_id):
            return Response({'detail': 'Only directors and managers can enter income and expenses'}, status=status.HTTP_403_FORBIDDEN)
        data = request.data
        entry_type = data.get('type')
        amount = data.get('amount')
        description = (data.get('description') or '').strip()
        entry_date = data.get('entry_date')
        if entry_type not in ('income', 'expense') or not amount or not description or not entry_date:
            return Response({'detail': 'Type, amount, description and date are required'}, status=status.HTTP_400_BAD_REQUEST)
        entry = FinanceEntry.objects.create(
            company_id=company_id, entry_date=entry_date, type=entry_type,
            description=description, amount=abs(int(amount)), created_by=employee,
        )
        return Response(_serialize_entry(entry), status=status.HTTP_201_CREATED)

    period = request.query_params.get('period')
    qs = FinanceEntry.objects.filter(company_id=company_id)
    if period:
        start, end = _period_bounds(period)
        qs = qs.filter(entry_date__gte=start, entry_date__lt=end)
    return Response([_serialize_entry(e) for e in qs])


def _compute_summary(company_id, period):
    start, end = _period_bounds(period)
    entries = FinanceEntry.objects.filter(company_id=company_id, entry_date__gte=start, entry_date__lt=end)
    revenue = sum(e.amount for e in entries.filter(type='income'))
    other_expense = sum(e.amount for e in entries.filter(type='expense'))

    payroll_cost = sum(
        p.net_pay for p in Payslip.objects.filter(company_id=company_id, period=period, status='approved')
    )
    proposal_cost = sum(
        (p.amount or 0) for p in Proposal.objects.filter(
            company_id=company_id, status='approved', decided_at__gte=start, decided_at__lt=end,
        )
    )
    total_expense = payroll_cost + proposal_cost + other_expense

    return {
        'period': period,
        'revenue': revenue,
        'payroll_cost': payroll_cost,
        'proposal_cost': proposal_cost,
        'other_expense': other_expense,
        'total_expense': total_expense,
        'profit': revenue - total_expense,
        'entries': [_serialize_entry(e) for e in entries],
    }


@api_view(['GET'])
def finance_summary_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    company_id = request.query_params.get('company_id')
    period = request.query_params.get('period')
    if not company_id or not period:
        return Response({'detail': 'company_id and period are required'}, status=status.HTTP_400_BAD_REQUEST)
    return Response(_compute_summary(company_id, period))


def _parse_pasted_data(text, period, company_id, employee):
    """Dòng dạng 'Ngày,Diễn giải,Thu,Chi' (Ngày = dd/mm) -> tạo FinanceEntry thật,
    bỏ qua dòng tiêu đề/không hợp lệ thay vì báo lỗi cứng."""
    year = int(period.split('-')[0])
    created = []
    for line in text.strip().splitlines():
        parts = [p.strip() for p in line.split(',')]
        if len(parts) < 3:
            continue
        day_month = parts[0]
        if '/' not in day_month:
            continue
        try:
            day, month = (int(x) for x in day_month.split('/')[:2])
            entry_date = date(year, month, day)
        except (ValueError, IndexError):
            continue
        description = parts[1] if len(parts) > 1 else ''
        income = parts[2] if len(parts) > 2 else ''
        expense = parts[3] if len(parts) > 3 else ''
        if income.replace('.', '').isdigit() and int(income.replace('.', '')) > 0:
            created.append(FinanceEntry(
                company_id=company_id, entry_date=entry_date, type='income',
                description=description, amount=int(income.replace('.', '')), created_by=employee,
            ))
        elif expense.replace('.', '').isdigit() and int(expense.replace('.', '')) > 0:
            created.append(FinanceEntry(
                company_id=company_id, entry_date=entry_date, type='expense',
                description=description, amount=int(expense.replace('.', '')), created_by=employee,
            ))
    return FinanceEntry.objects.bulk_create(created)


@api_view(['POST'])
def finance_ai_analyze_view(request):
    """Dán dữ liệu (tuỳ chọn) -> lưu thật thành FinanceEntry, rồi nhờ AI phân tích
    dựa trên báo cáo thu–chi THẬT của kỳ (tái dùng call_llm chung, giống wiki-ai-assist)."""
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    data = request.data
    company_id = data.get('company_id')
    period = data.get('period')
    if not company_id or not period:
        return Response({'detail': 'company_id and period are required'}, status=status.HTTP_400_BAD_REQUEST)

    pasted_data = data.get('pasted_data') or ''
    imported_count = 0
    if pasted_data.strip():
        imported_count = len(_parse_pasted_data(pasted_data, period, company_id, employee))

    summary = _compute_summary(company_id, period)

    question = (data.get('question') or '').strip() or 'Give an overview of the financial situation and recommendations.'
    prompt = (
        f"You are a corporate finance expert. Income and expenses for {period} (in VND):\n"
        f"- Revenue: {summary['revenue']:,}\n- Approved payroll: {summary['payroll_cost']:,}\n"
        f"- Approved purchases and advances: {summary['proposal_cost']:,}\n"
        f"- Other expenses: {summary['other_expense']:,}\n- Total expenses: {summary['total_expense']:,}\n"
        f"- Profit: {summary['profit']:,}\n\n"
        f"Request: {question}\n\n"
        f"Answer briefly in English: a cash-flow assessment plus 2-3 specific, numbered recommendations."
    )

    try:
        analysis = call_llm(messages=[{"role": "user", "content": prompt}], company_id=company_id, max_tokens=800)
    except AIConfigError as exc:
        return Response({'detail': str(exc), 'imported_count': imported_count}, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response({'detail': f'AI analysis failed: {e}'}, status=status.HTTP_502_BAD_GATEWAY)

    return Response({'analysis': analysis, 'imported_count': imported_count, 'summary': summary})
