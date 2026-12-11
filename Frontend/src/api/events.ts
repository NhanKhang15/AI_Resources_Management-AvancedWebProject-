import { tr } from "@/i18n";
import { apiFetch } from "./client";
import { getAccessToken } from "../auth/tokenStorage";

export interface EventCreateData {
  company_id: string;
  type: "meeting" | "personal" | "reminder";
  title: string;
  content?: string;
  event_date: string;
  start_time?: string;
  end_time?: string;
  location?: string;
  online_meeting_link?: string;
  host_id?: string | null;
  need_pickup_car?: boolean;
  driver_id?: string;
  has_gift?: boolean;
  gift_note?: string;
  invite_all_company?: boolean;
  invited_department_ids?: string[];
  invited_employee_ids?: string[];
  attachment_urls?: { url: string; name?: string }[] | string[];
}

export async function getEvents(year: number, month: number, companyId?: string): Promise<any[]> {
  const query = new URLSearchParams({
    year: String(year),
    month: String(month),
  });
  if (companyId) query.append("company_id", companyId);
  return apiFetch<any[]>(`/events/?${query.toString()}`);
}

export async function createEvent(data: EventCreateData): Promise<any> {
  return apiFetch<any>("/events/create/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateEvent(id: string, data: Partial<EventCreateData>): Promise<any> {
  return apiFetch<any>(`/events/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteEvent(id: string): Promise<void> {
  await apiFetch<void>(`/events/${id}/`, {
    method: tr("DELETE"),
  });
}

export async function getDrivers(companyId?: string): Promise<any[]> {
  const query = companyId ? `?company_id=${companyId}` : "";
  return apiFetch<any[]>(`/drivers/${query}`);
}

export async function uploadFile(file: File): Promise<{ url: string; name: string }> {
  const formData = new FormData();
  formData.append("file", file);

  const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
  const url = `${BASE_URL}/upload/`;

  // Không đi qua apiFetch (Content-Type phải để browser tự set boundary cho
  // multipart/form-data) nên phải tự đính kèm Bearer token ở đây.
  const accessToken = getAccessToken();
  const res = await fetch(url, {
    method: "POST",
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    body: formData,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || tr("Upload failed"));
  }

  return res.json();
}
