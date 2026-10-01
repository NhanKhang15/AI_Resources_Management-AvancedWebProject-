import { apiFetch } from "./client";

export interface DepartmentDistributionItem {
  name: string;
  count: number;
}

export interface StatisticsOverview {
  employee_count: number;
  department_count: number;
  project_count: number;
  task_total: number;
  task_completed: number;
  task_completed_this_month: number;
  task_overdue: number;
  proposals_pending: number;
  client_total: number;
  client_new_this_month: number;
  client_leads: number;
  client_closed: number;
  department_distribution: DepartmentDistributionItem[];
}

export function getStatisticsOverview(companyId: string): Promise<StatisticsOverview> {
  return apiFetch<StatisticsOverview>(`/statistics/overview/?company_id=${companyId}`);
}
