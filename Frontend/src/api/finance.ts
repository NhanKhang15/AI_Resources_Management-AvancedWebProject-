import { apiFetch } from "./client";

export interface FinanceEntryItem {
  id: string;
  entry_date: string;
  type: "income" | "expense";
  description: string;
  amount: number;
  created_at: string;
}

export interface FinanceSummary {
  period: string;
  revenue: number;
  payroll_cost: number;
  proposal_cost: number;
  other_expense: number;
  total_expense: number;
  profit: number;
  entries: FinanceEntryItem[];
}

export function getFinanceSummary(companyId: string, period: string): Promise<FinanceSummary> {
  return apiFetch<FinanceSummary>(`/finance/summary/?company_id=${companyId}&period=${period}`);
}

export function createFinanceEntry(data: {
  company_id: string;
  entry_date: string;
  type: "income" | "expense";
  description: string;
  amount: number;
}): Promise<FinanceEntryItem> {
  return apiFetch<FinanceEntryItem>(`/finance/entries/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function analyzeFinance(data: {
  company_id: string;
  period: string;
  pasted_data?: string;
  question?: string;
}): Promise<{ analysis: string; imported_count: number; summary: FinanceSummary }> {
  return apiFetch(`/finance/ai-analyze/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
