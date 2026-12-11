import { tr } from "@/i18n";
import { apiFetch } from "./client";

export type NodeType = "company" | "department" | "project" | "task";

export interface TaskAssigneeRef {
  id: string;
  full_name: string;
  avatar_url: string | null;
  role: string;
}

export interface PicRef {
  id: string;
  full_name: string;
  avatar_url: string | null;
}

export interface TaskChecklistItemDto {
  id: string;
  task: string;
  text: string;
  is_checked: boolean;
  order_index: number;
  created_at: string;
}

export interface TreeNode {
  id: string;
  type: NodeType;
  name: string;
  status?: string;
  childCount?: string;
  completed?: boolean;
  completed_at?: string | null;
  due_date?: string | null;
  assignees?: TaskAssigneeRef[];
  department?: string | null;
  department_id?: string | null;
  pic?: PicRef | null;
  is_milestone?: boolean;
  is_flagged?: boolean;
  is_problem?: boolean;
  can_automate?: boolean;
  effort_points?: number | null;
  notes?: string;
  parent?: string | null;
  progress_percent?: number | null;
  checklist?: TaskChecklistItemDto[];
  drive_folder_id?: string | null;
  drive_folder_url?: string | null;
  drive_file_id?: string | null;
  drive_file_url?: string | null;
  created_at?: string;
  due_soon_days?: number;
  children?: TreeNode[];
}

export interface CompanyOptionItem {
  id: string;
  name: string;
  parent_id?: string | null;
  order_index?: number;
}

/**
 * Lấy danh sách công ty phẳng siêu nhẹ cho dropdowns (Calendar, Projects Selector, v.v.).
 */
export async function getCompanyOptions(): Promise<CompanyOptionItem[]> {
  return apiFetch<CompanyOptionItem[]>("/companies/options/");
}

/**
 * companyId bỏ trống -> trả toàn bộ cây đa công ty trong hệ thống (dùng cho
 * màn quản lý ở trang Dự án → Phân công). Truyền companyId -> chỉ trả cây của
 * đúng công ty đó (dùng cho Dashboard, Công việc — tránh lẫn dữ liệu công ty khác).
 */
export async function getCompaniesTree(companyId?: string): Promise<TreeNode[]> {
  return apiFetch<TreeNode[]>(companyId ? `/companies/?company_id=${companyId}` : "/companies/");
}

export async function createCompanyWithFolder(data: { name: string; parent_id?: string | null }): Promise<TreeNode> {
  return apiFetch<TreeNode>("/companies/create-with-folder/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateCompany(id: string, data: { name?: string; order_index?: number }): Promise<TreeNode> {
  return apiFetch<TreeNode>(`/companies/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteCompany(id: string): Promise<void> {
  return apiFetch<void>(`/companies/${id}/`, {
    method: tr("DELETE"),
  });
}

export async function createDepartment(data: {
  company_id: string;
  name: string;
  order_index?: number;
}): Promise<TreeNode> {
  return apiFetch<TreeNode>("/departments/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateDepartment(id: string, data: { name?: string; order_index?: number }): Promise<TreeNode> {
  return apiFetch<TreeNode>(`/departments/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteDepartment(id: string): Promise<void> {
  return apiFetch<void>(`/departments/${id}/`, {
    method: tr("DELETE"),
  });
}

export async function syncGoogleDrive(companyId?: string): Promise<{
  success: boolean;
  message: string;
  synced_companies: number;
  synced_departments: number;
  synced_projects: number;
  synced_tasks: number;
  errors: string[];
}> {
  return apiFetch("/companies/sync-drive/", {
    method: "POST",
    body: JSON.stringify({ company_id: companyId || null }),
  });
}

export interface DepartmentOption {
  id: string;
  name: string;
  company_id: string;
  order_index: number;
  employee_count: number;
}

export async function getDepartments(companyId?: string): Promise<DepartmentOption[]> {
  const query = new URLSearchParams({ ordering: "name_asc" });
  if (companyId) query.append("company_id", companyId);
  return apiFetch<DepartmentOption[]>(`/departments/?${query.toString()}`);
}

export async function getCompanyAlertSettings(companyId: string): Promise<{ id: string; due_soon_days: number }> {
  return apiFetch(`/companies/${companyId}/alert-settings/`);
}

export async function updateCompanyAlertSettings(
  companyId: string,
  dueSoonDays: number
): Promise<{ id: string; due_soon_days: number }> {
  return apiFetch(`/companies/${companyId}/alert-settings/`, {
    method: "PATCH",
    body: JSON.stringify({ due_soon_days: dueSoonDays }),
  });
}
