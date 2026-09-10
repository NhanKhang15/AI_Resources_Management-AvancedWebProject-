import uuid
from django.db import models
from companies.models import Company
from employees.models import Employee

LATE_AFTER_HOUR = 8
LATE_AFTER_MINUTE = 30


class AttendanceRecord(models.Model):
    """1 lượt chấm công/ngày của 1 nhân viên — điểm danh vào ca/ra ca (khác
    tasks.TimeLog vốn log giờ theo từng task, xem trang Chấm giờ)."""
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='attendance_records', db_column='company_id')
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='attendance_records', db_column='employee_id')
    work_date = models.DateField()
    check_in_at = models.DateTimeField(null=True, blank=True)
    check_out_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'attendance_records'
        ordering = ['-work_date']
        unique_together = ('employee', 'work_date')

    def __str__(self):
        return f"{self.employee.full_name} · {self.work_date}"

    @property
    def status(self):
        if not self.check_in_at:
            return None
        local_time = self.check_in_at.astimezone().time()
        on_time = (local_time.hour, local_time.minute) <= (LATE_AFTER_HOUR, LATE_AFTER_MINUTE)
        return 'on_time' if on_time else 'late'
