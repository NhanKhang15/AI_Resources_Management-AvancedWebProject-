import { tr } from "@/i18n";
import { apiFetch } from "./client";

export interface Conversation {
  id: string;
  company: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachment_url: string | null;
  attachment_name: string | null;
  created_at: string;
}

export interface SendMessageResponse {
  conversation: Conversation;
  message: AssistantMessage;
}

export type AiProvider = "cloud" | "groq" | "local";

export interface AiModelOption {
  id: AiProvider;
  label: string;
  location: string;
  available: boolean;
}

export interface AiModelsResponse {
  default: AiProvider;
  models: AiModelOption[];
}

export function getAssistantModels(): Promise<AiModelsResponse> {
  return apiFetch<AiModelsResponse>("/assistant/models/");
}

export function listConversations(companyId: string): Promise<Conversation[]> {
  return apiFetch<Conversation[]>(`/assistant/conversations/?company_id=${companyId}`);
}

export function createConversation(companyId: string): Promise<Conversation> {
  return apiFetch<Conversation>("/assistant/conversations/", {
    method: "POST",
    body: JSON.stringify({ company_id: companyId }),
  });
}

export function deleteConversation(id: string): Promise<null> {
  return apiFetch<null>(`/assistant/conversations/${id}/`, { method: tr("DELETE") });
}

export function getMessages(conversationId: string): Promise<AssistantMessage[]> {
  return apiFetch<AssistantMessage[]>(`/assistant/conversations/${conversationId}/messages/`);
}

export function sendMessage(
  conversationId: string,
  content: string,
  attachment?: { url: string; name: string } | null,
  provider?: AiProvider
): Promise<SendMessageResponse> {
  return apiFetch<SendMessageResponse>(`/assistant/conversations/${conversationId}/messages/`, {
    method: "POST",
    body: JSON.stringify({
      content,
      attachment_url: attachment?.url,
      attachment_name: attachment?.name,
      provider,
    }),
  });
}
