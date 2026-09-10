import uuid
from django.db import models
from companies.models import Company
from employees.models import Employee


class OffboardingRecord(models.Model):
    """1 lượt xử lý nghỉ việc — chuyển việc/khách hàng chưa xong của `employee` sang
    `recipient` và vô hiệu hoá tài khoản `employee` (is_active=False, giữ lịch sử).
    Xem offboarding.views.process_offboarding_view."""
    KIND_CHOICES = (
        ('resignation', 'Thôi việc (theo nguyện vọng)'),
        ('termination', 'Chấm dứt HĐLĐ'),
    )

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='offboarding_records', db_column='company_id')
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='offboarding_records', db_column='employee_id')
    recipient = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='+', db_column='recipient_id')
    kind = models.CharField(max_length=20, choices=KIND_CHOICES, default='resignation')
    reason = models.TextField(blank=True, default='')
    handover_note = models.TextField(blank=True, default='')
    effective_date = models.DateField()
    decision_no = models.CharField(max_length=50, blank=True, default='')
    tasks_transferred = models.IntegerField(default=0)
    clients_transferred = models.IntegerField(default=0)
    processed_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='+', db_column='processed_by')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'offboarding_records'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.decision_no} — {self.employee.full_name}"
