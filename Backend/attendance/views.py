from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.services import get_employee_from_request
from .models import AttendanceRecord

STATUS_LABEL = {'on_time': 'On time', 'late': 'Late', None: '—'}


def _serialize(r):
    return {
        'id': r.id,
        'work_date': str(r.work_date),
        'check_in_at': r.check_in_at,
        'check_out_at': r.check_out_at,
        'status': r.status,
        'status_label': STATUS_LABEL[r.status],
    }


@api_view(['GET'])
def attendance_today_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    record = AttendanceRecord.objects.filter(employee=employee, work_date=timezone.localdate()).first()
    return Response(_serialize(record) if record else None)


@api_view(['POST'])
def attendance_check_in_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    company_id = request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    record, created = AttendanceRecord.objects.get_or_create(
        employee=employee, work_date=timezone.localdate(), defaults={'company_id': company_id},
    )
    if record.check_in_at:
        return Response({'detail': 'You\'ve already clocked in today'}, status=status.HTTP_400_BAD_REQUEST)
    record.check_in_at = timezone.now()
    record.save(update_fields=['check_in_at'])
    return Response(_serialize(record))


@api_view(['POST'])
def attendance_check_out_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    record = AttendanceRecord.objects.filter(employee=employee, work_date=timezone.localdate()).first()
    if not record or not record.check_in_at:
        return Response({'detail': 'You haven\'t clocked in today'}, status=status.HTTP_400_BAD_REQUEST)
    if record.check_out_at:
        return Response({'detail': 'You\'ve already clocked out today'}, status=status.HTTP_400_BAD_REQUEST)
    record.check_out_at = timezone.now()
    record.save(update_fields=['check_out_at'])
    return Response(_serialize(record))


@api_view(['GET'])
def attendance_history_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    month = request.query_params.get('month')  # YYYY-MM
    qs = AttendanceRecord.objects.filter(employee=employee)
    if month:
        year, mo = (int(x) for x in month.split('-'))
        qs = qs.filter(work_date__year=year, work_date__month=mo)
    return Response([_serialize(r) for r in qs[:60]])
