import uuid
from django.db import models
from companies.models import Company, Department
from employees.models import Employee
from integrations.models import AuditLog


class Driver(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='drivers', db_column='company_id')
    full_name = models.CharField(max_length=255)
    phone = models.CharField(max_length=50, null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'drivers'

    def __str__(self):
        return f"{self.full_name} ({self.company.name})"


class Event(models.Model):
    TYPE_CHOICES = (
        ('meeting', 'Cuộc họp'),
        ('personal', 'Lịch cá nhân'),
        ('reminder', 'Nhắc nhở'),
    )

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='events', db_column='company_id')
    type = models.CharField(max_length=50, choices=TYPE_CHOICES, default='meeting')
    title = models.CharField(max_length=255)
    content = models.TextField(null=True, blank=True)
    event_date = models.DateField()
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    location = models.CharField(max_length=255, null=True, blank=True)
    online_meeting_link = models.CharField(max_length=500, null=True, blank=True)
    created_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='created_events', db_column='created_by')
    host = models.ForeignKey(
        Employee, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='hosted_events', db_column='host_id',
        help_text='Người chủ trì cuộc họp — mặc định là người tạo nếu không chọn khác.',
    )

    need_pickup_car = models.BooleanField(default=False)
    driver = models.ForeignKey(Driver, on_delete=models.SET_NULL, null=True, blank=True, related_name='events', db_column='driver_id')

    has_gift = models.BooleanField(default=False)
    gift_note = models.TextField(null=True, blank=True)

    invite_all_company = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'events'

    def __str__(self):
        return f"[{self.type}] {self.title} ({self.event_date})"


def _short_code():
    return uuid.uuid4().hex[:6].upper()


class CommunityEvent(models.Model):
    """Sự kiện công ty/cộng đồng (ra mắt sản phẩm, team building...) — khác Event
    (lịch họp/cá nhân) ở chỗ có đăng ký tham gia công khai + check-in. public_slug
    dùng cho trang đăng ký công khai (không cần đăng nhập, xem events.community_views)."""
    VISIBILITY_CHOICES = (('public', 'Công khai'), ('private', 'Nội bộ'))
    STATUS_CHOICES = (('active', 'Đang diễn ra'), ('cancelled', 'Đã huỷ'))

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='community_events', db_column='company_id')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    location = models.CharField(max_length=255, blank=True, default='')
    map_url = models.CharField(max_length=500, blank=True, default='', help_text='Link Google Maps/Zoom hiện trên trang công khai')
    cover_image_url = models.CharField(max_length=500, null=True, blank=True)
    start_at = models.DateTimeField()
    end_at = models.DateTimeField(null=True, blank=True)
    visibility = models.CharField(max_length=10, choices=VISIBILITY_CHOICES, default='public')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    requires_approval = models.BooleanField(default=False, help_text='Duyệt đăng ký thủ công — đăng ký mới sẽ ở trạng thái "pending" chờ host duyệt')
    capacity = models.PositiveIntegerField(default=0, help_text='Giới hạn số lượng (registered+pending); 0 = không giới hạn')
    is_paid = models.BooleanField(default=False, help_text='Sự kiện có thu phí (bán vé) — xem EventTicketType')
    bank_transfer_info = models.TextField(blank=True, default='', help_text='Thông tin chuyển khoản hiện cho khách khi is_paid=True')
    public_slug = models.CharField(max_length=16, unique=True, default=_short_code, editable=False)
    host = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='hosted_community_events', db_column='host_id')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'community_events'
        ordering = ['-start_at']

    def __str__(self):
        return self.title


class EventTicketType(models.Model):
    """1 loại vé của 1 CommunityEvent có is_paid=True — giá 0 nghĩa là miễn phí
    (RSVP), chỉ hiển thị/thu thập thông tin, không có cổng thanh toán thật
    (khớp mockup: chỉ hiện "Thông tin chuyển khoản" để khách tự chuyển)."""
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    event = models.ForeignKey(CommunityEvent, on_delete=models.CASCADE, related_name='ticket_types', db_column='event_id')
    name = models.CharField(max_length=255)
    price = models.BigIntegerField(default=0, help_text='Giá vé (VNĐ); 0 = miễn phí')
    quantity = models.PositiveIntegerField(default=0, help_text='Số lượng vé loại này; 0 = không giới hạn')
    order_index = models.IntegerField(default=0)

    class Meta:
        db_table = 'event_ticket_types'
        ordering = ['order_index', 'id']

    def __str__(self):
        return f"{self.name} ({self.event.title})"


class EventRegistration(models.Model):
    """1 lượt đăng ký tham gia CommunityEvent — tạo qua trang công khai (ẩn danh,
    employee=None) hoặc tự đăng ký khi đã đăng nhập (employee được gán sẵn)."""
    STATUS_CHOICES = (
        ('pending', 'Chờ duyệt'), ('registered', 'Sẽ tham gia'), ('cancelled', 'Đã huỷ'),
    )

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    event = models.ForeignKey(CommunityEvent, on_delete=models.CASCADE, related_name='registrations', db_column='event_id')
    employee = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='event_registrations', db_column='employee_id')
    ticket_type = models.ForeignKey(
        EventTicketType, on_delete=models.SET_NULL, null=True, blank=True, related_name='registrations', db_column='ticket_type_id'
    )
    full_name = models.CharField(max_length=255)
    email = models.EmailField(max_length=255, null=True, blank=True)
    phone = models.CharField(max_length=50, blank=True, default='')
    note = models.TextField(blank=True, default='')
    ticket_code = models.CharField(max_length=12, unique=True, default=_short_code, editable=False)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='registered')
    checked_in_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'event_registrations'
        ordering = ['created_at']

    def __str__(self):
        return f"{self.full_name} → {self.event.title}"


class EventDepartmentInvite(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='department_invites', db_column='event_id')
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='event_invites', db_column='department_id')

    class Meta:
        db_table = 'event_department_invites'
        unique_together = ('event', 'department')


class EventEmployeeInvite(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='employee_invites', db_column='event_id')
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='event_invites', db_column='employee_id')

    class Meta:
        db_table = 'event_employee_invites'
        unique_together = ('event', 'employee')


class EventAttachment(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='attachments', db_column='event_id')
    file_url = models.CharField(max_length=500)
    file_name = models.CharField(max_length=255, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'event_attachments'


class Notification(models.Model):
    TYPE_CHOICES = (
        ('meeting_invite', 'Mời họp'),
        ('upcoming_meeting', 'Sắp diễn ra cuộc họp'),
        ('task_completed', 'Hoàn thành công việc'),
        ('work_report', 'Báo cáo công việc'),
        ('promotion', 'Thăng chức'),
        ('approval_pending', 'Chờ duyệt'),
        ('overdue_task', 'Công việc quá hạn'),
        ('general', 'Thông báo chung'),
    )

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='notifications', db_column='company_id')
    recipient = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='notifications', db_column='recipient_id')
    type = models.CharField(max_length=50, choices=TYPE_CHOICES)
    icon_key = models.CharField(max_length=50, null=True, blank=True)
    title = models.CharField(max_length=255)
    body = models.TextField(null=True, blank=True)
    link_url = models.CharField(max_length=500, null=True, blank=True)
    related_table = models.CharField(max_length=100, null=True, blank=True)
    related_id = models.CharField(max_length=36, null=True, blank=True)

    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)

    source_audit_log = models.ForeignKey(AuditLog, on_delete=models.SET_NULL, null=True, blank=True, related_name='notifications', db_column='source_audit_log_id')
    triggered_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='triggered_notifications', db_column='triggered_by')

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']

    def __str__(self):
        return f"Notification to {self.recipient.full_name}: {self.title}"
