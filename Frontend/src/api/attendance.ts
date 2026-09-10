import { apiFetch } from "./client";

export interface AttendanceRecordItem {
  id: string;
  work_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  status: "on_time" | "late" | null;
  status_label: string;
}

export function getTodayAttendance(): Promise<AttendanceRecordItem | null> {
  return apiFetch<AttendanceRecordItem | null>(`/attendance/today/`);
}

export function checkIn(companyId: string): Promise<AttendanceRecordItem> {
  return apiFetch<AttendanceRecordItem>(`/attendance/check-in/`, {
    method: "POST",
    body: JSON.stringify({ company_id: companyId }),
  });
}

export function checkOut(): Promise<AttendanceRecordItem> {
  return apiFetch<AttendanceRecordItem>(`/attendance/check-out/`, { method: "POST" });
}

export function getAttendanceHistory(month?: string): Promise<AttendanceRecordItem[]> {
  return apiFetch<AttendanceRecordItem[]>(`/attendance/history/${month ? `?month=${month}` : ""}`);
}
