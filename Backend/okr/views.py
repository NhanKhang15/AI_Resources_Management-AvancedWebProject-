from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from companies.models import Department
from employees.models import Employee
from .models import Objective, KeyResult


def _serialize_kr(kr):
    return {
        'id': kr.id,
        'title': kr.title,
        'unit': kr.unit,
        'start_value': kr.start_value,
        'current_value': kr.current_value,
        'target_value': kr.target_value,
        'progress_percent': round(kr.progress_percent, 1),
    }


def _serialize_objective(o):
    key_results = list(o.key_results.all())
    progress = round(sum(kr.progress_percent for kr in key_results) / len(key_results), 1) if key_results else 0.0
    return {
        'id': o.id,
        'title': o.title,
        'description': o.description,
        'period': o.period,
        'department': o.department.name if o.department_id else None,
        'department_id': o.department_id,
        'owner_name': o.owner.full_name if o.owner_id else None,
        'owner_id': o.owner_id,
        'status': o.status,
        'progress_percent': progress,
        'key_results': [_serialize_kr(kr) for kr in key_results],
        'created_at': o.created_at,
    }


@api_view(['GET', 'POST'])
def objectives_view(request):
    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'Thiếu company_id'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'POST':
        data = request.data
        title = (data.get('title') or '').strip()
        period = (data.get('period') or '').strip()
        if not title or not period:
            return Response({'detail': 'Thiếu tên mục tiêu hoặc kỳ'}, status=status.HTTP_400_BAD_REQUEST)

        department = Department.objects.filter(id=data.get('department_id')).first() if data.get('department_id') else None
        owner = Employee.objects.filter(id=data.get('owner_id')).first() if data.get('owner_id') else None

        objective = Objective.objects.create(
            company_id=company_id,
            title=title,
            description=(data.get('description') or '').strip(),
            period=period,
            department=department,
            owner=owner,
        )
        return Response(_serialize_objective(objective), status=status.HTTP_201_CREATED)

    objectives = Objective.objects.filter(company_id=company_id).select_related('department', 'owner').prefetch_related('key_results')
    period = request.query_params.get('period')
    if period:
        objectives = objectives.filter(period=period)
    department_id = request.query_params.get('department_id')
    if department_id:
        objectives = objectives.filter(department_id=department_id)
    return Response([_serialize_objective(o) for o in objectives])


@api_view(['GET', 'PATCH', 'DELETE'])
def objective_detail_view(request, pk):
    try:
        objective = Objective.objects.select_related('department', 'owner').prefetch_related('key_results').get(id=pk)
    except Objective.DoesNotExist:
        return Response({'detail': 'Không tìm thấy mục tiêu'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        return Response(_serialize_objective(objective))

    if request.method == 'DELETE':
        objective.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    data = request.data
    if 'title' in data:
        objective.title = (data['title'] or '').strip() or objective.title
    if 'description' in data:
        objective.description = data['description'] or ''
    if 'period' in data:
        objective.period = (data['period'] or '').strip() or objective.period
    if 'department_id' in data:
        objective.department = Department.objects.filter(id=data['department_id']).first() if data['department_id'] else None
    if 'owner_id' in data:
        objective.owner = Employee.objects.filter(id=data['owner_id']).first() if data['owner_id'] else None
    if 'status' in data:
        objective.status = data['status']
    objective.save()
    return Response(_serialize_objective(objective))


@api_view(['POST'])
def key_results_view(request, pk):
    try:
        objective = Objective.objects.get(id=pk)
    except Objective.DoesNotExist:
        return Response({'detail': 'Không tìm thấy mục tiêu'}, status=status.HTTP_404_NOT_FOUND)

    title = (request.data.get('title') or '').strip()
    if not title:
        return Response({'detail': 'Thiếu tên kết quả then chốt'}, status=status.HTTP_400_BAD_REQUEST)

    kr = KeyResult.objects.create(
        objective=objective,
        title=title,
        unit=(request.data.get('unit') or '').strip(),
        start_value=request.data.get('start_value') or 0,
        current_value=request.data.get('current_value') or 0,
        target_value=request.data.get('target_value') or 100,
    )
    return Response(_serialize_objective(objective), status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
def key_result_detail_view(request, pk):
    try:
        kr = KeyResult.objects.select_related('objective').get(id=pk)
    except KeyResult.DoesNotExist:
        return Response({'detail': 'Không tìm thấy kết quả then chốt'}, status=status.HTTP_404_NOT_FOUND)

    objective = kr.objective
    if request.method == 'DELETE':
        kr.delete()
        return Response(_serialize_objective(objective))

    data = request.data
    if 'title' in data:
        kr.title = (data['title'] or '').strip() or kr.title
    if 'unit' in data:
        kr.unit = data['unit'] or ''
    if 'start_value' in data:
        kr.start_value = data['start_value']
    if 'current_value' in data:
        kr.current_value = data['current_value']
    if 'target_value' in data:
        kr.target_value = data['target_value']
    kr.save()
    return Response(_serialize_objective(objective))
