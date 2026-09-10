from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.models import Employee, EmployeeCompany
from employees.services import get_employee_from_request
from events.models import Notification
from tasks.models import Task, TaskAssignment
from clients.models import Client
from .models import OffboardingRecord

MANAGER_ROLES = ('Giám đốc', 'Quản lý')


def _can_manage(employee, company_id):
    return EmployeeCompany.objects.filter(
        employee=employee, company_id=company_id, role_in_company__in=MANAGER_ROLES
    ).exists()


def _serialize(r):
    return {
        'id': r.id,
        'decision_no': r.decision_no,
        'employee_name': r.employee.full_name,
        'recipient_name': r.recipient.full_name if r.recipient_id else None,
        'kind': r.kind,
        'kind_label': dict(OffboardingRecord.KIND_CHOICES).get(r.kind, r.kind),
        'reason': r.reason,
        'handover_note': r.handover_note,
        'effective_date': str(r.effective_date),
        'tasks_transferred': r.tasks_transferred,
        'clients_transferred': r.clients_transferred,
        'created_at': r.created_at,
    }


@api_view(['GET'])
def offboarding_records_view(request):
    company_id = request.query_params.get('company_id')
    if not company_id:
        return Response({'detail': 'Thiếu company_id'}, status=status.HTTP_400_BAD_REQUEST)
    records = OffboardingRecord.objects.filter(company_id=company_id).select_related('employee', 'recipient')
    return Response([_serialize(r) for r in records])


@api_view(['POST'])
def process_offboarding_view(request):
    actor = get_employee_from_request(request)
    if actor is None:
        return Response({'detail': 'Chưa xác thực'}, status=status.HTTP_403_FORBIDDEN)

    data = request.data
    company_id = data.get('company_id')
    employee_id = data.get('employee_id')
    recipient_id = data.get('recipient_id')
    effective_date = data.get('effective_date')
    if not all([company_id, employee_id, recipient_id, effective_date]):
        return Response({'detail': 'Thiếu công ty, nhân viên nghỉ, người nhận bàn giao hoặc ngày hiệu lực'}, status=status.HTTP_400_BAD_REQUEST)
    if employee_id == recipient_id:
        return Response({'detail': 'Người nhận bàn giao phải khác người nghỉ việc'}, status=status.HTTP_400_BAD_REQUEST)
    if not _can_manage(actor, company_id):
        return Response({'detail': 'Chỉ Giám đốc/Quản lý mới được xử lý nghỉ việc'}, status=status.HTTP_403_FORBIDDEN)

    try:
        leaving = Employee.objects.get(id=employee_id)
        recipient = Employee.objects.get(id=recipient_id)
    except Employee.DoesNotExist:
        return Response({'detail': 'Không tìm thấy nhân viên'}, status=status.HTTP_404_NOT_FOUND)

    # Chuyển PIC của các việc chưa xong.
    Task.objects.filter(pic=leaving, is_completed=False).update(pic=recipient)

    # Chuyển vai trò phối hợp (assignee) — tránh trùng nếu recipient đã có mặt trong việc đó.
    tasks_transferred = 0
    for assignment in TaskAssignment.objects.filter(employee=leaving, task__is_completed=False).select_related('task'):
        already = TaskAssignment.objects.filter(task=assignment.task, employee=recipient, role=assignment.role).exists()
        if already:
            assignment.delete()
        else:
            assignment.employee = recipient
            assignment.save(update_fields=['employee'])
        tasks_transferred += 1

    clients_transferred = Client.objects.filter(company_id=company_id, owner=leaving).update(owner=recipient)

    leaving.is_active = False
    leaving.save(update_fields=['is_active'])

    decision_seq = OffboardingRecord.objects.filter(company_id=company_id).count() + 1
    record = OffboardingRecord.objects.create(
        company_id=company_id,
        employee=leaving,
        recipient=recipient,
        kind=data.get('kind') or 'resignation',
        reason=(data.get('reason') or '').strip(),
        handover_note=(data.get('handover_note') or '').strip(),
        effective_date=effective_date,
        decision_no=f"{decision_seq:02d}/QĐ-TV",
        tasks_transferred=tasks_transferred,
        clients_transferred=clients_transferred,
        processed_by=actor,
    )

    Notification.objects.create(
        company_id=company_id,
        recipient=recipient,
        type='general',
        icon_key='people',
        title=f"Bạn nhận bàn giao từ {leaving.full_name}",
        body=f"{tasks_transferred} việc và {clients_transferred} khách hàng đã được chuyển cho bạn.",
        link_url='/tasks',
        triggered_by=actor,
    )

    return Response(_serialize(record), status=status.HTTP_201_CREATED)
