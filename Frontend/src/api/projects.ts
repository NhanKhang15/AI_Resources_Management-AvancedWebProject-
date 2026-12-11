import { tr } from "@/i18n";
import { apiFetch } from "./client";
import type { TreeNode } from "./companies";

export async function createProject(data: {
  company_id?: string;
  department_id?: string;
  parent_id?: string;
  name: string;
  status?: string;
  order_index?: number;
}): Promise<TreeNode> {
  return apiFetch<TreeNode>("/projects/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateProject(id: string, data: { name?: string; status?: string; order_index?: number }): Promise<TreeNode> {
  return apiFetch<TreeNode>(`/projects/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteProject(id: string): Promise<void> {
  return apiFetch<void>(`/projects/${id}/`, {
    method: tr("DELETE"),
  });
}

export interface ProjectOptionItem {
  id: string;
  name: string;
  status?: string | null;
  company_id: string;
  department_id?: string | null;
  parent_id?: string | null;
  progress_percent: number;
}

export async function getProjectOptions(companyId?: string, departmentId?: string): Promise<ProjectOptionItem[]> {
  const query = new URLSearchParams();
  if (companyId) query.append("company_id", companyId);
  if (departmentId) query.append("department_id", departmentId);
  const qStr = query.toString();
  return apiFetch<ProjectOptionItem[]>(qStr ? `/projects/options/?${qStr}` : "/projects/options/");
}

export interface WorkspaceCommentItem {
  id: string;
  author_name: string;
  content: string;
  is_internal: boolean;
  created_at: string;
}

function workspaceCommentTarget(nodeKey: string): { project_id?: string; task_id?: string } {
  return nodeKey.startsWith("task-") ? { task_id: nodeKey.slice(5) } : { project_id: nodeKey.slice(8) };
}

export async function getWorkspaceComments(nodeKey: string, isInternal: boolean): Promise<WorkspaceCommentItem[]> {
  const target = workspaceCommentTarget(nodeKey);
  const query = new URLSearchParams({ is_internal: String(isInternal) });
  if (target.project_id) query.append("project_id", target.project_id);
  if (target.task_id) query.append("task_id", target.task_id);
  return apiFetch<WorkspaceCommentItem[]>(`/workspace-comments/?${query.toString()}`);
}

export async function addWorkspaceComment(nodeKey: string, content: string, isInternal: boolean): Promise<WorkspaceCommentItem> {
  return apiFetch<WorkspaceCommentItem>("/workspace-comments/", {
    method: "POST",
    body: JSON.stringify({ ...workspaceCommentTarget(nodeKey), content, is_internal: isInternal }),
  });
}

