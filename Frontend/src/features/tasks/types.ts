import type { TaskAssigneeRef, TreeNode } from "../../api/companies";
import type { FlatTask } from "../../api/tasks";
import { colorFromName } from "../../utils/color";

export interface TaskItem {
  id: string;
  title: string;
  projectId: string | null;
  projectName: string | null;
  projectColor: string;
  completed: boolean;
  completedAtIso: string | null;
  dueDateIso: string | null;
  dueDateLabel: string | null;
  overdueDays: number | null;
  daysUntilDue: number | null;
  checklistPercent: number | null;
  checklistCount: number;
  assigneeName: string | null;
  department: string | null;
  isFlagged: boolean;
  isProblem: boolean;
  canAutomate: boolean;
}

export interface ProjectOption {
  id: string;
  name: string;
  status?: string;
}

export type TaskSortKey = "name" | "project" | "department" | "alert" | "progress" | "pic" | "due_date";
export type TaskSortDir = "asc" | "desc";

function daysOverdue(dueDateIso: string | null): number | null {
  if (!dueDateIso) return null;
  const due = new Date(dueDateIso);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - due.getTime()) / 86400000);
  return diffDays > 0 ? diffDays : null;
}

/** Số ngày còn lại tới hạn (>=0), null nếu không có hạn hoặc đã trễ. */
function daysUntilDue(dueDateIso: string | null): number | null {
  if (!dueDateIso) return null;
  const due = new Date(dueDateIso);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);
  return diffDays >= 0 ? diffDays : null;
}

function primaryAssigneeName(assignees: TaskAssigneeRef[] | undefined): string | null {
  if (!assignees || assignees.length === 0) return null;
  const primary = assignees.find((a) => a.role === "assignee") ?? assignees[0];
  return assignees.length > 1 ? `${primary.full_name} +${assignees.length - 1}` : primary.full_name;
}

/** Duyệt cây company → project → task (từ getCompaniesTree) và làm phẳng thành danh sách task, kèm dự án cha. */
export function flattenTasks(nodes: TreeNode[], project: ProjectOption | null = null): TaskItem[] {
  const result: TaskItem[] = [];
  for (const node of nodes) {
    if (node.type === "task") {
      result.push({
        id: node.id,
        title: node.name,
        projectId: project?.id ?? null,
        projectName: project?.name ?? null,
        projectColor: project ? colorFromName(project.name) : "#676A62",
        completed: !!node.completed,
        completedAtIso: node.completed_at ?? null,
        dueDateIso: node.due_date ?? null,
        dueDateLabel: node.due_date ? new Date(node.due_date).toLocaleDateString("en-GB") : null,
        overdueDays: node.completed ? null : daysOverdue(node.due_date ?? null),
        daysUntilDue: daysUntilDue(node.due_date ?? null),
        checklistPercent: node.progress_percent ?? null,
        checklistCount: node.checklist?.length ?? 0,
        assigneeName: primaryAssigneeName(node.assignees),
        department: node.department ?? null,
        isFlagged: !!node.is_flagged,
        isProblem: !!node.is_problem,
        canAutomate: !!node.can_automate,
      });
    } else if (node.children) {
      const nextProject = node.type === "project" ? { id: node.id, name: node.name } : project;
      result.push(...flattenTasks(node.children, nextProject));
    }
  }
  return result;
}

/** Chuyển kết quả /api/tasks/mine/ hoặc /api/tasks/department/ (đã phẳng sẵn) sang TaskItem dùng chung với bảng. */
export function fromFlatTask(t: FlatTask): TaskItem {
  return {
    id: t.id,
    title: t.name,
    projectId: t.project?.id ?? null,
    projectName: t.project?.name ?? null,
    projectColor: t.project ? colorFromName(t.project.name) : "#676A62",
    completed: t.completed,
    completedAtIso: t.completed_at,
    dueDateIso: t.due_date,
    dueDateLabel: t.due_date ? new Date(t.due_date).toLocaleDateString("en-GB") : null,
    overdueDays: t.completed ? null : daysOverdue(t.due_date),
    daysUntilDue: daysUntilDue(t.due_date),
    checklistPercent: t.checklist_percent,
    checklistCount: t.checklist_count,
    assigneeName: primaryAssigneeName(t.assignees),
    department: t.department,
    isFlagged: !!t.is_flagged,
    isProblem: !!t.is_problem,
    canAutomate: !!t.can_automate,
  };
}

/** Gom tất cả node dự án trong cây company → project để đổ vào dropdown chọn dự án. */
export function flattenProjects(nodes: TreeNode[]): ProjectOption[] {
  const result: ProjectOption[] = [];
  for (const node of nodes) {
    if (node.type === "project") {
      result.push({ id: node.id, name: node.name, status: node.status });
    } else if (node.children) {
      result.push(...flattenProjects(node.children));
    }
  }
  return result;
}
