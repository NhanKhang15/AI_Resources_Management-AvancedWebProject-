import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import type { DepartmentOption } from "../../api/companies";
import type { EmployeeListItem } from "../../api/employees";
import type { ObjectiveItem, ObjectiveStatus } from "../../api/okr";

export interface ObjectiveDraft {
  title: string;
  description: string;
  period: string;
  department_id: string | null;
  owner_id: string | null;
  status?: ObjectiveStatus;
}

export interface ObjectiveFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (draft: ObjectiveDraft) => void | Promise<void>;
  defaultPeriod: string;
  departments: DepartmentOption[];
  employees: EmployeeListItem[];
  editing?: ObjectiveItem | null;
}

export function ObjectiveFormModal({ isOpen, onClose, onSave, defaultPeriod, departments, employees, editing }: ObjectiveFormModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [period, setPeriod] = useState(defaultPeriod);
  const [departmentId, setDepartmentId] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [okrStatus, setOkrStatus] = useState<ObjectiveStatus>("active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(editing?.title ?? "");
    setDescription(editing?.description ?? "");
    setPeriod(editing?.period ?? defaultPeriod);
    setDepartmentId(editing?.department_id ?? "");
    setOwnerId(editing?.owner_id ?? "");
    setOkrStatus(editing?.status ?? "active");
    setError(null);
  }, [isOpen, editing, defaultPeriod]);

  async function handleSubmit() {
    if (!title.trim()) {
      setError(tr("Enter an objective."));
      return;
    }
    if (!period.trim()) {
      setError(tr("Enter a period (e.g. Q3/2026)."));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        period: period.trim(),
        department_id: departmentId || null,
        owner_id: ownerId || null,
        status: editing ? okrStatus : undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={isOpen} title={editing ? tr("Edit objective") : tr("New objective")} onClose={onClose}>
      <form className="settings-form" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <label>
          {tr("Objective")}
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder={tr("e.g. Grow Q3 revenue")}
            style={{ borderColor: error && !title.trim() ? "var(--red, #ef4444)" : undefined }}
          />
        </label>
        <label>
          {tr("Description (optional)")}
          <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={tr("Why this objective matters…")} />
        </label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ flex: 1, minWidth: 100 }}>
            {tr("Period")}
            <input
              type="text"
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Q3/2026"
              style={{ borderColor: error && !period.trim() ? "var(--red, #ef4444)" : undefined }}
            />
          </label>
          <label style={{ flex: 1, minWidth: 160 }}>
            {tr("Owner")}
            <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
              <option value="">—</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name}
                </option>
              ))}
            </select>
          </label>
          <label style={{ flex: 1, minWidth: 140 }}>
            {tr("Department")}
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">—</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          {editing && (
            <label style={{ flex: 1, minWidth: 120 }}>
              {tr("Status")}
              <select value={okrStatus} onChange={(e) => setOkrStatus(e.target.value as ObjectiveStatus)}>
                <option value="active">{tr("Active")}</option>
                <option value="completed">{tr("Completed")}</option>
                <option value="archived">{tr("Archived")}</option>
              </select>
            </label>
          )}
        </div>
        {error && <p style={{ color: "#EF4444", fontSize: 13, margin: 0 }}>{error}</p>}
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? tr("Saving…") : editing ? tr("Save objective") : tr("Create objective")}
        </Button>
      </form>
    </Modal>
  );
}
