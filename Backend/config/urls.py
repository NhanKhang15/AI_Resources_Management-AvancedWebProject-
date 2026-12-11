from django.contrib import admin
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from companies import views as company_views
from projects import views as project_views
from tasks import views as task_views
from tasks import templates_views as task_templates_views
from tasks import time_views as task_time_views
from tasks import report_views as task_report_views
from employees import views as employee_views
from employees import auth_views as employee_auth_views
from employees import scoring_views
from events import views as event_views
from events import community_views as community_event_views
from meetings import views as meeting_views
from integrations import views as integrations_views
from assistant import views as assistant_views
from proposals import views as proposal_views
from clients import views as client_views
from recruitment import views as recruitment_views
from wiki import views as wiki_views
from okr import views as okr_views
from payroll import views as payroll_views
from performance import views as performance_views
from offboarding import views as offboarding_views
from finance import views as finance_views
from documents import views as documents_views
from leave import views as leave_views
from attendance import views as attendance_views
from automations import views as automations_views

urlpatterns = [
    path('admin/', admin.site.urls),

    # Auth
    path('api/auth/login/', employee_auth_views.login_view, name='auth_login'),
    path('api/auth/register/', employee_auth_views.register_view, name='auth_register'),
    path('api/auth/refresh/', TokenRefreshView.as_view(), name='auth_refresh'),
    path('api/auth/me/', employee_auth_views.me_view, name='auth_me'),

    path('api/companies/', company_views.company_tree, name='company_tree'),
    path('api/companies/options/', company_views.company_options, name='company_options'),
    path('api/companies/create-with-folder/', company_views.create_company_with_folder, name='create_company_with_folder'),
    path('api/companies/sync-drive/', company_views.sync_drive_view, name='sync_drive'),
    path('api/statistics/overview/', company_views.statistics_overview, name='statistics_overview'),
    path('api/companies/<str:pk>/alert-settings/', company_views.company_alert_settings, name='company_alert_settings'),
    path('api/companies/<str:pk>/', company_views.company_detail, name='company_detail'),
    path('api/projects/', project_views.create_project, name='create_project'),
    path('api/projects/options/', project_views.project_options, name='project_options'),
    path('api/workspace-comments/', project_views.workspace_comments_view, name='workspace_comments'),
    path('api/projects/<str:pk>/', project_views.project_detail, name='project_detail'),
    path('api/tasks/', task_views.create_task, name='create_task'),
    path('api/tasks/all/', task_views.all_tasks_view, name='all_tasks'),
    path('api/tasks/mine/', task_views.my_tasks_view, name='my_tasks'),
    path('api/tasks/department/', task_views.department_tasks_view, name='department_tasks'),
    path('api/tasks/reorder/', task_views.reorder_tasks, name='reorder_tasks'),
    path('api/tasks/<str:task_id>/checklist/', task_views.task_checklist, name='task_checklist'),
    path('api/tasks/<str:pk>/remind/', task_views.task_remind_view, name='task_remind'),
    path('api/time-logs/', task_time_views.time_logs_view, name='time_logs'),
    path('api/time-logs/<str:pk>/', task_time_views.time_log_detail_view, name='time_log_detail'),
    path('api/reports/work-summary/', task_report_views.work_report_view, name='work_report'),
    path('api/reports/export/', task_report_views.work_report_export_view, name='work_report_export'),
    path('api/reports/send/', task_report_views.send_work_report_view, name='send_work_report'),
    path('api/tasks/<str:pk>/', task_views.task_detail, name='task_detail'),
    path('api/task-assignments/', task_views.create_task_assignment, name='create_task_assignment'),
    path('api/checklist-items/<str:pk>/', task_views.checklist_item_detail, name='checklist_item_detail'),
    path('api/proposals/', proposal_views.proposals_view, name='proposals'),
    path('api/proposals/<str:pk>/decide/', proposal_views.proposal_decide_view, name='proposal_decide'),
    path('api/employees/', employee_views.get_employees, name='get_employees'),
    path('api/employees/pending/', employee_views.pending_employees, name='pending_employees'),
    path('api/employees/<str:pk>/approve/', employee_views.approve_employee, name='approve_employee'),
    path('api/employees/<str:pk>/reject/', employee_views.reject_employee, name='reject_employee'),
    path('api/employees/<str:pk>/react/', employee_views.react_to_employee, name='react_to_employee'),
    path('api/departments/', company_views.get_departments, name='get_departments'),
    path('api/departments/<str:pk>/', company_views.department_detail, name='department_detail'),

    # Điểm/Level: Xếp hạng, Bảng vàng, Cấp bậc
    path('api/scoring/leaderboard/', scoring_views.leaderboard_view, name='scoring_leaderboard'),
    path('api/scoring/formula/', scoring_views.formula_view, name='scoring_formula'),
    path('api/scoring/levels/', scoring_views.levels_view, name='scoring_levels'),
    path('api/scoring/levels/<str:pk>/', scoring_views.level_detail_view, name='scoring_level_detail'),
    path('api/scoring/recalculate/', scoring_views.recalculate_view, name='scoring_recalculate'),
    path('api/scoring/me/', scoring_views.my_rating_view, name='scoring_me'),
    path('api/scoring/adjustments/', scoring_views.adjustments_view, name='scoring_adjustments'),

    # Mẫu việc · Lặp định kỳ · Phụ thuộc
    path('api/task-templates/', task_templates_views.task_templates_view, name='task_templates'),
    path('api/task-templates/<str:pk>/', task_templates_views.task_template_detail_view, name='task_template_detail'),
    path('api/task-recurring/', task_templates_views.recurring_tasks_view, name='recurring_tasks'),
    path('api/task-recurring/<str:pk>/', task_templates_views.recurring_task_detail_view, name='recurring_task_detail'),
    path('api/task-dependencies/', task_templates_views.task_dependencies_view, name='task_dependencies'),
    path('api/task-dependencies/<str:pk>/', task_templates_views.task_dependency_detail_view, name='task_dependency_detail'),

    # Khách hàng (CRM)
    path('api/clients/', client_views.clients_view, name='clients'),
    path('api/clients/<str:pk>/', client_views.client_detail_view, name='client_detail'),
    path('api/clients/<str:pk>/comments/', client_views.client_comments_view, name='client_comments'),

    # Tuyển dụng (ATS)
    path('api/recruitment/requests/', recruitment_views.recruitment_requests_view, name='recruitment_requests'),
    path('api/recruitment/requests/<str:pk>/decide/', recruitment_views.recruitment_request_decide_view, name='recruitment_request_decide'),
    path('api/recruitment/jobs/', recruitment_views.job_postings_view, name='job_postings'),
    path('api/recruitment/jobs/<str:pk>/', recruitment_views.job_posting_detail_view, name='job_posting_detail'),
    path('api/recruitment/jobs/<str:pk>/candidates/', recruitment_views.job_candidates_view, name='job_candidates'),
    path('api/recruitment/candidates/<str:pk>/', recruitment_views.candidate_detail_view, name='candidate_detail'),
    path('api/recruitment/generate-jd/', recruitment_views.generate_jd_view, name='generate_jd'),
    # Công khai — trang ứng tuyển không đăng nhập (xem recruitment.views)
    path('api/recruitment/public/<str:token>/', recruitment_views.public_job_posting_view, name='public_job_posting'),
    path('api/recruitment/public/<str:token>/apply/', recruitment_views.public_apply_view, name='public_apply'),
    path('api/wiki/pages/', wiki_views.wiki_pages_view, name='wiki_pages'),
    path('api/wiki/pages/<str:pk>/', wiki_views.wiki_page_detail_view, name='wiki_page_detail'),
    path('api/wiki/ai-assist/', wiki_views.wiki_ai_assist_view, name='wiki_ai_assist'),
    path('api/okr/objectives/', okr_views.objectives_view, name='objectives'),
    path('api/okr/objectives/<str:pk>/', okr_views.objective_detail_view, name='objective_detail'),
    path('api/okr/objectives/<str:pk>/key-results/', okr_views.key_results_view, name='key_results'),
    path('api/okr/key-results/<str:pk>/', okr_views.key_result_detail_view, name='key_result_detail'),
    path('api/payroll/payslips/', payroll_views.payslips_view, name='payslips'),
    path('api/payroll/payslips/<str:pk>/decide/', payroll_views.payslip_decide_view, name='payslip_decide'),
    path('api/payroll/summary/', payroll_views.payroll_summary_view, name='payroll_summary'),
    path('api/performance/team/', performance_views.team_performance_view, name='team_performance'),
    path('api/performance/reviews/', performance_views.submit_review_view, name='submit_performance_review'),
    path('api/offboarding/records/', offboarding_views.offboarding_records_view, name='offboarding_records'),
    path('api/offboarding/process/', offboarding_views.process_offboarding_view, name='process_offboarding'),
    path('api/finance/entries/', finance_views.finance_entries_view, name='finance_entries'),
    path('api/finance/summary/', finance_views.finance_summary_view, name='finance_summary'),
    path('api/finance/ai-analyze/', finance_views.finance_ai_analyze_view, name='finance_ai_analyze'),
    path('api/documents/', documents_views.employee_documents_view, name='employee_documents'),
    path('api/leave/requests/', leave_views.leave_requests_view, name='leave_requests'),
    path('api/leave/requests/<str:pk>/decide/', leave_views.leave_decide_view, name='leave_decide'),
    path('api/leave/balance/', leave_views.leave_balance_view, name='leave_balance'),
    path('api/attendance/today/', attendance_views.attendance_today_view, name='attendance_today'),
    path('api/attendance/check-in/', attendance_views.attendance_check_in_view, name='attendance_check_in'),
    path('api/attendance/check-out/', attendance_views.attendance_check_out_view, name='attendance_check_out'),
    path('api/attendance/history/', attendance_views.attendance_history_view, name='attendance_history'),
    path('api/automations/workflows/', automations_views.workflows_view, name='workflows'),
    path('api/automations/workflows/<str:pk>/', automations_views.workflow_detail_view, name='workflow_detail'),
    path('api/automations/workflows/<str:pk>/run/', automations_views.run_workflow_view, name='run_workflow'),
    path('api/automations/suggest-name/', automations_views.suggest_workflow_name_view, name='suggest_workflow_name'),

    # Events & Drivers
    path('api/events/', event_views.get_events, name='get_events'),
    path('api/events/create/', event_views.create_event_view, name='create_event'),
    path('api/events/<str:pk>/', event_views.event_detail_view, name='event_detail'),
    path('api/community-events/', community_event_views.community_events_view, name='community_events'),
    path('api/community-events/public/<str:slug>/', community_event_views.public_community_event_view, name='public_community_event'),
    path('api/community-events/public/<str:slug>/register/', community_event_views.public_community_event_register_view, name='public_community_event_register'),
    path('api/community-events/<str:pk>/', community_event_views.community_event_detail_view, name='community_event_detail'),
    path('api/community-events/<str:pk>/register/', community_event_views.community_event_register_view, name='community_event_register'),
    path('api/community-events/<str:pk>/registrations/', community_event_views.community_event_registrations_view, name='community_event_registrations'),
    path('api/community-events/registrations/<str:pk>/checkin/', community_event_views.registration_checkin_view, name='community_event_checkin'),
    path('api/community-events/registrations/<str:pk>/decide/', community_event_views.registration_decide_view, name='community_event_registration_decide'),
    path('api/drivers/', event_views.get_drivers, name='get_drivers'),

    # Notifications
    path('api/notifications/', event_views.get_notifications, name='get_notifications'),
    path('api/notifications/<str:pk>/read/', event_views.mark_notification_read, name='mark_notification_read'),
    path('api/notifications/read-all/', event_views.mark_all_notifications_read, name='mark_all_notifications_read'),

    # Upload
    path('api/upload/', event_views.upload_file_view, name='upload_file'),

    # Meeting transcripts (Ghi âm & Tóm tắt cuộc họp)
    path('api/meeting-transcripts/', meeting_views.meeting_transcripts_view, name='meeting_transcripts'),
    path('api/meeting-transcripts/<str:pk>/', meeting_views.meeting_transcript_delete_view, name='meeting_transcript_delete'),
    path('api/meeting-transcripts/<str:pk>/summarize/', meeting_views.meeting_transcript_summarize_view, name='meeting_transcript_summarize'),

    # AI settings (module AI dùng chung)
    path('api/settings/ai/', integrations_views.ai_settings_view, name='ai_settings'),
    path('api/settings/integrations/', integrations_views.company_integration_settings_view, name='company_integration_settings'),
    path('api/activity/', integrations_views.recent_activity_view, name='recent_activity'),
    path('api/integrations/google-drive/config/', integrations_views.google_drive_config_view, name='google_drive_config'),
    path('api/integrations/google-drive/oauth/start/', integrations_views.google_drive_oauth_start_view, name='google_drive_oauth_start'),
    path('api/integrations/google-drive/oauth/callback/', integrations_views.google_drive_oauth_callback_view, name='google_drive_oauth_callback'),

    # Trợ lý AI (chatbot + tool-calling)
    path('api/assistant/models/', assistant_views.assistant_models_view, name='assistant_models'),
    path('api/assistant/conversations/', assistant_views.conversations_view, name='assistant_conversations'),
    path('api/assistant/conversations/<str:pk>/', assistant_views.conversation_delete_view, name='assistant_conversation_delete'),
    path('api/assistant/conversations/<str:pk>/messages/', assistant_views.conversation_messages_view, name='assistant_conversation_messages'),
]
