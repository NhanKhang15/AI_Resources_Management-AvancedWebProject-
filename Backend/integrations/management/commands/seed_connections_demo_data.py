from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from employees.models import Employee
from integrations.crypto import encrypt_api_key
from integrations.models import CompanyIntegrationSettings


class Command(BaseCommand):
    help = (
        'Seed dữ liệu demo cho trang Kết nối: Calendar ID, Zalo OA (ID + token mã hoá), '
        'Google Sheet, cấu hình Email — để trang hiển thị trạng thái "Đã kết nối" thay vì '
        'trống trơn. An toàn chạy lại nhiều lần (idempotent theo công ty, cập nhật giá trị).'
    )

    def add_arguments(self, parser):
        parser.add_argument('--email', default='khangnhanopi@gmail.com', help='Email nhân viên test (dùng để xác định công ty)')

    def handle(self, *args, **options):
        try:
            me = Employee.objects.get(email=options['email'])
        except Employee.DoesNotExist:
            raise CommandError(f'Không tìm thấy nhân viên với email "{options["email"]}"')

        company_link = me.employee_companies.select_related('company').first()
        if not company_link:
            raise CommandError(f'Nhân viên "{me.full_name}" chưa thuộc công ty nào')
        company = company_link.company

        with transaction.atomic():
            setting, created = CompanyIntegrationSettings.objects.update_or_create(
                company=company,
                defaults={
                    'google_calendar_id': f"{company.name.lower().replace(' ', '')}@group.calendar.google.com",
                    'zalo_oa_id': '1234567890123456789',
                    'zalo_oa_token_encrypted': encrypt_api_key('demo-zalo-oa-access-token'),
                    'gsheet_id': '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789',
                    'gsheet_gid': '0',
                    'mail_from': f"no-reply@{company.name.lower().replace(' ', '')}.vn",
                    'mail_display_name': 'Vela AI',
                    'mail_portal_base_url': '',
                    'updated_by': me,
                },
            )

        self.stdout.write(self.style.SUCCESS(f'Đã seed dữ liệu demo Kết nối cho công ty "{company.name}" ({"mới" if created else "đã cập nhật"}).'))
