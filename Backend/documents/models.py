import uuid
from django.db import models
from companies.models import Company
from employees.models import Employee


class EmployeeDocument(models.Model):
    """1 văn bản của nhân viên (hợp đồng, quyết định bổ nhiệm, khen thưởng...) —
    file upload thật qua MinIO (tái dùng integrations.minio_storage, cùng endpoint
    /api/upload/ mà Trợ lý AI/Sự kiện đang dùng)."""
    DOC_TYPE_CHOICES = (
        ('contract', 'Hợp đồng lao động'),
        ('appointment', 'Quyết định bổ nhiệm'),
        ('reward', 'Khen thưởng'),
        ('discipline', 'Kỷ luật'),
        ('other', 'Khác'),
    )

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='employee_documents', db_column='company_id')
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='documents', db_column='employee_id')
    doc_type = models.CharField(max_length=20, choices=DOC_TYPE_CHOICES, default='other')
    title = models.CharField(max_length=255)
    file_url = models.CharField(max_length=500, null=True, blank=True)
    file_name = models.CharField(max_length=255, null=True, blank=True)
    note = models.CharField(max_length=500, blank=True, default='')
    uploaded_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='+', db_column='uploaded_by')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'employee_documents'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} — {self.employee.full_name}"
