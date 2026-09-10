import { apiFetch } from "./client";

export type ReportPeriod = "today" | "week" | "month";

export interface OverdueTaskItem {
  id: string;
  name: string;
  project_name: string | null;
  due_date: string | null;
}

export interface WorkReport {
  period: ReportPeriod;
  start_date: string;
  end_date: string;
  completed_in_period: number;
  total_in_period: number;
  in_progress: number;
  overdue_count: number;
  project_count: number;
  overdue_tasks: OverdueTaskItem[];
}

export function getWorkReport(companyId: string, period: ReportPeriod): Promise<WorkReport> {
  return apiFetch<WorkReport>(`/reports/work-summary/?company_id=${companyId}&period=${period}`);
}

export function sendWorkReport(companyId: string, period: ReportPeriod): Promise<{ detail: string }> {
  return apiFetch<{ detail: string }>(`/reports/send/`, {
    method: "POST",
    body: JSON.stringify({ company_id: companyId, period }),
  });
}
