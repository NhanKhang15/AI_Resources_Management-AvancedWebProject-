from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from employees.models import Employee
from wiki.models import WikiPage

DEMO_PREFIX = '[Demo] '


class Command(BaseCommand):
    help = (
        'Seed dữ liệu demo cho trang Tài liệu/Wiki: 1 trang gốc công khai có 2 trang con '
        '(lồng trang) + 1 trang riêng tư của nhân viên test. An toàn chạy lại nhiều lần '
        '(idempotent theo tiêu đề + trang cha).'
    )

    def add_arguments(self, parser):
        parser.add_argument('--email', default='khangnhanopi@gmail.com', help='Email nhân viên test (tác giả)')

    def handle(self, *args, **options):
        try:
            me = Employee.objects.get(email=options['email'])
        except Employee.DoesNotExist:
            raise CommandError(f'Không tìm thấy nhân viên với email "{options["email"]}"')

        company_link = me.employee_companies.select_related('company').first()
        if not company_link:
            raise CommandError(f'Nhân viên "{me.full_name}" chưa thuộc công ty nào')
        company = company_link.company

        created_count = 0

        def seed_page(title, content, icon, parent, is_public):
            nonlocal created_count
            page, created = WikiPage.objects.get_or_create(
                company=company, title=DEMO_PREFIX + title, parent=parent,
                defaults={'content': content, 'icon': icon, 'is_public': is_public, 'author': me},
            )
            if created:
                created_count += 1
            return page

        with transaction.atomic():
            handbook = seed_page(
                'Sổ tay công ty',
                '# Chào mừng\n\nĐây là kho tri thức nội bộ của công ty — quy trình, SOP, chính sách.\n\n'
                '- Đọc kỹ trước khi bắt đầu công việc\n- Cập nhật khi quy trình thay đổi',
                '📘', None, True,
            )
            seed_page(
                'Quy trình onboarding nhân viên mới',
                '# Quy trình onboarding\n\n1. Ký hợp đồng & nhận tài khoản hệ thống.\n'
                '2. Đào tạo hội nhập 3 ngày với phòng Nhân sự.\n3. Gán mentor theo dõi trong 30 ngày đầu.',
                '📗', handbook, True,
            )
            seed_page(
                'SOP bán hàng',
                '# Quy trình xử lý đơn hàng\n\n1. Tiếp nhận yêu cầu từ khách trên CRM.\n'
                '2. Báo giá & xác nhận trong 24h.\n3. Chuyển bộ phận vận hành xử lý đơn.',
                '📗', handbook, True,
            )
            seed_page(
                'Ghi chú riêng của tôi',
                '# Việc cần nhớ\n\n- Theo dõi tiến độ dự án Xây dựng thương hiệu 2026\n- Chuẩn bị báo cáo quý',
                '📝', None, False,
            )

        self.stdout.write(self.style.SUCCESS(f'Đã seed dữ liệu demo Tài liệu/Wiki cho công ty "{company.name}":'))
        self.stdout.write(f'  Trang mới: +{created_count}')
