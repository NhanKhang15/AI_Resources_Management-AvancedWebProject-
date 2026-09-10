import uuid
from django.db import models
from companies.models import Company, Department
from employees.models import Employee


class Objective(models.Model):
    """1 Objective (OKR) theo kỳ — tiến độ rollup từ trung bình % hoàn thành
    của các Key Result gắn vào (xem get_progress_percent)."""
    STATUS_CHOICES = (
        ('active', 'Đang chạy'),
        ('completed', 'Hoàn thành'),
        ('archived', 'Lưu trữ'),
    )

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='objectives', db_column='company_id')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    period = models.CharField(max_length=20)
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True, related_name='objectives', db_column='department_id')
    owner = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='owned_objectives', db_column='owner_id')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'objectives'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} ({self.period})"


class KeyResult(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    objective = models.ForeignKey(Objective, on_delete=models.CASCADE, related_name='key_results', db_column='objective_id')
    title = models.CharField(max_length=255)
    unit = models.CharField(max_length=50, blank=True, default='')
    start_value = models.FloatField(default=0)
    current_value = models.FloatField(default=0)
    target_value = models.FloatField(default=100)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'key_results'
        ordering = ['created_at']

    def __str__(self):
        return self.title

    @property
    def progress_percent(self):
        span = self.target_value - self.start_value
        if span == 0:
            return 100.0 if self.current_value >= self.target_value else 0.0
        pct = (self.current_value - self.start_value) / span * 100
        return max(0.0, min(100.0, pct))
