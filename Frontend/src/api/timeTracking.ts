import { tr } from "@/i18n";
import { apiFetch } from "./client";

export interface TimeLogItem {
  id: string;
  task_id: string;
  task_name: string;
  minutes: number;
  log_date: string;
  note: string;
  created_at: string;
}

export function getTimeLogs(filters?: { date_from?: string; date_to?: string }): Promise<TimeLogItem[]> {
  const query = new URLSearchParams();
  if (filters?.date_from) query.append("date_from", filters.date_from);
  if (filters?.date_to) query.append("date_to", filters.date_to);
  const qs = query.toString();
  return apiFetch<TimeLogItem[]>(`/time-logs/${qs ? `?${qs}` : ""}`);
}

export function createTimeLog(data: { task_id: string; minutes: number; log_date: string; note?: string }): Promise<TimeLogItem> {
  return apiFetch<TimeLogItem>(`/time-logs/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function deleteTimeLog(id: string): Promise<null> {
  return apiFetch<null>(`/time-logs/${id}/`, { method: tr("DELETE") });
}
