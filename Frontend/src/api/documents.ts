import { apiFetch } from "./client";

export type DocType = "contract" | "appointment" | "reward" | "discipline" | "other";

export interface EmployeeDocumentItem {
  id: string;
  employee_id: string;
  employee_name: string;
  doc_type: DocType;
  doc_type_label: string;
  title: string;
  file_url: string | null;
  file_name: string | null;
  note: string;
  created_at: string;
}

export function getEmployeeDocuments(companyId: string, employeeId: string): Promise<EmployeeDocumentItem[]> {
  return apiFetch<EmployeeDocumentItem[]>(`/documents/?company_id=${companyId}&employee_id=${employeeId}`);
}

export function createEmployeeDocument(data: {
  company_id: string;
  employee_id: string;
  doc_type: DocType;
  title: string;
  file_url?: string | null;
  file_name?: string | null;
  note?: string;
}): Promise<EmployeeDocumentItem> {
  return apiFetch<EmployeeDocumentItem>(`/documents/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
