import { tr } from "@/i18n";
import { apiFetch, BASE_URL } from "./client";
import { getAccessToken } from "../auth/tokenStorage";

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

/** Tải báo cáo công việc dạng .docx thật — apiFetch luôn parse JSON nên không
 * dùng được ở đây, phải fetch thô (kèm Bearer token) rồi lấy blob để tải file. */
export async function downloadWorkReportDocx(companyId: string, period: ReportPeriod): Promise<void> {
  const token = getAccessToken();
  const res = await fetch(`${BASE_URL}/reports/export/?company_id=${companyId}&period=${period}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(tr("Couldn't download the Word file"));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `bao-cao-cong-viec-${period}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
