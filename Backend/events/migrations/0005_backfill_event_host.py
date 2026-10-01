from django.db import migrations, models


def backfill_host(apps, schema_editor):
    """host vừa được thêm — mặc định lấy created_by cho các event đã có từ
    trước, để "Chủ trì" hiển thị đúng ngay cả khi chưa từng chọn lại."""
    Event = apps.get_model('events', 'Event')
    Event.objects.filter(host__isnull=True, created_by__isnull=False).update(host=models.F('created_by'))


class Migration(migrations.Migration):

    dependencies = [
        ('events', '0004_event_host'),
    ]

    operations = [
        migrations.RunPython(backfill_host, migrations.RunPython.noop),
    ]
