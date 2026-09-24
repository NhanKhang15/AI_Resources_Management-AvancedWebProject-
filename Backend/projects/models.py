import uuid
from django.db import models
from companies.models import Company


class Project(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name='projects',
        db_column='company_id'
    )
    department = models.ForeignKey(
        'companies.Department',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='projects',
        db_column='department_id'
    )
    parent = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='children',
        db_column='parent_id'
    )
    name = models.CharField(max_length=255)
    status = models.CharField(max_length=50, null=True, blank=True)
    drive_folder_id = models.CharField(max_length=255, null=True, blank=True)
    drive_folder_url = models.CharField(max_length=500, null=True, blank=True)
    order_index = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'projects'

    def __str__(self):
        return self.name


class WorkspaceComment(models.Model):
    """Trao đổi trên trang Dự án › Thư mục — gắn vào đúng 1 Project hoặc 1
    Task (đúng với `nodeKey` kiểu "project-<id>"/"task-<id>" phía frontend).
    is_internal=True: chỉ nhân viên thấy ("Trao đổi nội bộ"); False: trao đổi
    với khách hàng ("Trao đổi với khách")."""
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, null=True, blank=True,
        related_name='comments', db_column='project_id',
    )
    task = models.ForeignKey(
        'tasks.Task', on_delete=models.CASCADE, null=True, blank=True,
        related_name='comments', db_column='task_id',
    )
    author = models.ForeignKey(
        'employees.Employee', on_delete=models.SET_NULL, null=True, blank=True, related_name='+',
    )
    content = models.TextField()
    is_internal = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'workspace_comments'
        ordering = ['created_at']

    def __str__(self):
        target = self.project_id or self.task_id
        return f"{target}: {self.content[:40]}"
