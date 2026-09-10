from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.services import get_employee_from_request
from .models import Task, TimeLog


def _serialize_log(log):
    return {
        'id': log.id,
        'task_id': log.task_id,
        'task_name': log.task.name,
        'minutes': log.minutes,
        'log_date': str(log.log_date),
        'note': log.note,
        'created_at': log.created_at,
    }


@api_view(['GET', 'POST'])
def time_logs_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Chưa xác thực'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'POST':
        data = request.data
        task_id = data.get('task_id')
        minutes = data.get('minutes')
        log_date = data.get('log_date')
        if not task_id or not minutes or not log_date:
            return Response({'detail': 'Thiếu task, thời lượng hoặc ngày'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            task = Task.objects.get(id=task_id)
        except Task.DoesNotExist:
            return Response({'detail': 'Không tìm thấy công việc'}, status=status.HTTP_404_NOT_FOUND)

        log = TimeLog.objects.create(
            task=task,
            employee=employee,
            minutes=int(minutes),
            log_date=log_date,
            note=(data.get('note') or '').strip(),
        )
        return Response(_serialize_log(log), status=status.HTTP_201_CREATED)

    qs = TimeLog.objects.filter(employee=employee).select_related('task')
    date_from = request.query_params.get('date_from')
    date_to = request.query_params.get('date_to')
    if date_from:
        qs = qs.filter(log_date__gte=date_from)
    if date_to:
        qs = qs.filter(log_date__lte=date_to)
    return Response([_serialize_log(log) for log in qs])


@api_view(['DELETE'])
def time_log_detail_view(request, pk):
    employee = get_employee_from_request(request)
    try:
        log = TimeLog.objects.get(id=pk, employee=employee)
    except TimeLog.DoesNotExist:
        return Response({'detail': 'Không tìm thấy bản ghi'}, status=status.HTTP_404_NOT_FOUND)
    log.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
