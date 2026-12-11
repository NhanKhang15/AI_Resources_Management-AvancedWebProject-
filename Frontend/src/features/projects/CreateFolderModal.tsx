import { tr } from "@/i18n";
import { Icon } from "../../components/ui/Icon";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { createProject, updateProject } from "../../api/projects";
import type { TreeNode } from "../../api/companies";
import { Button } from "../../components/ui/Button";

// Tham chiếu ổn định — tránh mảng mặc định mới mỗi lần render khi prop không
// được truyền (xem giải thích ở CreateTaskModal.tsx).
const EMPTY_COMPANIES: { id: string; name: string }[] = [];
const EMPTY_DEPARTMENTS: { id: string; name: string; company_id?: string }[] = [];

export interface CreateFolderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newProject: TreeNode) => void;
  companyId?: string;
  departmentId?: string;
  parentId?: string;
  parentName?: string;
  parentType?: "company" | "department" | "project";
  availableCompanies?: { id: string; name: string }[];
  availableDepartments?: { id: string; name: string; company_id?: string }[];
  editing?: { id: string; name: string; status?: string; order_index?: number } | null;
}

export function CreateFolderModal({
  isOpen,
  onClose,
  onSuccess,
  companyId = "",
  departmentId = "",
  parentId = "",
  parentName = "",
  parentType = "company",
  availableCompanies = EMPTY_COMPANIES,
  availableDepartments = EMPTY_DEPARTMENTS,
  editing = null,
}: CreateFolderModalProps) {
  const [name, setName] = useState("");
  const [status, setStatus] = useState("Triển khai");
  const [orderIndex, setOrderIndex] = useState(0);
  const [selectedCompanyId, setSelectedCompanyId] = useState(companyId);
  const [selectedDeptId, setSelectedDeptId] = useState(departmentId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isSubfolder = Boolean(parentId) || parentType === "project";

  useEffect(() => {
    if (isOpen) {
      setName(editing?.name ?? "");
      setStatus(editing?.status ?? "Triển khai");
      setOrderIndex(editing?.order_index ?? 0);
      setSelectedCompanyId(companyId || (availableCompanies[0]?.id ?? ""));
      setSelectedDeptId(departmentId);
      setError(null);
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen, companyId, departmentId, parentId, availableCompanies, editing]);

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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(isSubfolder ? tr("Enter a subfolder name before saving.") : tr("Enter a folder name before saving."));
      inputRef.current?.focus();
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (editing) {
        const updated = await updateProject(editing.id, {
          name: trimmedName,
          status,
          order_index: Number(orderIndex) || 0,
        });
        onSuccess(updated);
        onClose();
        return;
      }

      let payload: {
        name: string;
        status?: string;
        company_id?: string;
        department_id?: string;
        parent_id?: string;
        order_index?: number;
      } = {
        name: trimmedName,
        status,
        order_index: Number(orderIndex) || 0,
      };

      if (isSubfolder && parentId) {
        payload.parent_id = parentId;
      } else if (departmentId || selectedDeptId) {
        payload.department_id = departmentId || selectedDeptId;
        if (companyId || selectedCompanyId) {
          payload.company_id = companyId || selectedCompanyId;
        }
      } else {
        payload.company_id = companyId || selectedCompanyId;
      }

      const newProject = await createProject(payload);
      onSuccess(newProject);
      onClose();
    } catch (err: any) {
      setError(err.message || (editing ? tr("Couldn't save the folder. Please try again.") : tr("Couldn't create the folder. Check the details and try again.")));
    } finally {
      setLoading(false);
    }
  }

  const parentLabel =
    parentType === "project"
      ? tr("Parent folder")
      : parentType === "department"
      ? tr("Department")
      : tr("Company");

  const parentIcon = parentType === "project" ? "projects" : parentType === "department" ? "people" : "dashboard";

  return (
    <div
      className="modal-back"
      style={{
        display: "grid",
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(20, 21, 19, 0.5)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        placeItems: "center",
        zIndex: 999,
        padding: "20px",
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
          maxWidth: "490px",
          background: "var(--panel, #FFFFFF)",
          borderRadius: "18px",
          border: "1px solid var(--line, #E1E1D9)",
          boxShadow: "0 20px 45px -10px rgba(20, 21, 19, 0.18), 0 0 0 1px rgba(20, 21, 19, 0.04)",
          padding: "26px",
          overflow: "hidden",
          position: "relative",
          animation: "slideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "var(--brand-soft)",
                color: "#059669",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                fontSize: "22px",
                border: "1px solid rgba(5, 150, 105, 0.15)",
                boxShadow: "0 2px 6px rgba(5, 150, 105, 0.12)",
              }}
            >
              <Icon name="projects" size={20} />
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
                {editing ? tr("Edit folder / project") : isSubfolder ? tr("New subfolder") : tr("New folder / project")}
              </h2>
              <p
                style={{
                  margin: "3px 0 0 0",
                  fontSize: "12.5px",
                  color: "var(--muted, #676A62)",
                  lineHeight: "1.4",
                }}
              >
                {editing
                  ? tr("Change the name, status or display order")
                  : isSubfolder
                  ? tr("Subfolder inside \"{{p0}}\"", { p0: parentName || 'parent folder' })
                  : tr("Create a project or folder to organise work")}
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
              transition: "all 0.15s ease",
            }}
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Parent Context Badge */}
          {editing ? null : parentName ? (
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
              <span style={{ display: "inline-flex" }}><Icon name={parentIcon} size={16} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ color: "var(--muted, #676A62)", fontSize: "11px", fontWeight: "600", display: "block", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                  {parentLabel}
                </span>
                <span style={{ fontWeight: "600", color: "var(--text, #141513)" }}>
                  {parentName}
                </span>
              </div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: "600",
                  padding: "3px 8px",
                  borderRadius: "99px",
                  background: "var(--tint-green)",
                  color: "#059669",
                }}
              >
                {isSubfolder ? tr("Subfolder") : tr("Project")}
              </span>
            </div>
          ) : availableCompanies.length > 0 ? (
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
                {tr("Company")}{" "}<span style={{ color: "var(--danger, #EF4444)" }}>*</span>
              </label>
              <select
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                disabled={loading}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "1px solid var(--line, #D3D3CA)",
                  background: "var(--panel, #FFFFFF)",
                  color: "var(--text, #141513)",
                  fontSize: "13.5px",
                  outline: "none",
                }}
              >
                {availableCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {/* Folder / Project Name Input */}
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
              {isSubfolder ? tr("Subfolder name") : tr("Folder / project name")}{" "}
              <span style={{ color: "var(--danger, #EF4444)" }}>*</span>
            </label>
            <input
              ref={inputRef}
              type="text"
              disabled={loading}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder={isSubfolder ? tr("e.g. UI design, Phase 1 documents…") : tr("e.g. E-commerce website, Operations…")}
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

          {/* Status & Order Row */}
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
                  fontSize: "13.5px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              >
                <option value="Triển khai">{tr("Delivery")}</option>
                <option value="Đang thực hiện">{tr("In progress")}</option>
                <option value="Lên kế hoạch">{tr("Planning")}</option>
                <option value="Tạm dừng">{tr("On hold")}</option>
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
                {tr("Sort order")}
              </label>
              <input
                type="number"
                min={0}
                disabled={loading}
                value={orderIndex}
                onChange={(e) => setOrderIndex(parseInt(e.target.value, 10) || 0)}
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: "10px",
                  border: "1px solid var(--line, #D3D3CA)",
                  background: "var(--panel, #FFFFFF)",
                  color: "var(--text, #141513)",
                  fontSize: "13.5px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>

          {/* Google Drive Integration Note */}
          {!editing && (
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "10px",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "rgba(5, 150, 105, 0.06)",
              border: "1px solid rgba(5, 150, 105, 0.15)",
              fontSize: "12.5px",
              color: "var(--on-tint-green)",
              lineHeight: "1.4",
            }}
          >
            <span style={{ fontSize: "16px", marginTop: "1px" }}><Icon name="cloud" size={16} /></span>
            <div>
              <b>{tr("Google Drive sync:")}</b> {tr("a matching Drive folder is created inside the parent folder and linked automatically.")}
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

          {/* Department selector if departments are available and not pre-bound */}
          {!editing && !parentName && availableDepartments.length > 0 && (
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
                {tr("Department (optional)")}
              </label>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                disabled={loading}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "10px",
                  border: "1px solid var(--line, #D3D3CA)",
                  background: "var(--panel, #FFFFFF)",
                  color: "var(--text, #141513)",
                  fontSize: "13.5px",
                  outline: "none",
                }}
              >
                <option value="">{tr("— Directly under the company —")}</option>
                {availableDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Footer Actions */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: "10px",
              marginTop: "8px",
              paddingTop: "14px",
              borderTop: "1px solid var(--line, #E1E1D9)",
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
                borderColor: "#047857",
                minWidth: "120px",
              }}
            >
              {loading ? (editing ? tr("Saving…") : tr("Creating…")) : editing ? tr("Save changes") : isSubfolder ? tr("Create subfolder") : tr("Create folder / project")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
