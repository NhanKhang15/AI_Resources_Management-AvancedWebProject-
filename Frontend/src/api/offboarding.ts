import { apiFetch } from "./client";

export type OffboardingKind = "resignation" | "termination";

export interface OffboardingRecordItem {
  id: string;
  decision_no: string;
  employee_name: string;
  recipient_name: string | null;
  kind: OffboardingKind;
  kind_label: string;
  reason: string;
  handover_note: string;
  effective_date: string;
  tasks_transferred: number;
  clients_transferred: number;
  created_at: string;
}

export function getOffboardingRecords(companyId: string): Promise<OffboardingRecordItem[]> {
  return apiFetch<OffboardingRecordItem[]>(`/offboarding/records/?company_id=${companyId}`);
}

export function processOffboarding(data: {
  company_id: string;
  employee_id: string;
  recipient_id: string;
  kind: OffboardingKind;
  effective_date: string;
  reason?: string;
  handover_note?: string;
}): Promise<OffboardingRecordItem> {
  return apiFetch<OffboardingRecordItem>(`/offboarding/process/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
