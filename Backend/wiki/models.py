import uuid
from django.db import models
from companies.models import Company
from employees.models import Employee


class WikiPage(models.Model):
    """1 trang tài liệu nội bộ (SOP, sổ tay, ghi chú...) — có thể lồng trang qua
    parent (cây tài liệu). Nội dung soạn markdown, hiển thị thô ở frontend."""
    id = models.CharField(max_length=36, primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='wiki_pages', db_column='company_id')
    parent = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='children', db_column='parent_id')
    icon = models.CharField(max_length=8, default='📄')
    title = models.CharField(max_length=255)
    content = models.TextField(blank=True, default='')
    is_public = models.BooleanField(default=True)
    author = models.ForeignKey(Employee, on_delete=models.SET_NULL, null=True, blank=True, related_name='wiki_pages', db_column='author_id')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'wiki_pages'
        ordering = ['title']

    def __str__(self):
        return self.title
