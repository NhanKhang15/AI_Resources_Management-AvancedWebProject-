import { tr } from "@/i18n";
import { Icon } from "../../components/ui/Icon";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { createDepartment, updateDepartment, type TreeNode } from "../../api/companies";
import { Button } from "../../components/ui/Button";

// Tham chiếu ổn định — tránh mảng mặc định mới mỗi lần render khi prop không
// được truyền (nằm trong dependency của useEffect bên dưới).
const EMPTY_COMPANIES: { id: string; name: string }[] = [];

export interface CreateDepartmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newDepartment: TreeNode) => void;
  companyId?: string;
  companyName?: string;
  availableCompanies?: { id: string; name: string }[];
  editing?: { id: string; name: string; order_index?: number } | null;
}

export function CreateDepartmentModal({
  isOpen,
  onClose,
  onSuccess,
  companyId = "",
  companyName = "",
  availableCompanies = EMPTY_COMPANIES,
  editing = null,
}: CreateDepartmentModalProps) {
  const [name, setName] = useState("");
  const [selectedCompanyId, setSelectedCompanyId] = useState(companyId);
  const [orderIndex, setOrderIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(editing?.name ?? "");
      setSelectedCompanyId(companyId || (availableCompanies[0]?.id ?? ""));
      setOrderIndex(editing?.order_index ?? 0);
      setError(null);
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen, companyId, availableCompanies, editing]);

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

  const currentCompanyName =
    companyName || availableCompanies.find((c) => c.id === selectedCompanyId)?.name || tr("Company");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(tr("Enter a department name before saving."));
      inputRef.current?.focus();
      return;
    }

    const targetCompanyId = selectedCompanyId || companyId;
    if (!targetCompanyId) {
      setError(tr("Choose the company."));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (editing) {
        const updated = await updateDepartment(editing.id, {
          name: trimmedName,
          order_index: Number(orderIndex) || 0,
        });
        onSuccess(updated);
      } else {
        const newDept = await createDepartment({
          company_id: targetCompanyId,
          name: trimmedName,
          order_index: Number(orderIndex) || 0,
        });
        onSuccess(newDept);
      }
      onClose();
    } catch (err: any) {
      setError(err.message || (editing ? tr("Couldn't save the department. Please try again.") : tr("Couldn't create the department. Check your connection and try again.")));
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
          maxWidth: "480px",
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
                color: "var(--text)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                fontSize: "22px",
                border: "1px solid rgba(94, 140, 14, 0.15)",
                boxShadow: "0 2px 6px rgba(94, 140, 14, 0.12)",
              }}
            >
              <Icon name="people" size={20} />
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
                {editing ? tr("Edit department") : tr("New department")}
              </h2>
              <p
                style={{
                  margin: "3px 0 0 0",
                  fontSize: "12.5px",
                  color: "var(--muted, #676A62)",
                  lineHeight: "1.4",
                }}
              >
                {editing ? tr("Change the department's name or display order") : tr("Add a department to the company")}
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
          {/* Company Context Badge or Dropdown */}
          {editing || (companyId && !availableCompanies.length) ? (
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
              <span style={{ fontSize: "16px" }}><Icon name="dashboard" size={16} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ color: "var(--muted, #676A62)", fontSize: "11px", fontWeight: "600", display: "block", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                  {tr("Company")}
                </span>
                <span style={{ fontWeight: "600", color: "var(--text, #141513)" }}>
                  {currentCompanyName}
                </span>
              </div>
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

          {/* Department Name Input */}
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
              {tr("Department name")}{" "}<span style={{ color: "var(--danger, #EF4444)" }}>*</span>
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
              placeholder={tr("e.g. Engineering, Marketing, HR…")}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "10px",
                border: `1px solid ${error ? "var(--danger, #EF4444)" : "var(--line, #D3D3CA)"}`,
                background: "var(--panel, #FFFFFF)",
                color: "var(--text, #141513)",
                fontSize: "13.5px",
                outline: "none",
                transition: "border-color 0.15s ease",
                boxSizing: "border-box",
              }}
            />
          </div>

          {/* Order Index */}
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
              {tr("Display order")}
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

          {/* Google Drive Integration Note */}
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
              fontSize: "12.5px",
              color: "var(--green-800)",
              lineHeight: "1.4",
            }}
          >
            <span style={{ fontSize: "16px", marginTop: "1px" }}><Icon name="cloud" size={16} /></span>
            <div>
              <b>{tr("Google Drive sync:")}</b> a <b>"{name.trim() || '...'}"</b> {tr("folder is created in the company's Google Drive for its documents.")}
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
                borderColor: "var(--green-800)",
                minWidth: "120px",
              }}
            >
              {loading ? (editing ? tr("Saving…") : tr("Creating…")) : editing ? tr("Save changes") : tr("Create department")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
