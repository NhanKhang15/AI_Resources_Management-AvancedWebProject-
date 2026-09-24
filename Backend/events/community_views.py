from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from employees.models import EmployeeCompany
from employees.services import get_employee_from_request
from .models import CommunityEvent, EventRegistration

MANAGER_ROLES = ('Giám đốc', 'Quản lý')


def _can_manage(employee, event):
    if employee is None:
        return False
    if event.host_id == employee.id:
        return True
    return EmployeeCompany.objects.filter(
        employee=employee, company_id=event.company_id, role_in_company__in=MANAGER_ROLES
    ).exists()


def _initials(name):
    parts = [p for p in name.strip().split() if p]
    if not parts:
        return "?"
    return "".join(p[0] for p in parts[-2:]).upper()


def _serialize_event(e, *, employee=None, public=False):
    active_regs = e.registrations.filter(status='registered').select_related('employee')
    data = {
        'id': e.id,
        'title': e.title,
        'description': e.description,
        'location': e.location,
        'start_at': e.start_at,
        'end_at': e.end_at,
        'visibility': e.visibility,
        'status': e.status,
        'public_slug': e.public_slug,
        'host_name': e.host.full_name if e.host_id else None,
        'registration_count': active_regs.count(),
        'attendee_initials': [
            _initials(r.employee.full_name if r.employee_id else r.full_name) for r in active_regs[:6]
        ],
    }
    if not public:
        data['company_id'] = e.company_id
        data['host_id'] = e.host_id
        data['created_at'] = e.created_at
    if employee is not None:
        my_reg = active_regs.filter(employee=employee).first()
        data['my_registration'] = (
            {'ticket_code': my_reg.ticket_code, 'status': my_reg.status} if my_reg else None
        )
    return data


def _serialize_registration(r):
    return {
        'id': r.id,
        'full_name': r.full_name,
        'email': r.email,
        'phone': r.phone,
        'note': r.note,
        'ticket_code': r.ticket_code,
        'status': r.status,
        'checked_in_at': r.checked_in_at,
        'created_at': r.created_at,
        'is_employee': r.employee_id is not None,
    }


@api_view(['GET', 'POST'])
def community_events_view(request):
    employee = get_employee_from_request(request)
    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'Thiếu company_id'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'POST':
        data = request.data
        title = (data.get('title') or '').strip()
        start_at = data.get('start_at')
        if not title or not start_at:
            return Response({'detail': 'Thiếu tên sự kiện hoặc thời gian bắt đầu'}, status=status.HTTP_400_BAD_REQUEST)

        event = CommunityEvent.objects.create(
            company_id=company_id,
            title=title,
            description=(data.get('description') or '').strip(),
            location=(data.get('location') or '').strip(),
            start_at=start_at,
            end_at=data.get('end_at') or None,
            visibility=data.get('visibility') or 'public',
            host=employee,
        )
        return Response(_serialize_event(event, employee=employee), status=status.HTTP_201_CREATED)

    events = CommunityEvent.objects.filter(company_id=company_id).select_related('host').prefetch_related('registrations__employee')
    return Response([_serialize_event(e, employee=employee) for e in events])


@api_view(['GET', 'PATCH', 'DELETE'])
def community_event_detail_view(request, pk):
    employee = get_employee_from_request(request)
    try:
        event = CommunityEvent.objects.select_related('host').prefetch_related('registrations__employee').get(id=pk)
    except CommunityEvent.DoesNotExist:
        return Response({'detail': 'Không tìm thấy sự kiện'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        return Response(_serialize_event(event, employee=employee))

    if not _can_manage(employee, event):
        return Response({'detail': 'Bạn không có quyền sửa sự kiện này'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'DELETE':
        event.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    data = request.data
    for field in ('title', 'description', 'location', 'visibility'):
        if field in data:
            setattr(event, field, data[field])
    if 'start_at' in data:
        event.start_at = data['start_at']
    if 'end_at' in data:
        event.end_at = data['end_at'] or None
    if 'status' in data:
        event.status = data['status']
    event.save()
    return Response(_serialize_event(event, employee=employee))


@api_view(['POST'])
def community_event_register_view(request, pk):
    """Nhân viên đã đăng nhập tự đăng ký tham gia (không cần nhập lại tên/email)."""
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Chưa xác thực'}, status=status.HTTP_403_FORBIDDEN)
    try:
        event = CommunityEvent.objects.get(id=pk)
    except CommunityEvent.DoesNotExist:
        return Response({'detail': 'Không tìm thấy sự kiện'}, status=status.HTTP_404_NOT_FOUND)
    if event.status != 'active':
        return Response({'detail': 'Sự kiện đã huỷ'}, status=status.HTTP_400_BAD_REQUEST)

    existing = event.registrations.filter(employee=employee, status='registered').first()
    if existing:
        return Response(_serialize_registration(existing))

    registration = EventRegistration.objects.create(
        event=event,
        employee=employee,
        full_name=employee.full_name,
        email=employee.email,
        phone=employee.phone or '',
    )
    return Response(_serialize_registration(registration), status=status.HTTP_201_CREATED)


@api_view(['GET'])
def community_event_registrations_view(request, pk):
    employee = get_employee_from_request(request)
    try:
        event = CommunityEvent.objects.get(id=pk)
    except CommunityEvent.DoesNotExist:
        return Response({'detail': 'Không tìm thấy sự kiện'}, status=status.HTTP_404_NOT_FOUND)
    if not _can_manage(employee, event):
        return Response({'detail': 'Bạn không có quyền xem danh sách khách của sự kiện này'}, status=status.HTTP_403_FORBIDDEN)

    regs = event.registrations.filter(status='registered').order_by('created_at')
    return Response([_serialize_registration(r) for r in regs])


@api_view(['POST'])
def registration_checkin_view(request, pk):
    employee = get_employee_from_request(request)
    try:
        registration = EventRegistration.objects.select_related('event').get(id=pk)
    except EventRegistration.DoesNotExist:
        return Response({'detail': 'Không tìm thấy lượt đăng ký'}, status=status.HTTP_404_NOT_FOUND)
    if not _can_manage(employee, registration.event):
        return Response({'detail': 'Bạn không có quyền check-in cho sự kiện này'}, status=status.HTTP_403_FORBIDDEN)

    registration.checked_in_at = timezone.now()
    registration.save(update_fields=['checked_in_at'])
    return Response(_serialize_registration(registration))


@api_view(['GET'])
@permission_classes([AllowAny])
def public_community_event_view(request, slug):
    try:
        event = CommunityEvent.objects.select_related('host', 'company').prefetch_related('registrations__employee').get(
            public_slug=slug, visibility='public',
        )
    except CommunityEvent.DoesNotExist:
        return Response({'detail': 'Sự kiện không tồn tại'}, status=status.HTTP_404_NOT_FOUND)

    data = _serialize_event(event, public=True)
    data['company_name'] = event.company.name
    return Response(data)


@api_view(['POST'])
@permission_classes([AllowAny])
def public_community_event_register_view(request, slug):
    try:
        event = CommunityEvent.objects.get(public_slug=slug, visibility='public')
    except CommunityEvent.DoesNotExist:
        return Response({'detail': 'Sự kiện không tồn tại'}, status=status.HTTP_404_NOT_FOUND)
    if event.status != 'active':
        return Response({'detail': 'Sự kiện đã huỷ'}, status=status.HTTP_400_BAD_REQUEST)

    full_name = (request.data.get('full_name') or '').strip()
    if not full_name:
        return Response({'detail': 'Vui lòng nhập họ và tên'}, status=status.HTTP_400_BAD_REQUEST)

    registration = EventRegistration.objects.create(
        event=event,
        full_name=full_name,
        email=(request.data.get('email') or '').strip() or None,
        phone=(request.data.get('phone') or '').strip(),
        note=(request.data.get('note') or '').strip(),
    )
    return Response(
        {'ticket_code': registration.ticket_code, 'full_name': registration.full_name},
        status=status.HTTP_201_CREATED,
    )
