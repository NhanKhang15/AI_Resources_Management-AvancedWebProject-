from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from companies.models import Department
from employees.models import Employee, EmployeeDepartment
from okr.models import Objective, KeyResult

DEMO_PREFIX = '[Demo] '


def current_quarter_period():
    today = timezone.localdate()
    quarter = (today.month - 1) // 3 + 1
    return f"Q{quarter}/{today.year}"


class Command(BaseCommand):
    help = (
        'Seed dữ liệu demo cho trang Mục tiêu (OKR): 3 Objective (Công nghệ/Kinh doanh/Nhân sự) '
        'kèm Key Result ở nhiều mức tiến độ khác nhau, cho kỳ quý hiện tại (khớp mặc định của '
        'trang OKR). An toàn chạy lại nhiều lần (idempotent theo tiêu đề + kỳ).'
    )

    def add_arguments(self, parser):
        parser.add_argument('--email', default='khangnhanopi@gmail.com', help='Email nhân viên test (dùng để xác định công ty)')
        parser.add_argument('--period', default=None, help='Kỳ OKR, mặc định là quý hiện tại (VD: Q3/2026)')

    def handle(self, *args, **options):
        try:
            me = Employee.objects.get(email=options['email'])
        except Employee.DoesNotExist:
            raise CommandError(f'Không tìm thấy nhân viên với email "{options["email"]}"')

        company_link = me.employee_companies.select_related('company').first()
        if not company_link:
            raise CommandError(f'Nhân viên "{me.full_name}" chưa thuộc công ty nào')
        company = company_link.company
        period = options['period'] or current_quarter_period()

        def dept_and_owner(dept_name, fallback=me):
            dept = Department.objects.filter(company=company, name=dept_name).first()
            owner = fallback
            if dept:
                ed = EmployeeDepartment.objects.filter(department=dept).exclude(employee=me).first()
                owner = ed.employee if ed else fallback
            return dept, owner

        objectives_created = 0
        krs_created = 0

        def seed_objective(title, description, department, owner, key_results):
            nonlocal objectives_created, krs_created
            obj, created = Objective.objects.get_or_create(
                company=company, title=DEMO_PREFIX + title, period=period,
                defaults={'description': description, 'department': department, 'owner': owner, 'status': 'active'},
            )
            if created:
                objectives_created += 1
            for kr_title, start, current, target, unit in key_results:
                _, kc = KeyResult.objects.get_or_create(
                    objective=obj, title=kr_title,
                    defaults={'start_value': start, 'current_value': current, 'target_value': target, 'unit': unit},
                )
                if kc:
                    krs_created += 1

        tech_dept, tech_owner = dept_and_owner('Công nghệ')
        biz_dept, biz_owner = dept_and_owner('Kinh doanh')
        hr_dept, hr_owner = dept_and_owner('Nhân sự')

        with transaction.atomic():
            seed_objective(
                'Tăng tốc triển khai Vela AI Core cho khách hàng nội bộ',
                'Hoàn thiện trợ lý AI và đưa vào sử dụng rộng rãi trong công ty.',
                tech_dept, tech_owner,
                [
                    ('Hoàn thành tích hợp Claude + GPT + Gemini', 0, 2, 3, 'nền tảng'),
                    ('Đạt 90% người dùng nội bộ hài lòng', 0, 62, 90, '%'),
                ],
            )
            seed_objective(
                'Tăng trưởng doanh thu quý',
                'Đẩy mạnh ký kết hợp đồng doanh nghiệp mới.',
                biz_dept, biz_owner,
                [
                    ('Ký mới 15 hợp đồng doanh nghiệp', 0, 6, 15, 'HĐ'),
                    ('Tăng doanh thu 20% so với kỳ trước', 0, 12, 20, '%'),
                ],
            )
            seed_objective(
                'Nâng cao chất lượng đào tạo nhân sự',
                'Chuẩn hoá quy trình onboarding và đào tạo nội bộ.',
                hr_dept, hr_owner,
                [
                    ('Đào tạo 10 nhân viên mới', 0, 4, 10, 'người'),
                    ('Tỉ lệ hoàn thành onboarding đúng hạn', 0, 70, 100, '%'),
                ],
            )

        self.stdout.write(self.style.SUCCESS(f'Đã seed dữ liệu demo OKR cho công ty "{company.name}" · Kỳ {period}:'))
        self.stdout.write(f'  Objective mới: +{objectives_created}')
        self.stdout.write(f'  Key Result mới: +{krs_created}')
