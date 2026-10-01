from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from employees.models import EmployeeCompany
from employees.services import get_employee_from_request
from .models import CommunityEvent, EventRegistration, EventTicketType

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


def _serialize_ticket_type(t):
    return {'id': t.id, 'name': t.name, 'price': t.price, 'quantity': t.quantity}


def _serialize_event(e, *, employee=None, public=False):
    active_regs = e.registrations.filter(status='registered').select_related('employee')
    held_count = e.registrations.filter(status__in=('registered', 'pending')).count()
    data = {
        'id': e.id,
        'title': e.title,
        'description': e.description,
        'location': e.location,
        'map_url': e.map_url,
        'cover_image_url': e.cover_image_url,
        'start_at': e.start_at,
        'end_at': e.end_at,
        'visibility': e.visibility,
        'status': e.status,
        'requires_approval': e.requires_approval,
        'capacity': e.capacity,
        'spots_left': (e.capacity - held_count) if e.capacity else None,
        'is_paid': e.is_paid,
        'bank_transfer_info': e.bank_transfer_info,
        'ticket_types': [_serialize_ticket_type(t) for t in e.ticket_types.all()],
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
        'ticket_type_id': r.ticket_type_id,
        'ticket_type_name': r.ticket_type.name if r.ticket_type_id else None,
        'checked_in_at': r.checked_in_at,
        'created_at': r.created_at,
        'is_employee': r.employee_id is not None,
    }


def _sync_ticket_types(event, ticket_types_data):
    """Thay toàn bộ ticket_types của event bằng danh sách mới — cùng kiểu
    "replace-all" đã dùng cho assignee_ids ở tasks.views.task_detail."""
    event.ticket_types.all().delete()
    for idx, t in enumerate(ticket_types_data or []):
        name = (t.get('name') or '').strip()
        if not name:
            continue
        try:
            price = max(0, int(t.get('price') or 0))
        except (TypeError, ValueError):
            price = 0
        try:
            quantity = max(0, int(t.get('quantity') or 0))
        except (TypeError, ValueError):
            quantity = 0
        EventTicketType.objects.create(event=event, name=name, price=price, quantity=quantity, order_index=idx)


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

        try:
            capacity = max(0, int(data.get('capacity') or 0))
        except (TypeError, ValueError):
            capacity = 0

        event = CommunityEvent.objects.create(
            company_id=company_id,
            title=title,
            description=(data.get('description') or '').strip(),
            location=(data.get('location') or '').strip(),
            map_url=(data.get('map_url') or '').strip(),
            cover_image_url=data.get('cover_image_url') or None,
            start_at=start_at,
            end_at=data.get('end_at') or None,
            visibility=data.get('visibility') or 'public',
            requires_approval=bool(data.get('requires_approval')),
            capacity=capacity,
            is_paid=bool(data.get('is_paid')),
            bank_transfer_info=(data.get('bank_transfer_info') or '').strip(),
            host=employee,
        )
        if data.get('is_paid') and data.get('ticket_types'):
            _sync_ticket_types(event, data.get('ticket_types'))
        return Response(_serialize_event(event, employee=employee), status=status.HTTP_201_CREATED)

    events = CommunityEvent.objects.filter(company_id=company_id).select_related('host').prefetch_related('registrations__employee', 'ticket_types')
    return Response([_serialize_event(e, employee=employee) for e in events])


@api_view(['GET', 'PATCH', 'DELETE'])
def community_event_detail_view(request, pk):
    employee = get_employee_from_request(request)
    try:
        event = CommunityEvent.objects.select_related('host').prefetch_related('registrations__employee', 'ticket_types').get(id=pk)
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
    for field in ('title', 'description', 'location', 'map_url', 'visibility', 'bank_transfer_info'):
        if field in data:
            setattr(event, field, data[field])
    if 'cover_image_url' in data:
        event.cover_image_url = data['cover_image_url'] or None
    if 'start_at' in data:
        event.start_at = data['start_at']
    if 'end_at' in data:
        event.end_at = data['end_at'] or None
    if 'status' in data:
        event.status = data['status']
    if 'requires_approval' in data:
        event.requires_approval = bool(data['requires_approval'])
    if 'capacity' in data:
        try:
            event.capacity = max(0, int(data['capacity'] or 0))
        except (TypeError, ValueError):
            event.capacity = 0
    if 'is_paid' in data:
        event.is_paid = bool(data['is_paid'])
    event.save()
    if 'ticket_types' in data:
        _sync_ticket_types(event, data.get('ticket_types'))
    return Response(_serialize_event(event, employee=employee))


def _register_for_event(event, *, employee=None, full_name, email, phone, note='', ticket_type_id=None):
    """Dùng chung cho đăng ký nội bộ (đã đăng nhập) và đăng ký công khai —
    kiểm tra capacity + áp dụng requires_approval, trả (registration, error)."""
    if event.status != 'active':
        return None, 'Sự kiện đã huỷ'
    if event.capacity:
        held_count = event.registrations.filter(status__in=('registered', 'pending')).count()
        if held_count >= event.capacity:
            return None, 'Sự kiện đã hết chỗ'

    ticket_type = None
    if ticket_type_id:
        ticket_type = event.ticket_types.filter(id=ticket_type_id).first()
        if not ticket_type:
            return None, 'Loại vé không hợp lệ'
        if ticket_type.quantity:
            sold = ticket_type.registrations.filter(status__in=('registered', 'pending')).count()
            if sold >= ticket_type.quantity:
                return None, 'Loại vé này đã hết'

    registration = EventRegistration.objects.create(
        event=event,
        employee=employee,
        ticket_type=ticket_type,
        full_name=full_name,
        email=email,
        phone=phone,
        note=note,
        status='pending' if event.requires_approval else 'registered',
    )
    return registration, None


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

    existing = event.registrations.filter(employee=employee, status__in=('registered', 'pending')).first()
    if existing:
        return Response(_serialize_registration(existing))

    registration, error = _register_for_event(
        event, employee=employee, full_name=employee.full_name, email=employee.email,
        phone=employee.phone or '', ticket_type_id=request.data.get('ticket_type_id'),
    )
    if error:
        return Response({'detail': error}, status=status.HTTP_400_BAD_REQUEST)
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

    # Trước đây chỉ trả registered — host cần thấy cả pending (chờ duyệt) để xử lý.
    regs = event.registrations.exclude(status='cancelled').order_by('created_at')
    return Response([_serialize_registration(r) for r in regs])


@api_view(['PATCH'])
def registration_decide_view(request, pk):
    """Host duyệt/từ chối 1 đăng ký đang pending (requires_approval=True)."""
    employee = get_employee_from_request(request)
    try:
        registration = EventRegistration.objects.select_related('event').get(id=pk)
    except EventRegistration.DoesNotExist:
        return Response({'detail': 'Không tìm thấy lượt đăng ký'}, status=status.HTTP_404_NOT_FOUND)
    if not _can_manage(employee, registration.event):
        return Response({'detail': 'Bạn không có quyền duyệt đăng ký cho sự kiện này'}, status=status.HTTP_403_FORBIDDEN)

    decision = request.data.get('status')
    if decision not in ('registered', 'cancelled'):
        return Response({'detail': 'status phải là registered hoặc cancelled'}, status=status.HTTP_400_BAD_REQUEST)
    if registration.status != 'pending':
        return Response({'detail': 'Đăng ký này đã được xử lý'}, status=status.HTTP_400_BAD_REQUEST)

    registration.status = decision
    registration.save(update_fields=['status'])
    return Response(_serialize_registration(registration))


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
        event = CommunityEvent.objects.select_related('host', 'company').prefetch_related(
            'registrations__employee', 'ticket_types',
        ).get(public_slug=slug, visibility='public')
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

    full_name = (request.data.get('full_name') or '').strip()
    if not full_name:
        return Response({'detail': 'Vui lòng nhập họ và tên'}, status=status.HTTP_400_BAD_REQUEST)

    registration, error = _register_for_event(
        event,
        full_name=full_name,
        email=(request.data.get('email') or '').strip() or None,
        phone=(request.data.get('phone') or '').strip(),
        note=(request.data.get('note') or '').strip(),
        ticket_type_id=request.data.get('ticket_type_id'),
    )
    if error:
        return Response({'detail': error}, status=status.HTTP_400_BAD_REQUEST)
    return Response(
        {'ticket_code': registration.ticket_code, 'full_name': registration.full_name, 'status': registration.status},
        status=status.HTTP_201_CREATED,
    )
