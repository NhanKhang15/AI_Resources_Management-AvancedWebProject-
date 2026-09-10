from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from employees.models import Employee
from payroll.models import Payslip

DEMO_NOTE_PREFIX = '[Demo] '


def shift_period(period, months):
    year, month = (int(x) for x in period.split('-'))
    total = (year * 12 + (month - 1)) + months
    return f"{total // 12:04d}-{total % 12 + 1:02d}"


class Command(BaseCommand):
    help = (
        'Seed dữ liệu demo cho trang Bảng lương: phiếu lương kỳ trước (đã duyệt, để test '
        '"Phiếu lương của tôi" + báo cáo tài chính) và kỳ này (chờ duyệt, để test tab Duyệt '
        'lương) cho nhân viên test + 2 đồng nghiệp. An toàn chạy lại nhiều lần (idempotent '
        'theo nhân viên + kỳ).'
    )

    def add_arguments(self, parser):
        parser.add_argument('--email', default='khangnhanopi@gmail.com', help='Email nhân viên test')

    def handle(self, *args, **options):
        try:
            me = Employee.objects.get(email=options['email'])
        except Employee.DoesNotExist:
            raise CommandError(f'Không tìm thấy nhân viên với email "{options["email"]}"')

        company_link = me.employee_companies.select_related('company').first()
        if not company_link:
            raise CommandError(f'Nhân viên "{me.full_name}" chưa thuộc công ty nào')
        company = company_link.company

        colleagues = list(Employee.objects.filter(employee_companies__company=company).exclude(id=me.id)[:2])

        today = timezone.localdate()
        current_period = f"{today.year:04d}-{today.month:02d}"
        previous_period = shift_period(current_period, -1)

        created_count = 0

        def seed_payslip(employee, period, base, allowance, bonus, insurance, tax, status):
            nonlocal created_count
            payslip, created = Payslip.objects.get_or_create(
                employee=employee, period=period,
                defaults={
                    'company': company, 'base_salary': base, 'allowance': allowance, 'bonus': bonus,
                    'insurance_deduction': insurance, 'tax_deduction': tax, 'work_days': 22,
                    'status': status, 'created_by': me,
                    'decided_by': me if status == 'approved' else None,
                    'decided_at': timezone.now() if status == 'approved' else None,
                },
            )
            if created:
                created_count += 1

        with transaction.atomic():
            seed_payslip(me, previous_period, 40_000_000, 3_000_000, 2_000_000, 1_500_000, 1_000_000, 'approved')
            seed_payslip(me, current_period, 40_000_000, 3_000_000, 0, 1_500_000, 1_000_000, 'pending')

            for i, colleague in enumerate(colleagues):
                base = 25_000_000 + i * 5_000_000
                seed_payslip(colleague, previous_period, base, 1_000_000, 1_000_000, 900_000, 500_000, 'approved')
                seed_payslip(colleague, current_period, base, 1_000_000, 0, 900_000, 500_000, 'pending')

        self.stdout.write(self.style.SUCCESS(f'Đã seed dữ liệu demo Bảng lương cho công ty "{company.name}":'))
        self.stdout.write(f'  Phiếu lương mới: +{created_count} (kỳ trước {previous_period} đã duyệt, kỳ này {current_period} chờ duyệt)')
