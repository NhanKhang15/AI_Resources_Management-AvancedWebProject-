import { tr } from "@/i18n";
import { Icon } from "../../components/ui/Icon";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { createTask, updateTask } from "../../api/tasks";
import { getEmployees, type EmployeeListItem } from "../../api/employees";
import { Button } from "../../components/ui/Button";

export interface EditingTaskData {
  id: string;
  name: string;
  status?: string;
  due_date?: string | null;
  pic_id?: string | null;
  assignee_ids?: string[];
  department_id?: string | null;
  is_milestone?: boolean;
  is_flagged?: boolean;
  is_problem?: boolean;
  can_automate?: boolean;
  effort_points?: number | null;
  notes?: string;
}

// Tham chiếu ổn định cho giá trị mặc định — `= []` trực tiếp trong tham số sẽ
// tạo mảng MỚI mỗi lần component render khi prop không được truyền, khiến
// useEffect có mảng đó trong dependency chạy lại vô hạn (setEmployees bên
// trong effect → re-render → mảng default mới → effect chạy lại → ...).
const EMPTY_PROJECTS: { id: string; name: string }[] = [];
const EMPTY_DEPARTMENTS: { id: string; name: string }[] = [];
const EMPTY_EMPLOYEES: EmployeeListItem[] = [];

export interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newTask: any) => void;
  companyId?: string;
  defaultProjectId?: string;
  defaultDepartmentId?: string;
  availableProjects?: { id: string; name: string }[];
  availableDepartments?: { id: string; name: string }[];
  availableEmployees?: EmployeeListItem[];
  editing?: EditingTaskData | null;
}

export function CreateTaskModal({
  isOpen,
  onClose,
  onSuccess,
  companyId = "",
  defaultProjectId = "",
  defaultDepartmentId = "",
  availableProjects = EMPTY_PROJECTS,
  availableDepartments = EMPTY_DEPARTMENTS,
  availableEmployees = EMPTY_EMPLOYEES,
  editing = null,
}: CreateTaskModalProps) {
  const [name, setName] = useState("");
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [departmentId, setDepartmentId] = useState(defaultDepartmentId);
  const [picId, setPicId] = useState("");
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState("Cần làm");
  const [effortPoints, setEffortPoints] = useState<number | null>(null);
  const [isMilestone, setIsMilestone] = useState(false);
  const [isFlagged, setIsFlagged] = useState(false);
  const [isProblem, setIsProblem] = useState(false);
  const [canAutomate, setCanAutomate] = useState(false);
  const [notes, setNotes] = useState("");

  const [employees, setEmployees] = useState<EmployeeListItem[]>(availableEmployees);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(editing?.name ?? "");
      setProjectId(defaultProjectId || (availableProjects[0]?.id ?? ""));
      setDepartmentId(editing?.department_id ?? defaultDepartmentId ?? (availableDepartments[0]?.id ?? ""));
      setPicId(editing?.pic_id ?? "");
      setAssigneeIds(editing?.assignee_ids ?? []);
      setDueDate(editing?.due_date ?? "");
      setStatus(editing?.status ?? "Cần làm");
      setEffortPoints(editing?.effort_points ?? null);
      setIsMilestone(editing?.is_milestone ?? false);
      setIsFlagged(editing?.is_flagged ?? false);
      setIsProblem(editing?.is_problem ?? false);
      setCanAutomate(editing?.can_automate ?? false);
      setNotes(editing?.notes ?? "");
      setError(null);
      setLoading(false);

      if (availableEmployees.length > 0) {
        setEmployees(availableEmployees);
      } else if (companyId) {
        getEmployees(companyId, { compact: true })
          .then(setEmployees)
          .catch(() => setEmployees([]));
      }

      setTimeout(() => nameInputRef.current?.focus(), 60);
    }
  }, [isOpen, defaultProjectId, defaultDepartmentId, companyId, availableProjects, availableDepartments, availableEmployees, editing]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen && !loading) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  function toggleAssignee(empId: string) {
    setAssigneeIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(tr("Enter a task name before saving."));
      nameInputRef.current?.focus();
      return;
    }

    if (!editing && !projectId && !departmentId) {
      setError(tr("Choose a project or department for the task."));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (editing) {
        const updated = await updateTask(editing.id, {
          name: trimmedName,
          pic_id: picId || null,
          assignee_ids: assigneeIds,
          department_id: departmentId || null,
          due_date: dueDate || null,
          status,
          effort_points: effortPoints,
          is_milestone: isMilestone,
          is_flagged: isFlagged,
          is_problem: isProblem,
          can_automate: canAutomate,
          notes: notes.trim(),
        });
        onSuccess(updated);
        onClose();
        return;
      }

      const newTask = await createTask({
        name: trimmedName,
        project_id: projectId || undefined,
        department_id: departmentId || undefined,
        pic_id: picId || null,
        assignee_ids: assigneeIds.length ? assigneeIds : undefined,
        due_date: dueDate || null,
        status,
        effort_points: effortPoints,
        is_milestone: isMilestone,
        is_flagged: isFlagged,
        is_problem: isProblem,
        can_automate: canAutomate,
        notes: notes.trim(),
      });
      onSuccess(newTask);
      onClose();
    } catch (err: any) {
      setError(err.message || (editing ? tr("Couldn't save the task. Please try again.") : tr("Couldn't create the task. Check the details and try again.")));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="modal-back"
      style={{
        display: "grid",
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(20, 21, 19, 0.55)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        placeItems: "center",
        zIndex: 999,
        padding: "20px",
        overflowY: "auto",
        animation: "fadeIn 0.18s ease-out",
      }}
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        className="modal"
        style={{
          width: "100%",
          maxWidth: "580px",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          background: "var(--panel, #FFFFFF)",
          borderRadius: "18px",
          border: "1px solid var(--line, #E1E1D9)",
          boxShadow: "0 25px 50px -12px rgba(20, 21, 19, 0.25)",
          padding: "24px 26px",
          overflow: "hidden",
          position: "relative",
          animation: "slideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "16px", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "var(--brand-soft)",
                color: "var(--brand)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                fontSize: "22px",
                border: "1px solid rgba(94, 140, 14, 0.15)",
                boxShadow: "0 2px 6px rgba(94, 140, 14, 0.12)",
              }}
            >
              <Icon name="tasks" size={20} />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: "17px",
                  fontWeight: "700",
                  color: "var(--text, #141513)",
                  letterSpacing: "-0.01em",
                }}
              >
                {editing ? tr("Edit task") : tr("New task")}
              </h2>
              <p
                style={{
                  margin: "3px 0 0 0",
                  fontSize: "12.5px",
                  color: "var(--muted, #676A62)",
                  lineHeight: "1.4",
                }}
              >
                {editing ? tr("Update the task details") : tr("Assign work, choose an owner and track progress")}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="modal-close"
            disabled={loading}
            onClick={onClose}
            aria-label={tr("Close")}
            style={{
              width: "32px",
              height: "32px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "8px",
              border: "none",
              background: "transparent",
              color: "var(--muted, #676A62)",
              cursor: loading ? "not-allowed" : "pointer",
              fontSize: "16px",
            }}
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={handleSubmit}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            overflowY: "auto",
            paddingRight: "4px",
            flex: 1,
          }}
        >
          {/* Task Name */}
          <div>
            <label
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: "600",
                color: "var(--text, #141513)",
                marginBottom: "6px",
              }}
            >
              {tr("Task name")}{" "}<span style={{ color: "var(--danger, #EF4444)" }}>*</span>
            </label>
            <input
              ref={nameInputRef}
              type="text"
              disabled={loading}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder={tr("e.g. Design the homepage mockup, Review the legal contract…")}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "10px",
                border: `1px solid ${error ? "var(--danger, #EF4444)" : "var(--line, #D3D3CA)"}`,
                background: "var(--panel, #FFFFFF)",
                color: "var(--text, #141513)",
                fontSize: "13.5px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>

          {/* Project & Department Row */}
          <div style={{ display: "grid", gridTemplateColumns: editing ? "1fr" : "1fr 1fr", gap: "12px" }}>
            {!editing && (
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  color: "var(--text, #141513)",
                  marginBottom: "6px",
                }}
              >
                {tr("Project / folder")}
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                disabled={loading}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "10px",
                  border: "1px solid var(--line, #D3D3CA)",
                  background: "var(--panel, #FFFFFF)",
                  color: "var(--text, #141513)",
                  fontSize: "13px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              >
                <option value="">{tr("— Choose a project or folder —")}</option>
                {availableProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            )}

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  color: "var(--text, #141513)",
                  marginBottom: "6px",
                }}
              >
                {tr("Department")}
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                disabled={loading}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "10px",
                  border: "1px solid var(--line, #D3D3CA)",
                  background: "var(--panel, #FFFFFF)",
                  color: "var(--text, #141513)",
                  fontSize: "13px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              >
                <option value="">{tr("— Choose a department —")}</option>
                {availableDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* PIC (Người phụ trách chính) & Due Date Row */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  color: "var(--text, #141513)",
                  marginBottom: "6px",
                }}
              >
                {tr("Owner")}
              </label>
              <select
                value={picId}
                onChange={(e) => setPicId(e.target.value)}
                disabled={loading}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "10px",
                  border: "1px solid var(--line, #D3D3CA)",
                  background: "var(--panel, #FFFFFF)",
                  color: "var(--text, #141513)",
                  fontSize: "13px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              >
                <option value="">{tr("— Unassigned —")}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} {emp.position_title ? `(${emp.position_title})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  color: "var(--text, #141513)",
                  marginBottom: "6px",
                }}
              >
                {tr("Due date")}
              </label>
              <input
                type="date"
                disabled={loading}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: "10px",
                  border: "1px solid var(--line, #D3D3CA)",
                  background: "var(--panel, #FFFFFF)",
                  color: "var(--text, #141513)",
                  fontSize: "13px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>

          {/* Status & Effort Points Row */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", alignItems: "center" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  color: "var(--text, #141513)",
                  marginBottom: "6px",
                }}
              >
                {tr("Initial status")}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={loading}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "10px",
                  border: "1px solid var(--line, #D3D3CA)",
                  background: "var(--panel, #FFFFFF)",
                  color: "var(--text, #141513)",
                  fontSize: "13px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              >
                <option value="Cần làm">{tr("To do")}</option>
                <option value="Đang làm">{tr("In progress")}</option>
                <option value="Ý tưởng">{tr("Idea")}</option>
                <option value="Hoàn thành">{tr("Done")}</option>
              </select>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  color: "var(--text, #141513)",
                  marginBottom: "6px",
                }}
              >
                {tr("Effort points")}
              </label>
              <div style={{ display: "flex", gap: "6px" }}>
                {[
                  { val: 1, label: tr("Small") },
                  { val: 3, label: tr("Medium") },
                  { val: 5, label: tr("Large") },
                  { val: 8, label: tr("Very large") },
                ].map((item) => {
                  const isSelected = effortPoints === item.val;
                  return (
                    <button
                      key={item.val}
                      type="button"
                      onClick={() => setEffortPoints(isSelected ? null : item.val)}
                      className={`effort-chip${isSelected ? " is-on" : ""}`}
                      aria-pressed={isSelected}
                    >
                      <b>{item.val}</b>
                      <small>{item.label}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Special Flags Toggles */}
          <div>
            <label
              style={{
                display: "block",
                fontSize: "12.5px",
                fontWeight: "600",
                color: "var(--text, #141513)",
                marginBottom: "8px",
              }}
            >
              {tr("Flags")}
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: isFlagged ? "#FFFBEB" : "var(--bg, #F7F7F3)",
                  border: `1px solid ${isFlagged ? "#FCD34D" : "var(--line, #E1E1D9)"}`,
                  cursor: "pointer",
                  fontSize: "12.5px",
                  fontWeight: "500",
                }}
              >
                <input
                  type="checkbox"
                  checked={isFlagged}
                  onChange={(e) => setIsFlagged(e.target.checked)}
                  style={{ width: "15px", height: "15px" }}
                />
                <span>{tr("Important")}</span>
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: isMilestone ? "#F6FBE4" : "var(--bg, #F7F7F3)",
                  border: `1px solid ${isMilestone ? "#B4DC1E" : "var(--line, #E1E1D9)"}`,
                  cursor: "pointer",
                  fontSize: "12.5px",
                  fontWeight: "500",
                }}
              >
                <input
                  type="checkbox"
                  checked={isMilestone}
                  onChange={(e) => setIsMilestone(e.target.checked)}
                  style={{ width: "15px", height: "15px" }}
                />
                <span>{tr("Milestone")}</span>
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: isProblem ? "#FEF2F2" : "var(--bg, #F7F7F3)",
                  border: `1px solid ${isProblem ? "#FCA5A5" : "var(--line, #E1E1D9)"}`,
                  cursor: "pointer",
                  fontSize: "12.5px",
                  fontWeight: "500",
                }}
              >
                <input
                  type="checkbox"
                  checked={isProblem}
                  onChange={(e) => setIsProblem(e.target.checked)}
                  style={{ width: "15px", height: "15px" }}
                />
                <span>{tr("Has an issue or risk")}</span>
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: canAutomate ? "#F0FDF4" : "var(--bg, #F7F7F3)",
                  border: `1px solid ${canAutomate ? "#86EFAC" : "var(--line, #E1E1D9)"}`,
                  cursor: "pointer",
                  fontSize: "12.5px",
                  fontWeight: "500",
                }}
              >
                <input
                  type="checkbox"
                  checked={canAutomate}
                  onChange={(e) => setCanAutomate(e.target.checked)}
                  style={{ width: "15px", height: "15px" }}
                />
                <span>{tr("AI automation")}</span>
              </label>
            </div>
          </div>

          {/* Assignees (Người phối hợp) — sửa được cả lúc tạo mới lẫn edit, PATCH /tasks/<id>/ đã hỗ trợ assignee_ids */}
          {employees.length > 0 && (
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12.5px",
                  fontWeight: "600",
                  color: "var(--text, #141513)",
                  marginBottom: "6px",
                }}
              >
                {tr("Collaborators (")}{assigneeIds.length})
              </label>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "6px",
                  maxHeight: "84px",
                  overflowY: "auto",
                  padding: "6px",
                  background: "var(--bg, #F7F7F3)",
                  border: "1px solid var(--line, #E1E1D9)",
                  borderRadius: "10px",
                }}
              >
                {employees.map((emp) => {
                  const isChecked = assigneeIds.includes(emp.id);
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => toggleAssignee(emp.id)}
                      style={{
                        padding: "4px 8px",
                        borderRadius: "6px",
                        fontSize: "12px",
                        fontWeight: "500",
                        border: `1px solid ${isChecked ? "var(--brand)" : "var(--line, #D3D3CA)"}`,
                        background: isChecked ? "#F6FBE4" : "var(--panel, #FFFFFF)",
                        color: isChecked ? "var(--brand)" : "var(--text, #141513)",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <span>{isChecked ? "✓" : "+"}</span>
                      <span>{emp.full_name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notes / Description */}
          <div>
            <label
              style={{
                display: "block",
                fontSize: "12.5px",
                fontWeight: "600",
                color: "var(--text, #141513)",
                marginBottom: "6px",
              }}
            >
              {tr("Description & notes")}
            </label>
            <textarea
              rows={3}
              disabled={loading}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tr("Requirements, acceptance criteria or notes for the assignee…")}
              style={{
                width: "100%",
                padding: "8px 12px",
                borderRadius: "10px",
                border: "1px solid var(--line, #D3D3CA)",
                background: "var(--panel, #FFFFFF)",
                color: "var(--text, #141513)",
                fontSize: "13px",
                outline: "none",
                resize: "vertical",
                boxSizing: "border-box",
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Google Docs Note */}
          {!editing && (
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "10px",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "rgba(94, 140, 14, 0.06)",
              border: "1px solid rgba(94, 140, 14, 0.15)",
              fontSize: "12px",
              color: "var(--green-800)",
              lineHeight: "1.4",
            }}
          >
            <span style={{ marginTop: "1px", display: "inline-flex" }}><Icon name="wiki" size={16} /></span>
            <div>
              <b>{tr("Google Doc created automatically:")}</b> {tr("a task document is created in Google Drive and attached to this task.")}
            </div>
          </div>
          )}

          {/* Error Message */}
          {error && (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                background: "var(--tint-red)",
                border: "1px solid #FCA5A5",
                color: "var(--on-tint-red)",
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <span><Icon name="alert" size={16} /></span>
              <span style={{ flex: 1 }}>{error}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: "10px",
              marginTop: "6px",
              paddingTop: "14px",
              borderTop: "1px solid var(--line, #E1E1D9)",
              flexShrink: 0,
            }}
          >
            <Button type="button" variant="default" onClick={onClose} disabled={loading}>
              {tr("Cancel")}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={loading}
              style={{
                background: "var(--brand)",
                borderColor: "var(--green-800)",
                minWidth: "120px",
              }}
            >
              {loading ? (editing ? tr("Saving…") : tr("Creating…")) : editing ? tr("Save changes") : tr("Create task")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
