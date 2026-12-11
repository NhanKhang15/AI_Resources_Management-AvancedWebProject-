import { tr } from "@/i18n";
import { apiFetch } from "./client";

export type EventVisibility = "public" | "private";
export type EventStatus = "active" | "cancelled";
export type RegistrationStatus = "pending" | "registered" | "cancelled";

export interface MyRegistration {
  ticket_code: string;
  status: RegistrationStatus;
}

export interface EventTicketTypeItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

interface CommunityEventShared {
  id: string;
  title: string;
  description: string;
  location: string;
  map_url: string;
  cover_image_url: string | null;
  start_at: string;
  end_at: string | null;
  visibility: EventVisibility;
  status: EventStatus;
  requires_approval: boolean;
  capacity: number;
  spots_left: number | null;
  is_paid: boolean;
  bank_transfer_info: string;
  ticket_types: EventTicketTypeItem[];
  public_slug: string;
  host_name: string | null;
  registration_count: number;
  attendee_initials: string[];
}

export interface CommunityEventItem extends CommunityEventShared {
  host_id?: string | null;
  company_id?: string;
  created_at?: string;
  my_registration?: MyRegistration | null;
}

export interface PublicCommunityEvent extends CommunityEventShared {
  company_name: string;
}

export interface RegistrationItem {
  id: string;
  full_name: string;
  email: string | null;
  phone: string;
  note: string;
  ticket_code: string;
  status: RegistrationStatus;
  ticket_type_id: string | null;
  ticket_type_name: string | null;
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

export interface CommunityEventFormData {
  title: string;
  description?: string;
  location?: string;
  map_url?: string;
  cover_image_url?: string | null;
  start_at: string;
  end_at?: string | null;
  visibility?: EventVisibility;
  requires_approval?: boolean;
  capacity?: number;
  is_paid?: boolean;
  bank_transfer_info?: string;
  ticket_types?: { name: string; price: number; quantity: number }[];
}

export function createCommunityEvent(companyId: string, data: CommunityEventFormData): Promise<CommunityEventItem> {
  return apiFetch<CommunityEventItem>(`/community-events/`, {
    method: "POST",
    body: JSON.stringify({ company_id: companyId, ...data }),
  });
}

export function updateCommunityEvent(
  id: string,
  patch: Partial<CommunityEventFormData> & Partial<{ status: EventStatus }>
): Promise<CommunityEventItem> {
  return apiFetch<CommunityEventItem>(`/community-events/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function deleteCommunityEvent(id: string): Promise<void> {
  return apiFetch<void>(`/community-events/${id}/`, { method: tr("DELETE") });
}

export function registerForEvent(id: string, ticketTypeId?: string): Promise<RegistrationItem> {
  return apiFetch<RegistrationItem>(`/community-events/${id}/register/`, {
    method: "POST",
    body: JSON.stringify({ ticket_type_id: ticketTypeId }),
  });
}

export function getEventRegistrations(id: string): Promise<RegistrationItem[]> {
  return apiFetch<RegistrationItem[]>(`/community-events/${id}/registrations/`);
}

export function checkInRegistration(id: string): Promise<RegistrationItem> {
  return apiFetch<RegistrationItem>(`/community-events/registrations/${id}/checkin/`, { method: "POST" });
}

export function decideRegistration(id: string, decision: "registered" | "cancelled"): Promise<RegistrationItem> {
  return apiFetch<RegistrationItem>(`/community-events/registrations/${id}/decide/`, {
    method: "PATCH",
    body: JSON.stringify({ status: decision }),
  });
}

// Công khai — trang đăng ký tham gia (/e/:slug), không đăng nhập nên không đi qua
// apiFetch (không cần/không có Bearer token).
const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export async function getPublicCommunityEvent(slug: string): Promise<PublicCommunityEvent> {
  const res = await fetch(`${BASE_URL}/community-events/public/${slug}/`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || tr("Couldn't load the event"));
  }
  return res.json();
}

export async function registerPublicly(
  slug: string,
  data: { full_name: string; email?: string; phone?: string; note?: string; ticket_type_id?: string }
): Promise<{ ticket_code: string; full_name: string; status: RegistrationStatus }> {
  const res = await fetch(`${BASE_URL}/community-events/public/${slug}/register/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || tr("Registration failed"));
  }
  return res.json();
}
