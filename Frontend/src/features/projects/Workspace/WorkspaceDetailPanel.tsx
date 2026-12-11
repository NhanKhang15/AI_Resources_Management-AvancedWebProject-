import { tr } from "@/i18n";
import { label as statusLabel } from "../../../utils/labels";
import { useState } from "react";
import { ProgressBar } from "../../../components/ui/ProgressBar";
import { MemberChipList } from "../../../components/ui/MemberChipList";
import { CommentThread, type CommentMessage } from "../../../components/ui/CommentThread";
import { Button } from "../../../components/ui/Button";
import { ChecklistEditor } from "../../tasks/ChecklistEditor";
import { TASK_STATUSES, EFFORT_LABEL, type TaskStatus } from "../types";
import type { EmployeeListItem } from "../../../api/employees";
import type { TaskChecklistItemDto } from "../../../api/companies";

export interface WorkspaceRevenueProps {
  value: number | null;
  onSave: (value: number) => void;
}

export interface WorkspaceThreadProps {
  messages: CommentMessage[];
  onSend: (text: string) => void;
}

export interface WorkspaceTaskControls {
  status: TaskStatus;
  onChangeStatus: (status: TaskStatus) => void;
  dueLabel: string | null;
  overdueDays: number | null;
  isMilestone: boolean;
  onToggleMilestone: () => void;
  effortPoints: number | null;
  onChangeEffort: (points: number) => void;
  employees: EmployeeListItem[];
  picId: string | null;
  onChangePic: (id: string | null) => void;
  notes: string;
  onSaveNotes: (text: string) => void;
  checklist: TaskChecklistItemDto[];
  onToggleChecklistItem: (item: TaskChecklistItemDto) => void;
  onAddChecklistItem: (text: string) => void;
  onDeleteChecklistItem: (item: TaskChecklistItemDto) => void;
}

export interface WorkspaceDetailPanelProps {
  icon: string;
  breadcrumb: string;
  title: string;
  progress: number | null;
  progressColor: string;
  statLine: string;
  revenue?: WorkspaceRevenueProps;
  members: string[];
  internalThread: WorkspaceThreadProps;
  sharedThread: WorkspaceThreadProps;
  task?: WorkspaceTaskControls;
}

function formatRevenue(value: number): string {
  return `${value.toLocaleString("en-US")} VND`;
}

export function WorkspaceDetailPanel({
  icon,
  breadcrumb,
  title,
  progress,
  progressColor,
  statLine,
  revenue,
  members,
  internalThread,
  sharedThread,
  task,
}: WorkspaceDetailPanelProps) {
  const [revenueDraft, setRevenueDraft] = useState(() => String(revenue?.value ?? 0));
  const [notesDraft, setNotesDraft] = useState(task?.notes ?? "");
  const [editingNotes, setEditingNotes] = useState(false);

  return (
    <div className="wk-detail">
      <div className="wk-d-head">
        <span className="wk-d-ico">{icon}</span>
        <div>
          <div className="wk-d-crumb">{breadcrumb}</div>
          <h2 className="wk-d-title">{title}</h2>
        </div>
      </div>

      {task && (
        <div className="wk-d-sec" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {TASK_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className={`btn btn-sm${s === task.status ? " btn-primary" : " btn-ghost"}`}
              onClick={() => task.onChangeStatus(s)}
            >
              {statusLabel(s)}
            </button>
          ))}
        </div>
      )}

      {progress !== null && (
        <div className="wk-d-sec">
          <div className="wk-d-lbl">
            {tr("Progress")}{" "}{task ? tr("(checklist / subtasks)") : ""} <b className="wk-d-pct">{progress}%</b>
          </div>
          <ProgressBar progress={progress} color={progressColor} size="big" />
          <div className="proj-stat-line">{statLine}</div>
        </div>
      )}
      {progress === null && (
        <div className="wk-d-sec">
          <div className="proj-stat-line">{statLine}</div>
        </div>
      )}

      {task && (
        <>
          <div className="wk-d-sec">
            <ChecklistEditor
              items={task.checklist}
              onToggle={task.onToggleChecklistItem}
              onAdd={task.onAddChecklistItem}
              onDelete={task.onDeleteChecklistItem}
            />
          </div>

          <div className="wk-d-sec">
            <div className="wk-d-lbl">{tr("Owner")}</div>
            <select
              className="ai-model-sel"
              style={{ width: "100%" }}
              value={task.picId ?? ""}
              onChange={(e) => task.onChangePic(e.target.value || null)}
            >
              <option value="">{tr("— Unassigned —")}</option>
              {task.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name}
                  {e.primary_department_name ? ` · ${e.primary_department_name}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="wk-d-sec">
            {task.dueLabel && (
              <div className={task.overdueDays ? "muted" : "muted"} style={{ color: task.overdueDays ? "#EF4444" : undefined, fontSize: 13, marginBottom: 8 }}>
                {tr("Due:")}{" "}{task.dueLabel}
                {task.overdueDays ? tr(" ({{p0}} days late)", { p0: task.overdueDays }) : ""}
              </div>
            )}
            <button type="button" className={`btn btn-sm${task.isMilestone ? " btn-primary" : " btn-ghost"}`} onClick={task.onToggleMilestone}>
              {task.isMilestone ? tr("Milestone") : tr("Mark as milestone")}
            </button>
          </div>

          <div className="wk-d-sec">
            <div className="wk-d-lbl">{tr("Difficulty (effort points for Performance)")}</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {Object.entries(EFFORT_LABEL).map(([pts, label]) => (
                <button
                  key={pts}
                  type="button"
                  className={`btn btn-sm${task.effortPoints === Number(pts) ? " btn-primary" : " btn-ghost"}`}
                  onClick={() => task.onChangeEffort(Number(pts))}
                >
                  {label} {pts} pts
                </button>
              ))}
            </div>
          </div>

          <div className="wk-d-sec">
            <div className="wk-d-lbl">{tr("Notes (**bold**, *italic*, - list, #tag)")}</div>
            {editingNotes ? (
              <>
                <textarea
                  rows={4}
                  style={{ width: "100%", font: "inherit" }}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                />
                <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      task.onSaveNotes(notesDraft);
                      setEditingNotes(false);
                    }}
                  >
                    {tr("Save")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingNotes(false)}>
                    {tr("Cancel")}
                  </Button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className="wk-d-notes"
                style={{ textAlign: "left", width: "100%", cursor: "pointer", background: "none", border: "none", font: "inherit", color: "inherit" }}
                onClick={() => {
                  setNotesDraft(task.notes);
                  setEditingNotes(true);
                }}
              >
                {task.notes || tr("No notes yet. Click to add…")}
              </button>
            )}
          </div>
        </>
      )}

      {revenue && (
        <div className="wk-d-sec">
          <div className="wk-d-lbl">{tr("Project revenue / contract value")}</div>
          <div className="proj-rev-row">
            <input
              type="text"
              inputMode="numeric"
              value={revenueDraft}
              onChange={(e) => setRevenueDraft(e.target.value)}
              placeholder="VD: 200000000"
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const parsed = Number(revenueDraft.replace(/\D/g, ""));
                if (!Number.isNaN(parsed)) revenue.onSave(parsed);
              }}
            >
              {tr("Save")}
            </Button>
            <span className="muted proj-rev-fmt">
              {revenue.value ? formatRevenue(revenue.value) : tr("Not set")}
            </span>
          </div>
          <p className="muted" style={{ fontSize: 12, margin: "4px 0 0" }}>
            {tr("Used to attribute revenue and each person's contribution on the Performance page.")}
          </p>
        </div>
      )}

      <div className="wk-d-sec">
        <div className="wk-d-lbl">{tr("Members (")}{members.length})</div>
        <MemberChipList members={members} />
      </div>

      <div className="wk-d-sec">
        <div className="wk-d-lbl">
          {tr("Internal discussion")}{" "}<small className="muted">{tr("(team only)")}</small>
        </div>
        <CommentThread
          messages={internalThread.messages}
          onSend={internalThread.onSend}
          emptyText={tr("No internal messages yet.")}
          placeholder={tr("Internal note…")}
        />
      </div>

      <div className="wk-d-sec">
        <div className="wk-d-lbl">
          {tr("Client discussion")}{" "}<small className="muted">{tr("(link a client to share it with them)")}</small>
        </div>
        <CommentThread
          messages={sharedThread.messages}
          onSend={sharedThread.onSend}
          emptyText={tr("No client messages yet.")}
          placeholder={tr("Message to the client…")}
        />
      </div>
    </div>
  );
}
