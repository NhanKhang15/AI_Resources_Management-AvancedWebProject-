import uuid
from django.db import models
from companies.models import Company
from employees.models import Employee


class PerformanceReview(models.Model):
    """Điểm 3 chiều KHÔNG tự tính được từ dữ liệu sẵn có (Chất lượng, Chủ động,
    Đóng góp giá trị) — quản lý tự chấm mỗi kỳ. 2 chiều còn lại (Kết quả, Đúng
    hạn) tính thật từ Task, xem performance.views.compute_result_ontime."""
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='performance_reviews', db_column='company_id')
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='performance_reviews', db_column='employee_id')
    period = models.CharField(max_length=7, help_text='Định dạng YYYY-MM')

    quality_score = models.FloatField(null=True, blank=True)
    proactive_score = models.FloatField(null=True, blank=True)
    value_score = models.FloatField(null=True, blank=True)

    reviewed_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='+', db_column='reviewed_by')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'performance_reviews'
        unique_together = ('employee', 'period')

    def __str__(self):
        return f"{self.employee.full_name} · {self.period}"
