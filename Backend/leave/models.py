import uuid
from django.db import models
from companies.models import Company
from employees.models import Employee

ANNUAL_LEAVE_DAYS_PER_YEAR = 12


class LeaveRequest(models.Model):
    TYPE_CHOICES = (
        ('annual', 'Nghỉ phép năm'),
        ('sick', 'Nghỉ ốm'),
        ('unpaid', 'Nghỉ không lương'),
        ('other', 'Khác'),
    )
    STATUS_CHOICES = (
        ('pending', 'Chờ duyệt'),
        ('approved', 'Đã duyệt'),
        ('rejected', 'Từ chối'),
    )

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='leave_requests', db_column='company_id')
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='leave_requests', db_column='employee_id')
    leave_type = models.CharField(max_length=10, choices=TYPE_CHOICES, default='annual')
    start_date = models.DateField()
    end_date = models.DateField()
    reason = models.CharField(max_length=500, blank=True, default='')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    decided_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='+', db_column='decided_by')
    decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'leave_requests'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.employee.full_name} · {self.get_leave_type_display()} ({self.start_date}–{self.end_date})"

    @property
    def days(self):
        return (self.end_date - self.start_date).days + 1
