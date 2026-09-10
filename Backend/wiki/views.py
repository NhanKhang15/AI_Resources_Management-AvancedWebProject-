from django.db.models import Q
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from employees.services import get_employee_from_request
from integrations.ai_client import call_llm, AIConfigError
from .models import WikiPage


def _visible_q(employee):
    return Q(is_public=True) | Q(author=employee)


def _serialize(p):
    return {
        'id': p.id,
        'icon': p.icon,
        'title': p.title,
        'content': p.content,
        'parent_id': p.parent_id,
        'is_public': p.is_public,
        'author_name': p.author.full_name if p.author_id else None,
        'author_id': p.author_id,
        'updated_at': p.updated_at,
        'created_at': p.created_at,
    }


@api_view(['GET', 'POST'])
def wiki_pages_view(request):
    employee = get_employee_from_request(request)
    company_id = request.query_params.get('company_id') or request.data.get('company_id')
    if not company_id:
        return Response({'detail': 'Thiếu company_id'}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'POST':
        title = (request.data.get('title') or '').strip()
        if not title:
            return Response({'detail': 'Tiêu đề không được để trống'}, status=status.HTTP_400_BAD_REQUEST)

        page = WikiPage.objects.create(
            company_id=company_id,
            parent_id=request.data.get('parent_id') or None,
            icon=(request.data.get('icon') or '📄').strip()[:8] or '📄',
            title=title,
            content=request.data.get('content') or '',
            is_public=bool(request.data.get('is_public', True)),
            author=employee,
        )
        return Response(_serialize(page), status=status.HTTP_201_CREATED)

    pages = WikiPage.objects.filter(company_id=company_id).select_related('author')
    pages = pages.filter(_visible_q(employee)) if employee is not None else pages.filter(is_public=True)
    return Response([_serialize(p) for p in pages])


@api_view(['GET', 'PATCH', 'DELETE'])
def wiki_page_detail_view(request, pk):
    employee = get_employee_from_request(request)
    try:
        page = WikiPage.objects.select_related('author').get(id=pk)
    except WikiPage.DoesNotExist:
        return Response({'detail': 'Không tìm thấy trang'}, status=status.HTTP_404_NOT_FOUND)

    if not page.is_public and page.author_id != (employee.id if employee else None):
        return Response({'detail': 'Bạn không có quyền xem trang này'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        return Response(_serialize(page))

    if request.method == 'DELETE':
        page.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    data = request.data
    if 'title' in data:
        page.title = (data['title'] or '').strip() or page.title
    if 'content' in data:
        page.content = data['content'] or ''
    if 'icon' in data:
        page.icon = (data['icon'] or '📄').strip()[:8] or '📄'
    if 'parent_id' in data:
        page.parent_id = data['parent_id'] or None
    if 'is_public' in data:
        page.is_public = bool(data['is_public'])
    page.save()
    return Response(_serialize(page))


@api_view(['POST'])
def wiki_ai_assist_view(request):
    """Nhờ AI viết/mở rộng nội dung trang — tái dùng call_llm chung (giống
    recruitment.generate_jd_view). Công ty chưa cấu hình AI -> báo rõ lý do
    thay vì lỗi cứng, để FE hiển thị y hệt thông báo ở Trợ lý AI."""
    company_id = request.data.get('company_id')
    instruction = (request.data.get('instruction') or '').strip()
    title = (request.data.get('title') or '').strip()
    existing_content = request.data.get('existing_content') or ''
    if not company_id:
        return Response({'detail': 'Thiếu company_id'}, status=status.HTTP_400_BAD_REQUEST)
    if not instruction:
        return Response({'detail': 'Vui lòng nhập yêu cầu cho AI'}, status=status.HTTP_400_BAD_REQUEST)

    prompt = (
        f"Bạn đang giúp viết một trang tài liệu nội bộ (wiki) tiêu đề \"{title or 'chưa đặt tên'}\" "
        f"bằng markdown tiếng Việt.\n\n"
        + (f"Nội dung hiện có:\n{existing_content}\n\n" if existing_content.strip() else "Trang hiện đang trống.\n\n")
        + f"Yêu cầu: {instruction}\n\n"
        f"Trả về TOÀN BỘ nội dung markdown hoàn chỉnh cho trang (không thêm lời dẫn ngoài nội dung)."
    )

    try:
        content = call_llm(messages=[{"role": "user", "content": prompt}], company_id=company_id, max_tokens=1500)
        return Response({'content': content})
    except AIConfigError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response({'detail': f'AI viết nội dung thất bại: {e}'}, status=status.HTTP_502_BAD_GATEWAY)
