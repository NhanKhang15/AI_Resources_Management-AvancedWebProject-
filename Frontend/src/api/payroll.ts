import { tr } from "@/i18n";
import { apiFetch } from "./client";

export type PayslipStatus = "pending" | "approved" | "rejected";
export type PayslipScope = "mine" | "pending" | "all";

export interface PayslipItem {
  id: string;
  employee_id: string;
  employee_name: string;
  department: string | null;
  period: string;
  base_salary: number;
  allowance: number;
  bonus: number;
  insurance_deduction: number;
  tax_deduction: number;
  other_deduction: number;
  work_days: number;
  gross: number;
  net_pay: number;
  status: PayslipStatus;
  decided_by_name: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface PayrollSummary {
  period: string;
  total_net_pay: number;
  payslip_count: number;
  previous_period: string;
  previous_total_net_pay: number;
  growth_percent: number | null;
}

export function getPayslips(companyId: string, opts?: { scope?: PayslipScope; period?: string }): Promise<PayslipItem[]> {
  const query = new URLSearchParams({ company_id: companyId });
  if (opts?.scope) query.append("scope", opts.scope);
  if (opts?.period) query.append("period", opts.period);
  return apiFetch<PayslipItem[]>(`/payroll/payslips/?${query.toString()}`);
}

export function createPayslip(
  companyId: string,
  data: {
    employee_id: string;
    period: string;
    base_salary?: number;
    allowance?: number;
    bonus?: number;
    insurance_deduction?: number;
    tax_deduction?: number;
    other_deduction?: number;
    work_days?: number;
  }
): Promise<PayslipItem> {
  return apiFetch<PayslipItem>(`/payroll/payslips/`, {
    method: "POST",
    body: JSON.stringify({ company_id: companyId, ...data }),
  });
}

export function decidePayslip(id: string, decision: "approved" | "rejected"): Promise<PayslipItem> {
  return apiFetch<PayslipItem>(`/payroll/payslips/${id}/decide/`, {
    method: "PATCH",
    body: JSON.stringify({ status: decision }),
  });
}

export function getPayrollSummary(companyId: string, period: string): Promise<PayrollSummary> {
  return apiFetch<PayrollSummary>(`/payroll/summary/?company_id=${companyId}&period=${period}`);
}

export function formatVnd(amount: number): string {
  if (amount === 0) return "0";
  const trim = (n: number) => Number(n.toFixed(1)).toString().replace(".", ",");
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) return tr("{{p0}}{{p1}}B VND", { p0: sign, p1: trim(abs / 1_000_000_000) });
  if (abs >= 1_000_000) return tr("{{p0}}{{p1}}M VND", { p0: sign, p1: trim(abs / 1_000_000) });
  if (abs >= 1_000) return tr("{{p0}}{{p1}}K VND", { p0: sign, p1: trim(abs / 1_000) });
  return `${sign}${abs.toLocaleString("en-US")} VND`;
}
