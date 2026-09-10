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
  task_overdue: number;
  proposals_pending: number;
  department_distribution: DepartmentDistributionItem[];
}

export function getStatisticsOverview(companyId: string): Promise<StatisticsOverview> {
  return apiFetch<StatisticsOverview>(`/statistics/overview/?company_id=${companyId}`);
}
