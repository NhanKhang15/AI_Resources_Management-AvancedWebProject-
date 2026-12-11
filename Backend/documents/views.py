from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.models import Employee, EmployeeCompany
from employees.services import get_employee_from_request
from .models import EmployeeDocument

MANAGER_ROLES = ('Giám đốc', 'Quản lý')


def _can_manage(employee, company_id):
    return EmployeeCompany.objects.filter(
        employee=employee, company_id=company_id, role_in_company__in=MANAGER_ROLES
    ).exists()


def _serialize(d):
    return {
        'id': d.id,
        'employee_id': d.employee_id,
        'employee_name': d.employee.full_name,
        'doc_type': d.doc_type,
        'doc_type_label': dict(EmployeeDocument.DOC_TYPE_CHOICES).get(d.doc_type, d.doc_type),
        'title': d.title,
        'file_url': d.file_url,
        'file_name': d.file_name,
        'note': d.note,
        'created_at': d.created_at,
    }


@api_view(['GET', 'POST'])
def employee_documents_view(request):
    actor = get_employee_from_request(request)
    if actor is None:
        return Response({'detail': 'Not authenticated'}, status=status.HTTP_403_FORBIDDEN)

    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'company_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'POST':
        data = request.data
        target_employee_id = data.get('employee_id')
        title = (data.get('title') or '').strip()
        if not target_employee_id or not title:
            return Response({'detail': 'Employee and title are required'}, status=status.HTTP_400_BAD_REQUEST)
        if target_employee_id != actor.id and not _can_manage(actor, company_id):
            return Response({'detail': 'Only directors and managers can add documents for other people'}, status=status.HTTP_403_FORBIDDEN)
        try:
            target = Employee.objects.get(id=target_employee_id)
        except Employee.DoesNotExist:
            return Response({'detail': 'Employee not found'}, status=status.HTTP_404_NOT_FOUND)

        doc = EmployeeDocument.objects.create(
            company_id=company_id, employee=target, doc_type=data.get('doc_type') or 'other',
            title=title, file_url=data.get('file_url') or None, file_name=data.get('file_name') or None,
            note=(data.get('note') or '').strip(), uploaded_by=actor,
        )
        return Response(_serialize(doc), status=status.HTTP_201_CREATED)

    employee_id = request.query_params.get('employee_id') or actor.id
    if employee_id != actor.id and not _can_manage(actor, company_id):
        return Response({'detail': 'You can\'t view other people\'s documents'}, status=status.HTTP_403_FORBIDDEN)

    docs = EmployeeDocument.objects.filter(company_id=company_id, employee_id=employee_id).select_related('employee')
    return Response([_serialize(d) for d in docs])
