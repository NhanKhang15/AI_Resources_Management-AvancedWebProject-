import { apiFetch } from "./client";

export type EventVisibility = "public" | "private";
export type EventStatus = "active" | "cancelled";

export interface MyRegistration {
  ticket_code: string;
  status: "registered" | "cancelled";
}

export interface CommunityEventItem {
  id: string;
  title: string;
  description: string;
  location: string;
  start_at: string;
  end_at: string | null;
  visibility: EventVisibility;
  status: EventStatus;
  public_slug: string;
  host_name: string | null;
  host_id?: string | null;
  registration_count: number;
  attendee_initials: string[];
  company_id?: string;
  created_at?: string;
  my_registration?: MyRegistration | null;
}

export interface PublicCommunityEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  start_at: string;
  end_at: string | null;
  visibility: EventVisibility;
  status: EventStatus;
  public_slug: string;
  host_name: string | null;
  registration_count: number;
  attendee_initials: string[];
  company_name: string;
}

export interface RegistrationItem {
  id: string;
  full_name: string;
  email: string | null;
  phone: string;
  note: string;
  ticket_code: string;
  status: "registered" | "cancelled";
  checked_in_at: string | null;
  created_at: string;
  is_employee: boolean;
}

export function getCommunityEvents(companyId: string): Promise<CommunityEventItem[]> {
  return apiFetch<CommunityEventItem[]>(`/community-events/?company_id=${companyId}`);
}

export function getCommunityEvent(id: string): Promise<CommunityEventItem> {
  return apiFetch<CommunityEventItem>(`/community-events/${id}/`);
}

export function createCommunityEvent(
  companyId: string,
  data: { title: string; description?: string; location?: string; start_at: string; end_at?: string | null; visibility?: EventVisibility }
): Promise<CommunityEventItem> {
  return apiFetch<CommunityEventItem>(`/community-events/`, {
    method: "POST",
    body: JSON.stringify({ company_id: companyId, ...data }),
  });
}

export function updateCommunityEvent(
  id: string,
  patch: Partial<{ title: string; description: string; location: string; start_at: string; end_at: string | null; visibility: EventVisibility; status: EventStatus }>
): Promise<CommunityEventItem> {
  return apiFetch<CommunityEventItem>(`/community-events/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function deleteCommunityEvent(id: string): Promise<void> {
  return apiFetch<void>(`/community-events/${id}/`, { method: "DELETE" });
}

export function registerForEvent(id: string): Promise<RegistrationItem> {
  return apiFetch<RegistrationItem>(`/community-events/${id}/register/`, { method: "POST" });
}

export function getEventRegistrations(id: string): Promise<RegistrationItem[]> {
  return apiFetch<RegistrationItem[]>(`/community-events/${id}/registrations/`);
}

export function checkInRegistration(id: string): Promise<RegistrationItem> {
  return apiFetch<RegistrationItem>(`/community-events/registrations/${id}/checkin/`, { method: "POST" });
}

// Công khai — trang đăng ký tham gia (/e/:slug), không đăng nhập nên không đi qua
// apiFetch (không cần/không có Bearer token).
const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export async function getPublicCommunityEvent(slug: string): Promise<PublicCommunityEvent> {
  const res = await fetch(`${BASE_URL}/community-events/public/${slug}/`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Không tải được sự kiện");
  }
  return res.json();
}

export async function registerPublicly(
  slug: string,
  data: { full_name: string; email?: string; phone?: string; note?: string }
): Promise<{ ticket_code: string; full_name: string }> {
  const res = await fetch(`${BASE_URL}/community-events/public/${slug}/register/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Đăng ký thất bại");
  }
  return res.json();
}
