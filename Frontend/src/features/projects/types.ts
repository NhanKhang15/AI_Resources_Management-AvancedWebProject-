import { tr } from "@/i18n";
import type { TreeNode, TaskChecklistItemDto } from "../../api/companies";
import { colorFromName } from "../../utils/color";

export type TaskStatus = "Ý tưởng" | "Cần làm" | "Đang làm" | "Hoàn thành";

export const TASK_STATUSES: TaskStatus[] = ["Ý tưởng", "Cần làm", "Đang làm", "Hoàn thành"];

export const STATUS_COLOR: Record<TaskStatus, string> = {
  "Ý tưởng": "#9A9D94",
  "Cần làm": "#C9C9C0",
  "Đang làm": "#5E8C0E",
  "Hoàn thành": "#10B981",
};

export const EFFORT_LABEL: Record<number, string> = { 1: tr("Small"), 3: tr("Medium"), 5: tr("Large"), 8: tr("Very large") };

export interface ProjectTaskNode {
  id: string;
  projectId: string;
  parentId: string | null;
  title: string;
  status: TaskStatus;
  completed: boolean;
  createdAt: string;
  dueDate: string | null;
  picName: string | null;
  picId: string | null;
  assigneeNames: string[];
  isMilestone: boolean;
  effortPoints: number | null;
  notes: string;
  progressPercent: number | null;
  checklist: TaskChecklistItemDto[];
  hasChildren: boolean;
  children: ProjectTaskNode[];
}

export interface ProjectNode {
  id: string;
  companyId: string;
  name: string;
  status: string | null;
  progressPercent: number;
  driveFolderUrl: string | null;
  tasks: ProjectTaskNode[];
}

function toTaskStatus(raw: string | undefined): TaskStatus {
  return (TASK_STATUSES as string[]).includes(raw ?? "") ? (raw as TaskStatus) : "Cần làm";
}

export function toTaskNode(node: TreeNode, projectId: string): ProjectTaskNode {
  const children = (node.children ?? []).filter((c) => c.type === "task").map((c) => toTaskNode(c, projectId));
  return {
    id: node.id,
    projectId,
    parentId: node.parent ?? null,
    title: node.name,
    status: toTaskStatus(node.status),
    completed: !!node.completed,
    createdAt: node.created_at ?? new Date().toISOString(),
    dueDate: node.due_date ?? null,
    picName: node.pic?.full_name ?? null,
    picId: node.pic?.id ?? null,
    assigneeNames: (node.assignees ?? []).map((a) => a.full_name),
    isMilestone: !!node.is_milestone,
    effortPoints: node.effort_points ?? null,
    notes: node.notes ?? "",
    progressPercent: node.progress_percent ?? null,
    checklist: node.checklist ?? [],
    hasChildren: children.length > 0,
    children,
  };
}

/** Duyệt cây company → department → project để lấy toàn bộ folder/dự án (kèm cây task lồng nhau). */
export function toProjectNodes(nodes: TreeNode[], companyId: string): ProjectNode[] {
  const result: ProjectNode[] = [];
  for (const node of nodes) {
    if (node.type === "project") {
      result.push({
        id: node.id,
        companyId,
        name: node.name,
        status: node.status ?? null,
        progressPercent: node.progress_percent ?? 0,
        driveFolderUrl: node.drive_folder_url ?? null,
        tasks: (node.children ?? []).filter((c) => c.type === "task").map((c) => toTaskNode(c, node.id)),
      });
      // Nếu folder này có sub-folder con, cũng trích xuất các sub-folder con
      const subProjects = (node.children ?? []).filter((c) => c.type === "project");
      if (subProjects.length > 0) {
        result.push(...toProjectNodes(subProjects, companyId));
      }
    } else if (node.children) {
      result.push(...toProjectNodes(node.children, node.type === "company" ? node.id : companyId));
    }
  }
  return result;
}

/** Làm phẳng cây task 1 dự án (giữ parentId) — dùng cho Kanban/Gantt/Mindmap/Danh sách. */
export function flattenProjectTasks(tasks: ProjectTaskNode[]): ProjectTaskNode[] {
  const result: ProjectTaskNode[] = [];
  for (const t of tasks) {
    result.push(t);
    if (t.children.length > 0) result.push(...flattenProjectTasks(t.children));
  }
  return result;
}

/** Tìm 1 task theo id trong cây (đệ quy) — dùng khi cần cập nhật local state sau khi PATCH. */
export function findTaskById(tasks: ProjectTaskNode[], id: string): ProjectTaskNode | null {
  for (const t of tasks) {
    if (t.id === id) return t;
    const found = findTaskById(t.children, id);
    if (found) return found;
  }
  return null;
}

function mapTaskDeep(tasks: ProjectTaskNode[], id: string, fn: (t: ProjectTaskNode) => ProjectTaskNode): ProjectTaskNode[] {
  return tasks.map((t) => {
    if (t.id === id) return fn(t);
    if (t.children.length > 0) return { ...t, children: mapTaskDeep(t.children, id, fn) };
    return t;
  });
}

/**
 * Đổi status/completed của 1 task ngay tại chỗ (không đợi server) — cho cảm
 * giác kéo-thả Kanban tức thời, không phụ thuộc độ trễ mạng (đặc biệt trên
 * server free tier hay bị chậm/cold start). Gọi trước khi PATCH; kết quả thật
 * từ server sẽ ghi đè lại qua replaceTaskInProjects khi request xong.
 */
export function patchTaskStatusLocally(projects: ProjectNode[], taskId: string, status: TaskStatus, completed: boolean): ProjectNode[] {
  return projects.map((p) => ({ ...p, tasks: mapTaskDeep(p.tasks, taskId, (t) => ({ ...t, status, completed })) }));
}

/** Thay 1 task bằng dữ liệu chuẩn trả về từ PATCH/GET — tránh phải fetch lại
 * toàn bộ cây company→department→project→task (rất nặng) chỉ để đồng bộ 1 task. */
export function replaceTaskInProjects(projects: ProjectNode[], updated: TreeNode): ProjectNode[] {
  return projects.map((p) => ({ ...p, tasks: mapTaskDeep(p.tasks, updated.id, () => toTaskNode(updated, p.id)) }));
}

export function projectColor(name: string): string {
  return colorFromName(name);
}
