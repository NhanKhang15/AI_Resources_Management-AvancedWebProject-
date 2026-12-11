import { tr } from "@/i18n";
export type TaskTopTab = "tasks" | "approvals";

export interface TaskHeaderProps {
  activeTab: TaskTopTab;
  onChangeTab: (tab: TaskTopTab) => void;
  pendingApprovalsCount?: number;
  onOpenCreateTask?: () => void;
}

export function TaskHeader({
  activeTab,
  onChangeTab,
  pendingApprovalsCount = 0,
  onOpenCreateTask,
}: TaskHeaderProps) {
  return (
    <div
      className="page-head"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "12px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
        <h1 style={{ margin: 0 }}>{tr("Tasks")}</h1>
        <div className="tabs">
          <button
            type="button"
            className={`tab${activeTab === "tasks" ? " on" : ""}`}
            onClick={() => onChangeTab("tasks")}
          >
            {tr("Tasks")}
          </button>
          <button
            type="button"
            className={`tab${activeTab === "approvals" ? " on" : ""}`}
            onClick={() => onChangeTab("approvals")}
          >
            {tr("Approvals")}
            {pendingApprovalsCount > 0 && <span className="tab-badge">{pendingApprovalsCount}</span>}
          </button>
        </div>
      </div>

      {onOpenCreateTask && (
        <button
          type="button"
          onClick={onOpenCreateTask}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "9px 18px",
            borderRadius: "10px",
            background: "var(--brand)",
            color: "var(--on-brand)",
            fontWeight: "600",
            fontSize: "13.5px",
            border: "none",
            boxShadow: "0 4px 12px rgba(94, 140, 14, 0.25)",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          <span>＋</span>
          <span>{tr("New task")}</span>
        </button>
      )}
    </div>
  );
}
