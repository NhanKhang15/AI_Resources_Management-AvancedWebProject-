import { apiFetch } from "./client";

export interface PerformanceWeights {
  result: number;
  ontime: number;
  quality: number;
  proactive: number;
  value: number;
}

export interface TeamMemberPerformance {
  employee_id: string;
  full_name: string;
  position_title: string | null;
  department: string | null;
  completed_count: number;
  on_time_count: number;
  effort_points: number;
  result_score: number;
  ontime_score: number;
  quality_score: number | null;
  proactive_score: number | null;
  value_score: number | null;
  total_score: number;
  status: "Tốt" | "Khá" | "Cần cải thiện" | "Thấp";
  is_reviewed: boolean;
  cost_net_pay: number | null;
}

export interface TeamPerformanceResponse {
  period: string;
  weights: PerformanceWeights;
  members: TeamMemberPerformance[];
}

export function getTeamPerformance(companyId: string, period: string): Promise<TeamPerformanceResponse> {
  return apiFetch<TeamPerformanceResponse>(`/performance/team/?company_id=${companyId}&period=${period}`);
}

export function submitPerformanceReview(data: {
  company_id: string;
  employee_id: string;
  period: string;
  quality_score: number | null;
  proactive_score: number | null;
  value_score: number | null;
}): Promise<{ employee_id: string; period: string; quality_score: number | null; proactive_score: number | null; value_score: number | null }> {
  return apiFetch(`/performance/reviews/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
