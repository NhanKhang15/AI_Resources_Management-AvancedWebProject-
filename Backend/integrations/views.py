import json
from datetime import timedelta

from django.core import signing
from django.http import HttpResponse
from django.conf import settings
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from companies.models import Company
from employees.models import EmployeeCompany
from employees.services import get_employee_from_request, employee_has_company_access
from integrations.crypto import encrypt_api_key
from integrations.models import AuditLog, CompanyAISetting, CompanyIntegrationSettings, GoogleDriveConfig
from integrations.google_drive import sync_entire_tree_to_drive, verify_write_access
from integrations.google_oauth import build_authorization_url, exchange_code_for_tokens, fetch_userinfo_email

MANAGER_ROLES = ('Giám đốc', 'Quản lý')

ACTION_LABEL = {'create': 'Created', 'update': 'Updated', 'delete': 'Deleted', 'login': 'Signed in'}

DRIVE_OAUTH_STATE_SALT = 'google-drive-oauth'


def _is_manager(employee, company_id):
    return EmployeeCompany.objects.filter(
        employee=employee, company_id=company_id, role_in_company__in=MANAGER_ROLES
    ).exists()


def _resolve_drive_root_id(company_id):
    """Kết nối Drive gắn ở công ty gốc — công ty con tự động dùng chung kết nối
    của công ty gốc, nên tự quy về root thay vì bắt frontend phải biết trước
    company_id nào là gốc. Trả None nếu company_id không tồn tại."""
    company = Company.objects.filter(id=company_id).first()
    return company.drive_account_company_id if company else None


def _google_drive_config_payload(cfg, company_id=None, **extra):
    if cfg is None:
        return {
            'company_id': company_id,
            'is_connected': False,
            'connected_email': None,
            'root_folder_id': None,
            'root_folder_url': None,
            'updated_at': None,
            **extra,
        }
    return {
        'company_id': cfg.company_id,
        'is_connected': bool(cfg.refresh_token_encrypted),
        'connected_email': cfg.connected_email,
        'root_folder_id': cfg.root_folder_id,
        'root_folder_url': cfg.root_folder_url,
        'updated_at': cfg.updated_at,
        **extra,
    }


@api_view(['GET'])
def recent_activity_view(request):
    current_emp = get_employee_from_request(request)
    if current_emp is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id')
    # company_id trước đây là filter tuỳ chọn, bỏ trống trả về log của MỌI công
    # ty; kể cả truyền vào cũng không xác minh nhân viên có thuộc công ty đó
    # không (audit bảo mật) — bắt buộc + kiểm tra quyền.
    if not employee_has_company_access(request, company_id):
        return Response({'detail': 'company_id is missing or you don\'t have access to it'}, status=status.HTTP_403_FORBIDDEN)
    try:
        limit = min(int(request.query_params.get('limit', 20)), 100)
    except ValueError:
        limit = 20

    qs = AuditLog.objects.select_related('changed_by').filter(company_id=company_id).order_by('-created_at')

    data = [
        {
            'id': a.id,
            'action': a.action,
            'description': a.description or f'{ACTION_LABEL.get(a.action, a.action)} {a.table_name}',
            'actor_id': a.changed_by_id,
            'actor_name': a.changed_by.full_name if a.changed_by else 'System',
            'actor_avatar_url': a.changed_by.avatar_url if a.changed_by else None,
            'created_at': a.created_at,
        }
        for a in qs[:limit]
    ]
    return Response(data)


@api_view(['GET', 'PUT'])
def ai_settings_view(request):
    current_emp = get_employee_from_request(request)
    if current_emp is None:
        return Response({'detail': 'This account isn\'t linked to an employee'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    setting = CompanyAISetting.objects.filter(company_id=company_id).first()

    if request.method == 'GET':
        return Response({
            'company_id': company_id,
            'is_ai_enabled': setting.is_ai_enabled if setting else False,
            'has_api_key': bool(setting and setting.api_key_encrypted) if setting else False,
        })

    is_manager = EmployeeCompany.objects.filter(
        employee=current_emp, company_id=company_id, role_in_company__in=MANAGER_ROLES
    ).exists()
    if not is_manager:
        return Response(
            {'detail': 'Only directors and managers can configure AI'},
            status=status.HTTP_403_FORBIDDEN,
        )

    if setting is None:
        setting = CompanyAISetting(company_id=company_id)

    api_key = request.data.get('api_key')
    if api_key:
        setting.api_key_encrypted = encrypt_api_key(api_key)

    if 'is_ai_enabled' in request.data:
        setting.is_ai_enabled = bool(request.data.get('is_ai_enabled'))

    setting.updated_by = current_emp
    setting.save()

    return Response({
        'company_id': company_id,
        'is_ai_enabled': setting.is_ai_enabled,
        'has_api_key': bool(setting.api_key_encrypted),
    })


@api_view(['GET', 'PUT'])
def google_drive_config_view(request):
    current_emp = get_employee_from_request(request)
    if current_emp is None:
        return Response({'detail': 'This account isn\'t linked to an employee'}, status=status.HTTP_403_FORBIDDEN)

    requested_company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not requested_company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    root_id = _resolve_drive_root_id(requested_company_id)
    if root_id is None:
        return Response({'detail': 'Company not found'}, status=status.HTTP_404_NOT_FOUND)

    cfg = GoogleDriveConfig.objects.filter(company_id=root_id).first()

    if request.method == 'GET':
        return Response(_google_drive_config_payload(cfg, company_id=root_id))

    if not _is_manager(current_emp, requested_company_id):
        return Response(
            {'detail': 'Only this company\'s directors and managers can configure Google Drive'},
            status=status.HTTP_403_FORBIDDEN,
        )

    if cfg is None or not cfg.refresh_token_encrypted:
        return Response(
            {'detail': 'No Google account is connected. Click "Sign in with Google" before saving the folder.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if 'root_folder_id' in request.data:
        cfg.root_folder_id = (request.data.get('root_folder_id') or '').strip() or None
    if 'root_folder_url' in request.data:
        cfg.root_folder_url = (request.data.get('root_folder_url') or '').strip() or None

    cfg.updated_by = current_emp
    cfg.save()

    verify_error = None
    resync_result = None

    if cfg.root_folder_id:
        try:
            verify_write_access(root_id, cfg.root_folder_id)
        except Exception as e:
            who = cfg.connected_email or 'the connected Google account'
            verify_error = f'Couldn\'t create content in the root folder. Check that the folder is shared with {who} as Editor, not just Viewer. Details: {e}'

        if verify_error is None:
            # "Đổi tài khoản/thư mục và đồng bộ luôn": nếu người dùng chọn xoá liên
            # kết cũ (đổi hẳn sang tài khoản khác), null hết ID cũ trước — nếu
            # không, sync_entire_tree_to_drive sẽ tưởng các bản ghi này đã đồng bộ
            # rồi (ID không rỗng) dù tài khoản mới không có quyền xem file cũ đó.
            # Chỉ áp dụng cho ĐÚNG công ty này (và công ty con của nó).
            if request.data.get('reset_existing_links'):
                from companies.models import Department
                from projects.models import Project
                from tasks.models import Task

                group_ids = [root_id]
                frontier = [root_id]
                while frontier:
                    children_ids = list(Company.objects.filter(parent_id__in=frontier).values_list('id', flat=True))
                    group_ids.extend(children_ids)
                    frontier = children_ids

                Company.objects.filter(id__in=group_ids).update(drive_folder_id=None, drive_folder_url=None)
                Department.objects.filter(company_id__in=group_ids).update(drive_folder_id=None, drive_folder_url=None)
                Project.objects.filter(company_id__in=group_ids).update(drive_folder_id=None, drive_folder_url=None)
                Task.objects.filter(project__company_id__in=group_ids).update(drive_file_id=None, drive_file_url=None)
                Task.objects.filter(department__company_id__in=group_ids).update(drive_file_id=None, drive_file_url=None)

            resync_result = sync_entire_tree_to_drive(root_id)

    return Response(_google_drive_config_payload(
        cfg, company_id=root_id, verified=verify_error is None, verify_error=verify_error, resync=resync_result,
    ))


@api_view(['POST'])
def google_drive_oauth_start_view(request):
    """Trả về link đăng nhập Google — frontend mở link này trong popup."""
    current_emp = get_employee_from_request(request)
    if current_emp is None:
        return Response({'detail': 'This account isn\'t linked to an employee'}, status=status.HTTP_403_FORBIDDEN)

    requested_company_id = request.data.get('company_id')
    if not requested_company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    root_id = _resolve_drive_root_id(requested_company_id)
    if root_id is None:
        return Response({'detail': 'Company not found'}, status=status.HTTP_404_NOT_FOUND)

    if not _is_manager(current_emp, requested_company_id):
        return Response(
            {'detail': 'Only this company\'s directors and managers can connect Google Drive'},
            status=status.HTTP_403_FORBIDDEN,
        )

    if not settings.GOOGLE_OAUTH_CLIENT_ID or not settings.GOOGLE_OAUTH_CLIENT_SECRET:
        return Response(
            {'detail': 'The server has no GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET in .env'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    state = signing.dumps({'company_id': root_id, 'employee_id': current_emp.id}, salt=DRIVE_OAUTH_STATE_SALT)
    return Response({'auth_url': build_authorization_url(state)})


def _oauth_popup_response(success: bool, message: str = '', email: str = '', company_id: str = ''):
    payload = json.dumps({
        'type': 'google-drive-oauth-result',
        'success': success,
        'message': message,
        'email': email,
        'company_id': company_id,
    })
    body = (
        'Đã kết nối Google Drive, cửa sổ này sẽ tự đóng...'
        if success else f'Google Drive connection failed: {message}'
    )
    html = (
        "<!doctype html><html><body style=\"font-family:sans-serif;padding:24px;\">"
        f"<script>window.opener && window.opener.postMessage({payload}, '*'); window.close();</script>"
        f"<p>{body}</p>"
        "</body></html>"
    )
    return HttpResponse(html)


def google_drive_oauth_callback_view(request):
    """Google redirect thẳng về đây (không qua JWT của app) sau khi người dùng
    bấm Cho phép — chạy trong popup, đóng cửa sổ và báo kết quả về cho trang
    Cài đặt qua postMessage."""
    error = request.GET.get('error')
    if error:
        return _oauth_popup_response(False, message=error)

    code = request.GET.get('code')
    state = request.GET.get('state')
    if not code or not state:
        return _oauth_popup_response(False, message='Google didn\'t return an authorization code')

    try:
        data = signing.loads(state, salt=DRIVE_OAUTH_STATE_SALT, max_age=600)
    except signing.BadSignature:
        return _oauth_popup_response(False, message='The connection session is invalid or expired. Please try again.')

    company_id = data['company_id']
    employee_id = data.get('employee_id')

    try:
        tokens = exchange_code_for_tokens(code)
        email = fetch_userinfo_email(tokens['access_token'])
    except Exception as e:
        return _oauth_popup_response(False, message=str(e), company_id=company_id)

    cfg, _created = GoogleDriveConfig.objects.get_or_create(company_id=company_id)
    cfg.connected_email = email
    cfg.access_token_encrypted = encrypt_api_key(tokens['access_token'])
    if tokens.get('refresh_token'):
        # Google chỉ trả refresh_token khi thật sự cần (lần đầu, hoặc do ta ép
        # prompt=consent) — luôn ghi đè để đảm bảo đổi tài khoản là có token mới.
        cfg.refresh_token_encrypted = encrypt_api_key(tokens['refresh_token'])
    cfg.token_expiry = timezone.now() + timedelta(seconds=tokens.get('expires_in', 3600))
    cfg.updated_by_id = employee_id
    cfg.save()

    return _oauth_popup_response(True, email=email, company_id=company_id)


def _serialize_integration_settings(company_id, setting):
    return {
        'company_id': company_id,
        'google_calendar_id': setting.google_calendar_id if setting else '',
        'is_calendar_connected': bool(setting and setting.google_calendar_id),
        'zalo_oa_id': setting.zalo_oa_id if setting else '',
        'has_zalo_token': bool(setting and setting.zalo_oa_token_encrypted),
        'is_zalo_connected': bool(setting and setting.zalo_oa_id and setting.zalo_oa_token_encrypted),
        'gsheet_id': setting.gsheet_id if setting else '',
        'gsheet_gid': setting.gsheet_gid if setting else '0',
        'is_gsheet_connected': bool(setting and setting.gsheet_id),
        'mail_from': setting.mail_from if setting else '',
        'mail_display_name': setting.mail_display_name if setting else '',
        'mail_portal_base_url': setting.mail_portal_base_url if setting else '',
        'is_mail_connected': bool(setting and setting.mail_from),
    }


@api_view(['GET', 'PATCH'])
def company_integration_settings_view(request):
    """Kết nối Calendar/Zalo OA/Sheet/Email — 1 dòng/công ty, cùng mẫu quyền với
    ai_settings_view (chỉ Giám đốc/Quản lý được sửa; Google Drive dùng
    GoogleDriveConfig + luồng OAuth riêng ở trên, không nằm trong bảng này)."""
    current_emp = get_employee_from_request(request)
    if current_emp is None:
        return Response({'detail': 'This account isn\'t linked to an employee'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    setting = CompanyIntegrationSettings.objects.filter(company_id=company_id).first()

    if request.method == 'GET':
        return Response(_serialize_integration_settings(company_id, setting))

    if not _is_manager(current_emp, company_id):
        return Response({'detail': 'Only directors and managers can configure integrations'}, status=status.HTTP_403_FORBIDDEN)

    if setting is None:
        setting = CompanyIntegrationSettings(company_id=company_id)

    data = request.data
    if 'google_calendar_id' in data:
        setting.google_calendar_id = (data.get('google_calendar_id') or '').strip()
    if 'zalo_oa_id' in data:
        setting.zalo_oa_id = (data.get('zalo_oa_id') or '').strip()
    if data.get('zalo_oa_token'):
        setting.zalo_oa_token_encrypted = encrypt_api_key(data['zalo_oa_token'])
    if 'gsheet_id' in data:
        setting.gsheet_id = (data.get('gsheet_id') or '').strip()
    if 'gsheet_gid' in data:
        setting.gsheet_gid = (data.get('gsheet_gid') or '0').strip() or '0'
    if 'mail_from' in data:
        setting.mail_from = (data.get('mail_from') or '').strip()
    if 'mail_display_name' in data:
        setting.mail_display_name = (data.get('mail_display_name') or '').strip()
    if 'mail_portal_base_url' in data:
        setting.mail_portal_base_url = (data.get('mail_portal_base_url') or '').strip()

    setting.updated_by = current_emp
    setting.save()
    return Response(_serialize_integration_settings(company_id, setting))
