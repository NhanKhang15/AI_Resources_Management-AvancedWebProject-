"""Module AI trung tâm — MỌI tính năng gọi LLM (tóm tắt cuộc họp, sau này là
Trợ lý/chatbot) đều phải đi qua call_llm() ở đây. Không nơi nào khác trong
codebase được gọi thẳng OpenRouter/requests cho việc này.

Provider mặc định: OpenRouter (https://openrouter.ai) — API tương thích chuẩn
OpenAI chat completions, cho phép đổi model bên dưới mà không phải sửa lại
bất kỳ call site nào (meetings/services.py chỉ biết đến call_llm()).

Model local (Ollama/vLLM, cũng chuẩn OpenAI): đặt LLM_BASE_URL (vd
http://localhost:11434/v1) + LLM_MODEL (vd llama3.1:8b) trong .env, không cần
API key. Mỗi lần gọi chọn provider 'cloud' (OpenRouter) hoặc 'local'; không
truyền thì dùng LLM_PROVIDER, mặc định 'local' nếu đã cấu hình model local.
"""
import os

import requests

from integrations.crypto import decrypt_api_key
from integrations.models import CompanyAISetting

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
DEFAULT_MODEL = "google/gemini-2.5-flash"
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_DEFAULT_MODEL = "llama-3.3-70b-versatile"
DEFAULT_TIMEOUT = 60
LOCAL_DEFAULT_TIMEOUT = 300  # model local chạy trên CPU/GPU yếu chậm hơn API cloud nhiều


# cloud = Gemini qua OpenRouter, groq = Llama 3.3 70B qua Groq, local = Ollama/vLLM
PROVIDERS = ('cloud', 'groq', 'local')


def is_local_available() -> bool:
    return bool(os.getenv('LLM_BASE_URL'))


def is_groq_available() -> bool:
    return bool(os.getenv('GROQ_API_KEY'))


def _resolve_provider(provider: str | None) -> str:
    return provider if provider in PROVIDERS else default_provider()


def default_provider() -> str:
    provider = os.getenv('LLM_PROVIDER')
    if provider in PROVIDERS:
        return provider
    return 'local' if is_local_available() else 'cloud'


def is_local_llm(provider: str | None = None) -> bool:
    return _resolve_provider(provider) == 'local'


def llm_supports_vision(provider: str | None = None) -> bool:
    """Chỉ Gemini (OpenRouter) đọc được ảnh. Llama 3.3 70B (Groq) chỉ đọc chữ;
    model local mặc định cũng coi là chỉ đọc chữ (Llama 3.x) — bật
    LLM_SUPPORTS_VISION=true nếu dùng model local có vision."""
    resolved = _resolve_provider(provider)
    if resolved == 'cloud':
        return True
    if resolved == 'groq':
        return False
    return os.getenv('LLM_SUPPORTS_VISION', 'false').lower() in ('true', '1', 't')


def available_models() -> dict:
    """Danh sách model cho UI chọn (Trợ lý AI)."""
    return {
        'default': default_provider(),
        'models': [
            {'id': 'cloud', 'label': 'Gemini 2.5 Flash', 'location': 'Cloud', 'available': True},
            {'id': 'groq', 'label': 'Llama 3.3 70B', 'location': 'Groq', 'available': is_groq_available()},
            {
                'id': 'local',
                'label': os.getenv('LLM_MODEL') or 'Model local',
                'location': 'Local',
                'available': is_local_available(),
            },
        ],
    }


class AIConfigError(Exception):
    """AI chưa được cấu hình/bật cho công ty này — lỗi nghiệp vụ rõ ràng,
    view nên trả 400/422 kèm message này thay vì để lộ traceback 500."""
    pass


def call_llm(
    messages: list[dict],
    company_id: str,
    max_tokens: int = 1000,
    system_prompt: str | None = None,
    stream: bool = False,
    tools: list[dict] | None = None,
    provider: str | None = None,
) -> str | dict:
    """Hàm DUY NHẤT gọi LLM (qua OpenRouter) trong toàn hệ thống.

    messages: dạng [{"role": "user"/"assistant", "content": "..."}] — hỗ trợ
    multi-turn ngay từ đầu để tái sử dụng được cho Trợ lý (chatbot) sau này.
    stream: để False cho các tác vụ một lượt (tóm tắt); chatbot sau này bật
    True để trả chữ dần (Server-Sent Events chuẩn OpenAI).
    tools: schema function-calling chuẩn OpenAI (Trợ lý AI dùng). Khi truyền
    tools, hàm trả về nguyên message dict (có thể chứa "tool_calls") thay vì
    chuỗi text, để caller tự xử lý vòng lặp gọi tool — không phá vỡ các call
    site cũ (tóm tắt cuộc họp...) vốn không truyền tools và vẫn nhận về string.
    provider: 'cloud' | 'groq' | 'local' | None (None = default_provider()).
    """
    setting = CompanyAISetting.objects.filter(company_id=company_id).first()
    provider = _resolve_provider(provider)
    local = provider == 'local'

    if provider == 'groq':
        if not is_groq_available():
            raise AIConfigError("The server has no GROQ_API_KEY configured for Llama 3.3 70B")
        if setting is not None and not setting.is_ai_enabled:
            raise AIConfigError("AI is turned off for this company")
        api_key = os.getenv('GROQ_API_KEY')
        url = GROQ_URL
        model = os.getenv('GROQ_MODEL') or GROQ_DEFAULT_MODEL
        timeout = DEFAULT_TIMEOUT
    elif local:
        if not is_local_available():
            raise AIConfigError("The server has no local AI model configured (LLM_BASE_URL)")
        # Model local không cần API key, nhưng công ty đã tắt AI thì vẫn tôn trọng.
        if setting is not None and not setting.is_ai_enabled:
            raise AIConfigError("AI is turned off for this company")
        api_key = os.getenv('LLM_API_KEY') or 'local'
        url = os.getenv('LLM_BASE_URL').rstrip('/') + '/chat/completions'
        model = os.getenv('LLM_MODEL')
        if not model:
            raise AIConfigError("LLM_MODEL is missing from the local model settings")
        timeout = int(os.getenv('LLM_TIMEOUT', LOCAL_DEFAULT_TIMEOUT))
    elif setting is not None:
        # Công ty đã có cấu hình riêng trong Settings — nguồn này luôn ưu
        # tiên hơn OPENROUTER_API_KEY ở .env (bên dưới), kể cả khi tắt AI.
        if not setting.is_ai_enabled:
            raise AIConfigError("AI is turned off for this company")
        try:
            api_key = decrypt_api_key(setting.api_key_encrypted)
        except ValueError as exc:
            raise AIConfigError(str(exc))
        if not api_key:
            raise AIConfigError("Invalid API key")
    else:
        # Chưa cấu hình riêng cho công ty này -> fallback OPENROUTER_API_KEY
        # ở .env (dùng chung cho toàn hệ thống, tiện cho dev/single-tenant).
        api_key = os.getenv('OPENROUTER_API_KEY')
        if not api_key:
            raise AIConfigError("AI isn't set up for this company. Add an API key in AI settings.")

    if provider == 'cloud':
        url = OPENROUTER_URL
        model = DEFAULT_MODEL
        timeout = DEFAULT_TIMEOUT

    payload_messages = list(messages)
    if system_prompt:
        payload_messages = [{"role": "system", "content": system_prompt}, *payload_messages]

    payload = {
        "model": model,
        "messages": payload_messages,
        "max_tokens": max_tokens,
        "stream": stream,
    }
    if tools:
        payload["tools"] = tools
        payload["tool_choice"] = "auto"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    if stream:
        # Chatbot (giai đoạn sau) sẽ tự xử lý response streaming này để trả
        # chữ dần. Chưa có caller nào dùng stream=True ở giai đoạn hiện tại.
        response = requests.post(url, json=payload, headers=headers, stream=True, timeout=timeout)
        response.raise_for_status()
        return response

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=timeout)
    except requests.ConnectionError:
        if local:
            raise AIConfigError("Couldn't reach the local AI model. Check that Ollama is running.")
        raise
    if provider == 'groq' and response.status_code == 429:
        raise AIConfigError("Groq's free quota is used up. Try again later or choose another model.")
    if provider == 'groq' and response.status_code == 404:
        raise AIConfigError(f"Groq no longer offers the model {model}. Change GROQ_MODEL in the settings.")
    response.raise_for_status()
    data = response.json()
    message = data["choices"][0]["message"]
    return message if tools else message["content"]
