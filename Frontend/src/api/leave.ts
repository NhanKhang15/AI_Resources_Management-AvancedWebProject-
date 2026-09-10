import { apiFetch } from "./client";

export type LeaveType = "annual" | "sick" | "unpaid" | "other";
export type LeaveStatus = "pending" | "approved" | "rejected";

export interface LeaveRequestItem {
  id: string;
  employee_id: string;
  employee_name: string;
  leave_type: LeaveType;
  leave_type_label: string;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  status_label: string;
  created_at: string;
}

export interface LeaveBalance {
  year: number;
  total: number;
  used: number;
  remaining: number;
}

export function getLeaveRequests(companyId: string, scope: "mine" | "department" = "mine"): Promise<LeaveRequestItem[]> {
  return apiFetch<LeaveRequestItem[]>(`/leave/requests/?company_id=${companyId}&scope=${scope}`);
}

export function createLeaveRequest(data: {
  company_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  reason?: string;
}): Promise<LeaveRequestItem> {
  return apiFetch<LeaveRequestItem>(`/leave/requests/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function decideLeaveRequest(id: string, decision: "approved" | "rejected"): Promise<LeaveRequestItem> {
  return apiFetch<LeaveRequestItem>(`/leave/requests/${id}/decide/`, {
    method: "PATCH",
    body: JSON.stringify({ status: decision }),
  });
}

export function getLeaveBalance(companyId: string): Promise<LeaveBalance> {
  return apiFetch<LeaveBalance>(`/leave/balance/?company_id=${companyId}`);
}
