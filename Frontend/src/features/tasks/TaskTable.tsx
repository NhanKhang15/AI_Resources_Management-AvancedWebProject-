import { tr } from "@/i18n";
import { Chip } from "../../components/ui/Chip";
import type { TaskItem, TaskSortDir, TaskSortKey } from "./types";

export interface TaskTableProps {
  tasks: TaskItem[];
  sortKey: TaskSortKey;
  sortDir: TaskSortDir;
  onSort: (key: TaskSortKey) => void;
  onSelectTask?: (task: TaskItem) => void;
  onFlag?: (task: TaskItem) => void;
  onProblem?: (task: TaskItem) => void;
  onAutomate?: (task: TaskItem) => void;
  /** Số ngày trước hạn để tính mốc "Sắp đến hạn" (mặc định 2, cấu hình ở Thiết lập). */
  dueSoonDays?: number;
}

function SortableTh({
  label,
  sortKey,
  activeKey,
  activeDir,
  onSort,
  className,
}: {
  label: string;
  sortKey: TaskSortKey;
  activeKey: TaskSortKey;
  activeDir: TaskSortDir;
  onSort: (key: TaskSortKey) => void;
  className?: string;
}) {
  const active = sortKey === activeKey;
  return (
    <th className={className}>
      <button type="button" className={`th-sort-btn${active ? " active" : ""}`} onClick={() => onSort(sortKey)}>
        {label}
        <span className="th-sort-arrow">{active ? (activeDir === "asc" ? "▲" : "▼") : ""}</span>
      </button>
    </th>
  );
}

function AlertTag({ task, dueSoonDays = 2 }: { task: TaskItem; dueSoonDays?: number }) {
  if (task.isProblem) return <span className="alert-tag alert-danger" style={{ background: "var(--tint-red)", color: "#EF4444" }}>{tr("Has an issue")}</span>;
  if (task.completed) return <span className="alert-tag alert-ok">{tr("✓ Done")}</span>;
  if (task.overdueDays) return <span className="alert-tag alert-danger">{tr("Overdue")}</span>;
  if (task.daysUntilDue !== null && task.daysUntilDue <= dueSoonDays) {
    return (
      <span className="alert-tag" style={{ background: "var(--tint-amber)", color: "var(--on-tint-amber)" }}>
        {tr("Due soon")}{task.daysUntilDue === 0 ? tr(" (today)") : tr(" ({{p0}} days left)", { p0: task.daysUntilDue })}
      </span>
    );
  }
  if (task.isFlagged) return <span className="alert-tag alert-warning" style={{ background: "var(--tint-amber)", color: "var(--on-tint-amber)" }}>{tr("Flagged")}</span>;
  return <span className="alert-tag alert-muted">—</span>;
}

function DueCell({ task }: { task: TaskItem }) {
  if (task.overdueDays) return <Chip label={tr("{{p0}} days late", { p0: task.overdueDays })} variant="late" />;
  if (task.dueDateLabel) return <span className="muted">{task.dueDateLabel}</span>;
  return <span className="muted">—</span>;
}

export function TaskTable({ tasks, sortKey, sortDir, onSort, onSelectTask, onFlag, onProblem, onAutomate, dueSoonDays }: TaskTableProps) {
  if (tasks.length === 0) {
    return (
      <div className="table-wrap">
        <div style={{ textAlign: "center", padding: "32px 0", color: "var(--muted)" }}>
          {tr("Nothing here. You're all caught up.")}
        </div>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="task-table">
        <thead>
          <tr>
            <SortableTh label={tr("Task")} sortKey="name" activeKey={sortKey} activeDir={sortDir} onSort={onSort} className="col-title" />
            <SortableTh label={tr("Project")} sortKey="project" activeKey={sortKey} activeDir={sortDir} onSort={onSort} className="col-proj" />
            <SortableTh label={tr("Department")} sortKey="department" activeKey={sortKey} activeDir={sortDir} onSort={onSort} className="col-dept" />
            <SortableTh label={tr("Alert")} sortKey="alert" activeKey={sortKey} activeDir={sortDir} onSort={onSort} className="col-alert" />
            <SortableTh label={tr("% done")} sortKey="progress" activeKey={sortKey} activeDir={sortDir} onSort={onSort} className="col-prog" />
            <SortableTh label={tr("Owner")} sortKey="pic" activeKey={sortKey} activeDir={sortDir} onSort={onSort} className="col-assignee" />
            <SortableTh label={tr("Due")} sortKey="due_date" activeKey={sortKey} activeDir={sortDir} onSort={onSort} className="col-due" />
            <th className="col-actions">{tr("Actions")}</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id} className="task-row" title={tr("Open task details")} onClick={() => onSelectTask?.(task)}>
              <td className="t-title">{task.title}</td>
              <td className="t-proj">
                {task.projectName ? (
                  <span className="t-proj-inner">
                    <span className="pdot" style={{ background: task.projectColor }} />
                    <span>{task.projectName}</span>
                  </span>
                ) : (
                  <span className="muted">—</span>
                )}
              </td>
              <td className="t-dept">
                {task.department ? <span className="dept-tag">{task.department}</span> : <span className="muted">—</span>}
              </td>
              <td className="t-alert">
                <AlertTag task={task} dueSoonDays={dueSoonDays} />
              </td>
              <td className="t-prog">
                {task.checklistCount > 0 ? (
                  <div className="tprog">
                    <div className="tprog-bar">
                      <i
                        style={{
                          width: `${task.checklistPercent ?? 0}%`,
                          background: task.checklistPercent === 100 ? "#10B981" : "#F59E0B",
                        }}
                      />
                    </div>
                    <span className="tprog-num">{task.checklistPercent ?? 0}%</span>
                  </div>
                ) : (
                  <span className="muted">—</span>
                )}
              </td>
              <td className="t-assignee-col">
                {task.assigneeName ? (
                  <div className="t-assignee">
                    <span className="mini-ava" style={{ background: `${task.projectColor}22`, color: task.projectColor }}>
                      {task.assigneeName.slice(0, 1).toUpperCase()}
                    </span>
                    <span>{task.assigneeName}</span>
                  </div>
                ) : (
                  <span className="muted">{tr("Unassigned")}</span>
                )}
              </td>
              <td className="t-due">
                <DueCell task={task} />
              </td>
              <td className="t-actions" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={`t-flagbtn${task.isFlagged ? " active-flag" : ""}`}
                  title={task.isFlagged ? tr("Remove flag") : tr("Flag for follow-up")}
                  onClick={() => onFlag?.(task)}
                >
                  🚩
                </button>
                <button
                  type="button"
                  className={`t-flagbtn prob${task.isProblem ? " active-prob" : ""}`}
                  title={task.isProblem ? tr("Clear issue") : tr("Mark as having an issue")}
                  onClick={() => onProblem?.(task)}
                >
                  ⚠️
                </button>
                <button
                  type="button"
                  className={`t-autobtn${task.canAutomate ? " active-auto" : ""}`}
                  title={tr("Simple or recurring task: click to let the AI automate it")}
                  onClick={() => onAutomate?.(task)}
                >
                  {task.canAutomate ? tr("Automated") : tr("Automate")}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

