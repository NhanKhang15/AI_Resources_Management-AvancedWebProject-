from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from employees.models import Employee
from events.models import CommunityEvent, EventRegistration

DEMO_PREFIX = '[Demo] '


class Command(BaseCommand):
    help = (
        'Seed dữ liệu demo cho trang Sự kiện: 1 sự kiện công khai (có khách nội bộ + khách '
        'ngoài đăng ký qua link công khai, 1 người đã check-in) và 1 sự kiện nội bộ do đồng '
        'nghiệp tổ chức. An toàn chạy lại nhiều lần (idempotent theo tên sự kiện).'
    )

    def add_arguments(self, parser):
        parser.add_argument('--email', default='khangnhanopi@gmail.com', help='Email nhân viên test (host sự kiện công khai)')

    def handle(self, *args, **options):
        try:
            me = Employee.objects.get(email=options['email'])
        except Employee.DoesNotExist:
            raise CommandError(f'Không tìm thấy nhân viên với email "{options["email"]}"')

        company_link = me.employee_companies.select_related('company').first()
        if not company_link:
            raise CommandError(f'Nhân viên "{me.full_name}" chưa thuộc công ty nào')
        company = company_link.company

        colleague = Employee.objects.filter(employee_companies__company=company).exclude(id=me.id).first()

        now = timezone.now()
        events_created = 0
        regs_created = 0

        with transaction.atomic():
            public_event, created = CommunityEvent.objects.get_or_create(
                company=company, title=DEMO_PREFIX + 'Ra mắt sản phẩm Vela AI Core 2.0',
                defaults={
                    'description': 'Sự kiện ra mắt phiên bản Vela AI Core 2.0 — mời toàn thể công ty và khách mời tham dự.',
                    'location': 'Khách sạn Rex, Q1, TP.HCM',
                    'start_at': now + timedelta(days=14, hours=3),
                    'end_at': now + timedelta(days=14, hours=6),
                    'visibility': 'public',
                    'status': 'active',
                    'host': me,
                },
            )
            if created:
                events_created += 1

            reg1, c1 = EventRegistration.objects.get_or_create(
                event=public_event, employee=me,
                defaults={'full_name': me.full_name, 'email': me.email, 'phone': me.phone or ''},
            )
            if c1:
                regs_created += 1
                reg1.checked_in_at = now - timedelta(days=1)
                reg1.save(update_fields=['checked_in_at'])

            if colleague:
                _, c2 = EventRegistration.objects.get_or_create(
                    event=public_event, employee=colleague,
                    defaults={'full_name': colleague.full_name, 'email': colleague.email, 'phone': colleague.phone or ''},
                )
                regs_created += c2

            _, c3 = EventRegistration.objects.get_or_create(
                event=public_event, employee=None, full_name='Nguyễn Văn A',
                defaults={'email': 'nguyenvana@email.com', 'phone': '0909123456', 'note': 'Khách mời từ đối tác'},
            )
            regs_created += c3

            if colleague:
                private_event, created2 = CommunityEvent.objects.get_or_create(
                    company=company, title=DEMO_PREFIX + 'Team building Quý 3/2026',
                    defaults={
                        'description': 'Chuyến team building cuối quý cho toàn công ty.',
                        'location': 'Vũng Tàu',
                        'start_at': now + timedelta(days=21),
                        'end_at': now + timedelta(days=23),
                        'visibility': 'private',
                        'status': 'active',
                        'host': colleague,
                    },
                )
                if created2:
                    events_created += 1
                _, c4 = EventRegistration.objects.get_or_create(
                    event=private_event, employee=me,
                    defaults={'full_name': me.full_name, 'email': me.email},
                )
                regs_created += c4

        self.stdout.write(self.style.SUCCESS(f'Đã seed dữ liệu demo Sự kiện cho công ty "{company.name}":'))
        self.stdout.write(f'  Sự kiện mới: +{events_created}')
        self.stdout.write(f'  Lượt đăng ký mới: +{regs_created}')
        self.stdout.write(f'  Link công khai: /e/{public_event.public_slug}')
