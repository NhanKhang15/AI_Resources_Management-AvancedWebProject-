import { tr } from "@/i18n";
import { apiFetch } from "./client";

export type ObjectiveStatus = "active" | "completed" | "archived";

export interface KeyResultItem {
  id: string;
  title: string;
  unit: string;
  start_value: number;
  current_value: number;
  target_value: number;
  progress_percent: number;
}

export interface ObjectiveItem {
  id: string;
  title: string;
  description: string;
  period: string;
  department: string | null;
  department_id: string | null;
  owner_name: string | null;
  owner_id: string | null;
  status: ObjectiveStatus;
  progress_percent: number;
  key_results: KeyResultItem[];
  created_at: string;
}

export function getObjectives(companyId: string, filters?: { period?: string; department_id?: string }): Promise<ObjectiveItem[]> {
  const query = new URLSearchParams({ company_id: companyId });
  if (filters?.period) query.append("period", filters.period);
  if (filters?.department_id) query.append("department_id", filters.department_id);
  return apiFetch<ObjectiveItem[]>(`/okr/objectives/?${query.toString()}`);
}

export function createObjective(
  companyId: string,
  data: { title: string; description?: string; period: string; department_id?: string | null; owner_id?: string | null }
): Promise<ObjectiveItem> {
  return apiFetch<ObjectiveItem>(`/okr/objectives/`, {
    method: "POST",
    body: JSON.stringify({ company_id: companyId, ...data }),
  });
}

export function updateObjective(
  id: string,
  patch: Partial<{ title: string; description: string; period: string; department_id: string | null; owner_id: string | null; status: ObjectiveStatus }>
): Promise<ObjectiveItem> {
  return apiFetch<ObjectiveItem>(`/okr/objectives/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function deleteObjective(id: string): Promise<null> {
  return apiFetch<null>(`/okr/objectives/${id}/`, { method: tr("DELETE") });
}

export function addKeyResult(
  objectiveId: string,
  data: { title: string; unit?: string; start_value?: number; current_value?: number; target_value?: number }
): Promise<ObjectiveItem> {
  return apiFetch<ObjectiveItem>(`/okr/objectives/${objectiveId}/key-results/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateKeyResult(
  id: string,
  patch: Partial<{ title: string; unit: string; start_value: number; current_value: number; target_value: number }>
): Promise<ObjectiveItem> {
  return apiFetch<ObjectiveItem>(`/okr/key-results/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function deleteKeyResult(id: string): Promise<ObjectiveItem> {
  return apiFetch<ObjectiveItem>(`/okr/key-results/${id}/`, { method: tr("DELETE") });
}
