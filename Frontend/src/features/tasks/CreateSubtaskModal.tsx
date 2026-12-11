import { tr } from "@/i18n";
import { Icon } from "../../components/ui/Icon";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { createTask } from "../../api/tasks";
import { getEmployees, type EmployeeListItem } from "../../api/employees";
import { Button } from "../../components/ui/Button";

// Tham chiếu ổn định — `= []` trực tiếp trong tham số tạo mảng MỚI mỗi lần
// render khi prop không được truyền, khiến useEffect phụ thuộc mảng đó chạy
// lại vô hạn (xem giải thích tương tự ở CreateTaskModal.tsx).
const EMPTY_EMPLOYEES: EmployeeListItem[] = [];

export interface CreateSubtaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newSubtask: any) => void;
  parentTask: {
    id: string;
    name: string;
    projectName?: string;
    departmentName?: string;
    dueDate?: string | null;
  } | null;
  companyId?: string;
  availableEmployees?: EmployeeListItem[];
}

export function CreateSubtaskModal({
  isOpen,
  onClose,
  onSuccess,
  parentTask,
  companyId = "",
  availableEmployees = EMPTY_EMPLOYEES,
}: CreateSubtaskModalProps) {
  const [name, setName] = useState("");
  const [picId, setPicId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState("Cần làm");
  const [effortPoints, setEffortPoints] = useState<number | null>(null);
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
      setName("");
      setPicId("");
      setDueDate("");
      setStatus("Cần làm");
      setEffortPoints(null);
      setIsFlagged(false);
      setIsProblem(false);
      setCanAutomate(false);
      setNotes("");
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
  }, [isOpen, parentTask, companyId, availableEmployees]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen && !loading) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen || !parentTask) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading || !parentTask) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(tr("Enter a subtask name before saving."));
      nameInputRef.current?.focus();
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const newSubtask = await createTask({
        parent_id: parentTask.id,
        name: trimmedName,
        pic_id: picId || null,
        due_date: dueDate || null,
        status,
        effort_points: effortPoints,
        is_flagged: isFlagged,
        is_problem: isProblem,
        can_automate: canAutomate,
        notes: notes.trim(),
      });
      onSuccess(newSubtask);
      onClose();
    } catch (err: any) {
      setError(err.message || tr("Couldn't create the subtask. Check your connection and try again."));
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
          maxWidth: "540px",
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
                color: "var(--on-tint-amber)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                fontSize: "22px",
                border: "1px solid rgba(217, 119, 6, 0.15)",
                boxShadow: "0 2px 6px rgba(217, 119, 6, 0.12)",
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
                {tr("New subtask")}
              </h2>
              <p
                style={{
                  margin: "3px 0 0 0",
                  fontSize: "12.5px",
                  color: "var(--muted, #676A62)",
                  lineHeight: "1.4",
                }}
              >
                {tr("Break the work down so it's easier to track and hand over")}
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
          {/* Parent Task Banner */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "10px 14px",
              background: "var(--bg, #F7F7F3)",
              border: "1px solid var(--line, #E1E1D9)",
              borderRadius: "12px",
              fontSize: "13px",
            }}
          >
            <span style={{ display: "inline-flex" }}><Icon name="tasks" size={16} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ color: "var(--muted, #676A62)", fontSize: "11px", fontWeight: "600", display: "block", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                {tr("Parent task")}
              </span>
              <span style={{ fontWeight: "600", color: "var(--text, #141513)" }}>
                {parentTask.name}
              </span>
            </div>
            {parentTask.dueDate && (
              <span
                style={{
                  fontSize: "11.5px",
                  color: "var(--muted, #676A62)",
                  padding: "2px 8px",
                  borderRadius: "6px",
                  background: "var(--line-2)",
                }}
              >
                {tr("Parent due:")}{" "}{parentTask.dueDate}
              </span>
            )}
          </div>

          {/* Subtask Name */}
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
              {tr("Subtask name")}{" "}<span style={{ color: "var(--danger, #EF4444)" }}>*</span>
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
              placeholder={tr("e.g. Collect accounting figures, Review the appendix terms…")}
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

          {/* PIC & Due Date */}
          <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "12px" }}>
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

          {/* Status & Effort Points */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: "12px", alignItems: "center" }}>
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
                {tr("Status")}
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
                {tr("Effort")}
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

          {/* Flags */}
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
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 8px",
                  borderRadius: "8px",
                  background: isFlagged ? "#FFFBEB" : "var(--bg, #F7F7F3)",
                  border: `1px solid ${isFlagged ? "#FCD34D" : "var(--line, #E1E1D9)"}`,
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: "500",
                }}
              >
                <input
                  type="checkbox"
                  checked={isFlagged}
                  onChange={(e) => setIsFlagged(e.target.checked)}
                  style={{ width: "14px", height: "14px" }}
                />
                <span>{tr("Flagged")}</span>
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 8px",
                  borderRadius: "8px",
                  background: isProblem ? "#FEF2F2" : "var(--bg, #F7F7F3)",
                  border: `1px solid ${isProblem ? "#FCA5A5" : "var(--line, #E1E1D9)"}`,
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: "500",
                }}
              >
                <input
                  type="checkbox"
                  checked={isProblem}
                  onChange={(e) => setIsProblem(e.target.checked)}
                  style={{ width: "14px", height: "14px" }}
                />
                <span>{tr("Issue")}</span>
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 8px",
                  borderRadius: "8px",
                  background: canAutomate ? "#F0FDF4" : "var(--bg, #F7F7F3)",
                  border: `1px solid ${canAutomate ? "#86EFAC" : "var(--line, #E1E1D9)"}`,
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: "500",
                }}
              >
                <input
                  type="checkbox"
                  checked={canAutomate}
                  onChange={(e) => setCanAutomate(e.target.checked)}
                  style={{ width: "14px", height: "14px" }}
                />
                <span>{tr("AI automation")}</span>
              </label>
            </div>
          </div>

          {/* Notes / Details */}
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
              {tr("What needs to be done")}
            </label>
            <textarea
              rows={3}
              disabled={loading}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tr("Done criteria, steps…")}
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
                borderColor: "#B45309",
                minWidth: "120px",
              }}
            >
              {loading ? tr("Creating…") : tr("Create subtask")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
