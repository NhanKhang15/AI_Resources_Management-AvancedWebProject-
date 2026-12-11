import { tr } from "@/i18n";
import { apiFetch } from "./client";

export interface WikiPageItem {
  id: string;
  icon: string;
  title: string;
  content: string;
  parent_id: string | null;
  is_public: boolean;
  author_name: string | null;
  author_id: string | null;
  updated_at: string;
  created_at: string;
}

export function getWikiPages(companyId: string): Promise<WikiPageItem[]> {
  return apiFetch<WikiPageItem[]>(`/wiki/pages/?company_id=${companyId}`);
}

export function createWikiPage(
  companyId: string,
  data: { title: string; icon?: string; content?: string; parent_id?: string | null; is_public?: boolean }
): Promise<WikiPageItem> {
  return apiFetch<WikiPageItem>(`/wiki/pages/`, {
    method: "POST",
    body: JSON.stringify({ company_id: companyId, ...data }),
  });
}

export function updateWikiPage(
  id: string,
  patch: Partial<{ title: string; icon: string; content: string; parent_id: string | null; is_public: boolean }>
): Promise<WikiPageItem> {
  return apiFetch<WikiPageItem>(`/wiki/pages/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function deleteWikiPage(id: string): Promise<null> {
  return apiFetch<null>(`/wiki/pages/${id}/`, { method: tr("DELETE") });
}

export function aiAssistWiki(data: {
  company_id: string;
  title?: string;
  existing_content?: string;
  instruction: string;
}): Promise<{ content: string }> {
  return apiFetch(`/wiki/ai-assist/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
