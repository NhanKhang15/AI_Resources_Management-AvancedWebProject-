from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.services import get_employee_from_request
from integrations.ai_client import call_llm, AIConfigError
from tasks.models import Task
from tasks.notifications import notify_task_event
from .models import Workflow


def _serialize(w):
    return {
        'id': w.id,
        'name': w.name,
        'trigger_label': dict(Workflow.TRIGGER_CHOICES).get(w.trigger_type, w.trigger_type),
        'action_label': dict(Workflow.ACTION_CHOICES).get(w.action_type, w.action_type),
        'is_enabled': w.is_enabled,
        'run_count': w.run_count,
        'last_run_at': w.last_run_at,
        'last_run_result': w.last_run_result,
        'created_at': w.created_at,
    }


@api_view(['GET', 'POST'])
def workflows_view(request):
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'POST':
        name = (request.data.get('name') or '').strip()
        if not name:
            return Response({'detail': 'Automation name is required'}, status=status.HTTP_400_BAD_REQUEST)
        workflow = Workflow.objects.create(company_id=company_id, name=name, created_by=employee)
        return Response(_serialize(workflow), status=status.HTTP_201_CREATED)

    workflows = Workflow.objects.filter(company_id=company_id)
    return Response([_serialize(w) for w in workflows])


@api_view(['DELETE'])
def workflow_detail_view(request, pk):
    try:
        workflow = Workflow.objects.get(id=pk)
    except Workflow.DoesNotExist:
        return Response({'detail': 'Automation not found'}, status=status.HTTP_404_NOT_FOUND)
    workflow.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
def run_workflow_view(request, pk):
    """Chạy tay thật: quét task quá hạn chưa xong của công ty và nhắc PIC/người
    phối hợp qua thông báo trong hệ thống (tái dùng notify_task_event)."""
    actor = get_employee_from_request(request)
    if actor is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)
    try:
        workflow = Workflow.objects.get(id=pk)
    except Workflow.DoesNotExist:
        return Response({'detail': 'Automation not found'}, status=status.HTTP_404_NOT_FOUND)

    overdue_tasks = Task.objects.filter(
        project__company_id=workflow.company_id, is_completed=False, due_date__lt=timezone.localdate(),
    )
    notified = 0
    for task in overdue_tasks:
        before = notified
        notify_task_event(
            task, actor, 'overdue_task', f"[Automation] Overdue reminder: {task.name}",
            body=f"The automation \"{workflow.name}\" is reminding you that \"{task.name}\" is overdue.",
            company_id=workflow.company_id,
        )
        notified += 1

    workflow.run_count += 1
    workflow.last_run_at = timezone.now()
    workflow.last_run_result = f"Reminded {notified} overdue tasks"
    workflow.save(update_fields=['run_count', 'last_run_at', 'last_run_result'])

    return Response(_serialize(workflow))


@api_view(['POST'])
def suggest_workflow_name_view(request):
    """AI đặt tên luồng ngắn gọn từ mô tả tự do — luồng thật tạo ra vẫn chỉ có
    1 cặp trigger/action cố định (task quá hạn -> nhắc phụ trách), AI không tự
    dựng node mới (engine kéo-thả nằm ngoài phạm vi rút gọn của trang này)."""
    employee = get_employee_from_request(request)
    if employee is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.data.get('company_id')
    description = (request.data.get('description') or '').strip()
    if not company_id or not description:
        return Response({'detail': 'company_id and description are required'}, status=status.HTTP_400_BAD_REQUEST)

    prompt = (
        f"The user described an automation they want: \"{description}\".\n"
        f"The system currently supports exactly ONE kind of automation: when a task is overdue, automatically remind "
        f"its owner with a notification. Give this automation a short name (under 60 characters, in English) "
        f"that reflects the user's description. Return only the name, nothing else."
    )
    try:
        name = call_llm(messages=[{"role": "user", "content": prompt}], company_id=company_id, max_tokens=60)
    except AIConfigError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response({'detail': f'The AI couldn\'t name it: {e}'}, status=status.HTTP_502_BAD_GATEWAY)

    return Response({'name': name.strip().strip('"')})
