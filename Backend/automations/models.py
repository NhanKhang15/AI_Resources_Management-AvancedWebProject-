import uuid
from django.db import models
from companies.models import Company
from employees.models import Employee


class Workflow(models.Model):
    """Luồng tự động RÚT GỌN — chỉ 1 cặp trigger/action thật (task quá hạn -> nhắc
    PIC/người phối hợp), không phải engine kéo-thả nhiều node như bản UI gốc.
    Chạy tay qua automations.views.run_workflow_view (gọi thật notify_task_event)."""
    TRIGGER_CHOICES = (('task_overdue', 'Khi có việc quá hạn'),)
    ACTION_CHOICES = (('notify_assignees', 'Nhắc người phụ trách qua thông báo'),)

    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='workflows', db_column='company_id')
    name = models.CharField(max_length=255)
    trigger_type = models.CharField(max_length=30, choices=TRIGGER_CHOICES, default='task_overdue')
    action_type = models.CharField(max_length=30, choices=ACTION_CHOICES, default='notify_assignees')
    is_enabled = models.BooleanField(default=True)
    run_count = models.IntegerField(default=0)
    last_run_at = models.DateTimeField(null=True, blank=True)
    last_run_result = models.CharField(max_length=255, blank=True, default='')
    created_by = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='+', db_column='created_by')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'workflows'
        ordering = ['-created_at']

    def __str__(self):
        return self.name
