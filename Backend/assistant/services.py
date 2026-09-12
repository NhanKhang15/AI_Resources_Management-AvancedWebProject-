"""Vòng lặp điều phối hội thoại Trợ lý AI: gọi LLM kèm tools, thực thi tool,
đưa kết quả trở lại LLM cho đến khi có câu trả lời text cuối cùng."""
import json
import logging

import requests
from django.core.cache import cache

from integrations.ai_client import call_llm
from .models import Message
from .prompts import build_system_prompt
from .tools import TOOL_SCHEMAS, dispatch_tool

logger = logging.getLogger(__name__)

MAX_TOOL_ITERATIONS = 5
DEFAULT_TITLE = 'Cuộc trò chuyện mới'


IMAGE_EXTENSIONS = ('.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp')
TEXT_EXTENSIONS = ('.txt', '.md', '.csv', '.json', '.log')
PDF_EXTENSIONS = ('.pdf',)
DOCX_EXTENSIONS = ('.docx',)

MAX_ATTACHMENT_CHARS = 8000
MIN_PDF_TOTAL_CHARS = 80  # dưới ngưỡng này coi là PDF scan (không có text layer thật)
MIN_PDF_AVG_CHARS_PER_PAGE = 20  # PDF ký số thường còn sót vài dòng metadata chữ ký/dấu (~10 ký tự/trang) — phải cao hơn mức đó rõ rệt mới coi là có text layer thật
MAX_PDF_SCAN_PAGES = 8  # giới hạn số trang render ảnh cho PDF scan, tránh phình token
PDF_RENDER_DPI = 110
ATTACHMENT_FETCH_TIMEOUT = 15
ATTACHMENT_CACHE_TTL = 3600  # tránh tải + parse lại cùng 1 file mỗi lượt chat trong hội thoại


def _extract_docx_text(raw: bytes) -> str:
    from io import BytesIO
    from docx import Document

    doc = Document(BytesIO(raw))
    return "\n".join(p.text for p in doc.paragraphs)


def _fetch_attachment_text(attachment_url, attachment_name):
    """Tải nội dung file đính kèm (txt/md/csv/json/log/docx) và trích văn bản thật
    để nhúng vào tin nhắn gửi LLM. Kết quả cache theo URL để không tải+parse lại
    cùng 1 file ở mỗi lượt hội thoại (tốn network và tốn token không cần thiết).
    Trả về None nếu không phải định dạng hỗ trợ hoặc tải/parse thất bại — khi đó
    caller quay về hành vi cũ (chỉ nêu tên file). PDF xử lý riêng ở _fetch_pdf_content
    vì có thể là PDF scan (ảnh), cần gửi ảnh cho model vision thay vì trích text."""
    ext = ('.' + attachment_name.rsplit('.', 1)[-1].lower()) if '.' in attachment_name else ''
    if ext not in TEXT_EXTENSIONS + DOCX_EXTENSIONS:
        return None

    cache_key = f"assistant:attachment_text:{attachment_url}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    try:
        resp = requests.get(attachment_url, timeout=ATTACHMENT_FETCH_TIMEOUT)
        resp.raise_for_status()
        if ext in TEXT_EXTENSIONS:
            text = resp.content.decode('utf-8', errors='replace')
        else:
            text = _extract_docx_text(resp.content)
    except Exception:
        logger.warning("Không đọc được nội dung tệp đính kèm %s", attachment_url, exc_info=True)
        return None

    text = text.strip()
    if len(text) > MAX_ATTACHMENT_CHARS:
        text = text[:MAX_ATTACHMENT_CHARS] + "\n[...đã cắt bớt, tệp còn dài hơn...]"

    cache.set(cache_key, text, ATTACHMENT_CACHE_TTL)
    return text


def _fetch_pdf_content(attachment_url):
    """Tải PDF và thử trích text thật (pymupdf). Nếu PDF có text layer (văn bản số),
    trả về ('text', nội_dung). Nếu là PDF scan/ký số dạng ảnh (không có text layer —
    rất phổ biến với văn bản/quyết định đã ký ở VN), render các trang đầu thành ảnh
    và trả về ('images', [data_uri,...], tổng_số_trang) để gửi cho model vision đọc
    (kể cả chữ ký, con dấu). Cache theo URL. None nếu tải/parse thất bại."""
    cache_key = f"assistant:attachment_pdf:{attachment_url}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    import base64
    import pymupdf

    try:
        resp = requests.get(attachment_url, timeout=ATTACHMENT_FETCH_TIMEOUT)
        resp.raise_for_status()
        doc = pymupdf.open(stream=resp.content, filetype='pdf')
        try:
            text = "\n".join(page.get_text() for page in doc).strip()
            avg_chars_per_page = len(text) / max(doc.page_count, 1)
            has_real_text = len(text) >= MIN_PDF_TOTAL_CHARS and avg_chars_per_page >= MIN_PDF_AVG_CHARS_PER_PAGE
            if has_real_text:
                if len(text) > MAX_ATTACHMENT_CHARS:
                    text = text[:MAX_ATTACHMENT_CHARS] + "\n[...đã cắt bớt, tệp còn dài hơn...]"
                result = ('text', text)
            else:
                total_pages = doc.page_count
                images = []
                for page in doc.pages(0, min(MAX_PDF_SCAN_PAGES, total_pages)):
                    pix = page.get_pixmap(dpi=PDF_RENDER_DPI)
                    b64 = base64.b64encode(pix.tobytes('png')).decode('ascii')
                    images.append(f"data:image/png;base64,{b64}")
                result = ('images', images, total_pages)
        finally:
            doc.close()
    except Exception:
        logger.warning("Không đọc được nội dung PDF đính kèm %s", attachment_url, exc_info=True)
        return None

    cache.set(cache_key, result, ATTACHMENT_CACHE_TTL)
    return result


def _to_llm_content(row):
    """Chèn tệp đính kèm (nếu có) vào nội dung gửi cho LLM. Ảnh được gửi dạng
    multimodal (image_url) để model (Gemini, có khả năng vision) đọc được chữ/nội
    dung thật trong ảnh — các loại tệp khác AI vẫn chỉ biết tên/link, không đọc được."""
    text = row['content']
    attachment_name = row['attachment_name']
    attachment_url = row['attachment_url']
    if not attachment_name:
        return text

    ext = ('.' + attachment_name.rsplit('.', 1)[-1].lower()) if '.' in attachment_name else ''

    if attachment_url and ext in IMAGE_EXTENSIONS:
        parts = []
        if text:
            parts.append({"type": "text", "text": text})
        parts.append({
            "type": "text",
            "text": f"[Ảnh đính kèm: {attachment_name}] Hãy đọc nội dung/chữ viết (kể cả chữ viết tay) trong ảnh này rồi trả lời/tóm tắt theo yêu cầu.",
        })
        parts.append({"type": "image_url", "image_url": {"url": attachment_url}})
        return parts

    if attachment_url and ext in PDF_EXTENSIONS:
        pdf_result = _fetch_pdf_content(attachment_url)
        if pdf_result and pdf_result[0] == 'text':
            note = f"\n\n[Nội dung tệp đính kèm \"{attachment_name}\"]:\n{pdf_result[1]}"
            return text + note
        if pdf_result and pdf_result[0] == 'images':
            _, images, total_pages = pdf_result
            parts = []
            if text:
                parts.append({"type": "text", "text": text})
            note = (
                f"[Tệp PDF scan đính kèm: {attachment_name} — {total_pages} trang, đã chuyển "
                f"{len(images)} trang đầu thành ảnh vì PDF không có text layer.] Hãy đọc nội dung/"
                "chữ viết (kể cả chữ ký, con dấu) trong các ảnh trang này rồi trả lời/tóm tắt theo yêu cầu."
            )
            parts.append({"type": "text", "text": note})
            for uri in images:
                parts.append({"type": "image_url", "image_url": {"url": uri}})
            return parts
        # tải/parse PDF thất bại -> rơi xuống fallback bên dưới

    extracted = _fetch_attachment_text(attachment_url, attachment_name) if attachment_url else None
    if extracted:
        note = f"\n\n[Nội dung tệp đính kèm \"{attachment_name}\"]:\n{extracted}"
        return text + note

    note = f"\n\n[Tệp đính kèm: {attachment_name}]"
    if attachment_url:
        note += f" ({attachment_url})"
    return text + note


def send_message(conversation, employee, user_content, attachment_url=None, attachment_name=None):
    Message.objects.create(
        conversation=conversation,
        role='user',
        content=user_content,
        attachment_url=attachment_url,
        attachment_name=attachment_name,
    )

    llm_messages = [
        {"role": m['role'], "content": _to_llm_content(m)}
        for m in conversation.messages.order_by('created_at').values(
            'role', 'content', 'attachment_url', 'attachment_name'
        )
    ]
    system_prompt = build_system_prompt(employee, conversation.company)

    final_text = "Yêu cầu cần quá nhiều bước xử lý, vui lòng thử chia nhỏ câu hỏi."
    for _ in range(MAX_TOOL_ITERATIONS):
        result = call_llm(
            messages=llm_messages,
            company_id=conversation.company_id,
            max_tokens=1200,
            system_prompt=system_prompt,
            tools=TOOL_SCHEMAS,
        )
        tool_calls = result.get('tool_calls')
        if not tool_calls:
            final_text = result.get('content') or "Xin lỗi, tôi chưa có câu trả lời phù hợp."
            break

        llm_messages.append({"role": "assistant", "content": result.get('content'), "tool_calls": tool_calls})
        for call in tool_calls:
            name = call['function']['name']
            try:
                args = json.loads(call['function']['arguments'] or '{}')
            except json.JSONDecodeError:
                args = {}
            try:
                tool_result = dispatch_tool(name, employee, conversation.company_id, args)
            except Exception as exc:
                tool_result = {"ok": False, "error": str(exc)}
            llm_messages.append({
                "role": "tool",
                "tool_call_id": call['id'],
                "content": json.dumps(tool_result, ensure_ascii=False, default=str),
            })

    assistant_msg = Message.objects.create(conversation=conversation, role='assistant', content=final_text)

    if conversation.title == DEFAULT_TITLE:
        conversation.title = user_content.strip()[:60]
    conversation.save(update_fields=['title', 'updated_at'])

    return assistant_msg
