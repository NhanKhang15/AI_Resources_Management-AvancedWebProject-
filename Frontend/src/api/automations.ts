import { tr } from "@/i18n";
import { apiFetch } from "./client";

export interface WorkflowItem {
  id: string;
  name: string;
  trigger_label: string;
  action_label: string;
  is_enabled: boolean;
  run_count: number;
  last_run_at: string | null;
  last_run_result: string;
  created_at: string;
}

export function getWorkflows(companyId: string): Promise<WorkflowItem[]> {
  return apiFetch<WorkflowItem[]>(`/automations/workflows/?company_id=${companyId}`);
}

export function createWorkflow(companyId: string, name: string): Promise<WorkflowItem> {
  return apiFetch<WorkflowItem>(`/automations/workflows/`, {
    method: "POST",
    body: JSON.stringify({ company_id: companyId, name }),
  });
}

export function deleteWorkflow(id: string): Promise<null> {
  return apiFetch<null>(`/automations/workflows/${id}/`, { method: tr("DELETE") });
}

export function runWorkflow(id: string): Promise<WorkflowItem> {
  return apiFetch<WorkflowItem>(`/automations/workflows/${id}/run/`, { method: "POST" });
}

export function suggestWorkflowName(companyId: string, description: string): Promise<{ name: string }> {
  return apiFetch(`/automations/suggest-name/`, {
    method: "POST",
    body: JSON.stringify({ company_id: companyId, description }),
  });
}
