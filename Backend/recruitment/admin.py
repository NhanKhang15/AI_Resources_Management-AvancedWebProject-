from django.contrib import admin
from .models import JobPosting, Candidate, RecruitmentRequest


@admin.register(RecruitmentRequest)
class RecruitmentRequestAdmin(admin.ModelAdmin):
    list_display = ('position_title', 'department', 'headcount', 'status', 'requested_by', 'created_at')
    list_filter = ('status',)
    search_fields = ('position_title',)


@admin.register(JobPosting)
class JobPostingAdmin(admin.ModelAdmin):
    list_display = ('title', 'company', 'department', 'status', 'public_token', 'created_at')
    list_filter = ('company', 'status')
    search_fields = ('title', 'public_token')


@admin.register(Candidate)
class CandidateAdmin(admin.ModelAdmin):
    list_display = ('full_name', 'job_posting', 'stage', 'source', 'created_at')
    list_filter = ('stage',)
    search_fields = ('full_name', 'email', 'phone')
