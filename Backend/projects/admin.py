from django.contrib import admin
from .models import Project, WorkspaceComment


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('name', 'company', 'status', 'order_index', 'created_at')
    list_filter = ('status', 'company')
    search_fields = ('name', 'company__name')


@admin.register(WorkspaceComment)
class WorkspaceCommentAdmin(admin.ModelAdmin):
    list_display = ('project', 'task', 'author', 'is_internal', 'created_at')
    list_filter = ('is_internal',)
    search_fields = ('project__name', 'task__name', 'content')
