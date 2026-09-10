import uuid
from django.db import models
from companies.models import Company
from employees.models import Employee


class FinanceEntry(models.Model):
    """1 khoản thu/chi thủ công (nhập tay hoặc dán từ CSV kế toán) — cộng với quỹ
    lương đã duyệt (payroll.Payslip) và đề xuất đã duyệt (proposals.Proposal) để
    ra báo cáo thu–chi thật ở trang Tài chính AI (xem finance.views)."""
    TYPE_CHOICES = (('income', 'Thu'), ('expense', 'Chi'))

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='finance_entries', db_column='company_id')
    entry_date = models.DateField()
    type = models.CharField(max_length=10, choices=TYPE_CHOICES)
    description = models.CharField(max_length=255)
    amount = models.BigIntegerField()
    created_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='+', db_column='created_by')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'finance_entries'
        ordering = ['-entry_date', '-created_at']

    def __str__(self):
        return f"{self.get_type_display()} {self.amount} — {self.description}"
