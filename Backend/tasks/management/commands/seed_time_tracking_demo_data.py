from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from employees.models import Employee
from tasks.models import Task, TimeLog

# (giờ ước lượng, [(lệch ngày so với hôm nay, số phút, ghi chú), ...])
PLAN = [
    (2.0, [(0, 60, 'Rà soát điều khoản hợp đồng'), (-7, 45, 'Trao đổi với đối tác')]),
    (4.0, [(-1, 90, 'Tổng hợp khiếu nại từ CSKH'), (-8, 60, 'Phân loại mức độ ưu tiên')]),
    (1.5, [(-2, 30, 'Cập nhật báo giá theo yêu cầu mới')]),
]


class Command(BaseCommand):
    help = (
        'Seed dữ liệu demo cho trang Chấm giờ: gán estimate_hours cho vài task đang mở của '
        'nhân viên test + tạo TimeLog trong tuần này và tuần trước để test tổng tuần/ước '
        'lượng vs thực tế. An toàn chạy lại nhiều lần (idempotent theo task+ngày+ghi chú).'
    )

    def add_arguments(self, parser):
        parser.add_argument('--email', default='khangnhanopi@gmail.com', help='Email nhân viên test')

    def handle(self, *args, **options):
        try:
            me = Employee.objects.get(email=options['email'])
        except Employee.DoesNotExist:
            raise CommandError(f'Không tìm thấy nhân viên với email "{options["email"]}"')

        my_open_tasks = list(
            Task.objects.filter(assignments__employee=me, is_completed=False).distinct().order_by('due_date')[:3]
        )
        if not my_open_tasks:
            raise CommandError(f'"{me.full_name}" chưa có task đang mở nào để gắn ước lượng/log công')

        today = timezone.localdate()
        estimates_set = 0
        logs_created = 0

        with transaction.atomic():
            for task, (estimate_hours, logs) in zip(my_open_tasks, PLAN):
                task.estimate_hours = estimate_hours
                task.save(update_fields=['estimate_hours'])
                estimates_set += 1
                for day_offset, minutes, note in logs:
                    _, created = TimeLog.objects.get_or_create(
                        task=task, employee=me, log_date=today + timedelta(days=day_offset), note=note,
                        defaults={'minutes': minutes},
                    )
                    if created:
                        logs_created += 1

        self.stdout.write(self.style.SUCCESS(f'Đã seed dữ liệu demo Chấm giờ cho "{me.full_name}":'))
        self.stdout.write(f'  Task được gán ước lượng: {estimates_set}')
        self.stdout.write(f'  TimeLog mới: +{logs_created}')
