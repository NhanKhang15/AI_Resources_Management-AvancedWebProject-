from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from employees.models import Employee
from projects.models import Project
from tasks.models import Task, TaskAssignment
from performance.models import PerformanceReview

DEMO_PREFIX = '[Demo] '

# (tên việc, effort_points, lệch hạn so với ngày hoàn thành — âm = trễ hạn)
TASK_PLAN = [
    ('Hoàn thành module báo cáo doanh thu', 5, 2),
    ('Xử lý phản hồi khách hàng ưu tiên cao', 3, 1),
    ('Rà soát hợp đồng quý này', 3, -2),
]


class Command(BaseCommand):
    help = (
        'Seed dữ liệu demo cho trang Hiệu suất: vài task đã hoàn thành trong kỳ hiện tại (để '
        'tính thật "Kết quả"/"Đúng hạn") + điểm Chất lượng/Chủ động/Đóng góp giá trị do quản lý '
        'chấm cho nhân viên test và 1 đồng nghiệp. An toàn chạy lại nhiều lần (idempotent).'
    )

    def add_arguments(self, parser):
        parser.add_argument('--email', default='khangnhanopi@gmail.com', help='Email nhân viên test')
        parser.add_argument('--period', default=None, help='Kỳ hiệu suất YYYY-MM, mặc định là tháng hiện tại')

    def handle(self, *args, **options):
        try:
            me = Employee.objects.get(email=options['email'])
        except Employee.DoesNotExist:
            raise CommandError(f'Không tìm thấy nhân viên với email "{options["email"]}"')

        company_link = me.employee_companies.select_related('company').first()
        if not company_link:
            raise CommandError(f'Nhân viên "{me.full_name}" chưa thuộc công ty nào')
        company = company_link.company

        project = Project.objects.filter(company=company).first()
        if not project:
            raise CommandError(f'Công ty "{company.name}" chưa có dự án nào để gắn task mẫu')

        colleague = Employee.objects.filter(employee_companies__company=company).exclude(id=me.id).first()

        today = timezone.localdate()
        period = options['period'] or f"{today.year:04d}-{today.month:02d}"
        now = timezone.now()

        tasks_created = 0

        def seed_completed_task(name, effort_points, due_offset, assignee):
            nonlocal tasks_created
            task, created = Task.objects.get_or_create(
                project=project, name=DEMO_PREFIX + name,
                defaults={
                    'status': 'Hoàn thành', 'is_completed': True, 'completed_at': now,
                    'due_date': today + timedelta(days=due_offset), 'effort_points': effort_points,
                },
            )
            if created:
                tasks_created += 1
            TaskAssignment.objects.get_or_create(task=task, employee=assignee, role='assignee', defaults={'assigned_by': me})

        with transaction.atomic():
            seed_completed_task(*TASK_PLAN[0], assignee=me)
            seed_completed_task(*TASK_PLAN[1], assignee=me)
            if colleague:
                seed_completed_task(*TASK_PLAN[2], assignee=colleague)

            PerformanceReview.objects.update_or_create(
                company=company, employee=me, period=period,
                defaults={'quality_score': 88, 'proactive_score': 82, 'value_score': 75, 'reviewed_by': me, 'reviewed_at': now},
            )
            if colleague:
                PerformanceReview.objects.update_or_create(
                    company=company, employee=colleague, period=period,
                    defaults={'quality_score': 80, 'proactive_score': 70, 'value_score': 60, 'reviewed_by': me, 'reviewed_at': now},
                )

        self.stdout.write(self.style.SUCCESS(f'Đã seed dữ liệu demo Hiệu suất cho công ty "{company.name}" · Kỳ {period}:'))
        self.stdout.write(f'  Task hoàn thành mới: +{tasks_created}')
        self.stdout.write('  Đã chấm Chất lượng/Chủ động/Đóng góp giá trị cho nhân viên test' + (' + đồng nghiệp' if colleague else ''))
