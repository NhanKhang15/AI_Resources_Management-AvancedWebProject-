import uuid
from django.db import models
from companies.models import Company
from employees.models import Employee


class Payslip(models.Model):
    """1 phiếu lương theo kỳ (tháng) — kế toán/quản lý tạo đề xuất (status=pending),
    Giám đốc/Quản lý duyệt (xem payroll.views._can_approve, cùng mẫu với proposals app)."""
    STATUS_CHOICES = (
        ('pending', 'Chờ duyệt'),
        ('approved', 'Đã duyệt'),
        ('rejected', 'Từ chối'),
    )

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='payslips', db_column='company_id')
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='payslips', db_column='employee_id')
    period = models.CharField(max_length=7, help_text='Định dạng YYYY-MM')

    base_salary = models.BigIntegerField(default=0)
    allowance = models.BigIntegerField(default=0)
    bonus = models.BigIntegerField(default=0)
    insurance_deduction = models.BigIntegerField(default=0)
    tax_deduction = models.BigIntegerField(default=0)
    other_deduction = models.BigIntegerField(default=0)
    work_days = models.IntegerField(default=0)

    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    created_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='created_payslips', db_column='created_by')
    decided_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='decided_payslips', db_column='decided_by')
    decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'payslips'
        ordering = ['-period', 'employee__full_name']
        unique_together = ('employee', 'period')

    def __str__(self):
        return f"{self.employee.full_name} · {self.period}"

    @property
    def gross(self):
        return self.base_salary + self.allowance + self.bonus

    @property
    def net_pay(self):
        return self.gross - self.insurance_deduction - self.tax_deduction - self.other_deduction
