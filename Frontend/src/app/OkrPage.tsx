import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";
import { OkrFilterBar } from "../features/okr/OkrFilterBar";
import { OkrObjectiveCard, type NewKeyResultDraft } from "../features/okr/OkrObjectiveCard";
import { ObjectiveFormModal, type ObjectiveDraft } from "../features/okr/ObjectiveFormModal";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getDepartments, type DepartmentOption } from "../api/companies";
import { getEmployees, type EmployeeListItem } from "../api/employees";
import {
  getObjectives,
  createObjective,
  updateObjective,
  deleteObjective,
  addKeyResult,
  deleteKeyResult,
  type ObjectiveItem,
} from "../api/okr";

function currentQuarterLabel(): string {
  const now = new Date();
  return `Q${Math.floor(now.getMonth() / 3) + 1}/${now.getFullYear()}`;
}

export function OkrPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [objectives, setObjectives] = useState<ObjectiveItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState(currentQuarterLabel());
  const [departmentId, setDepartmentId] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ObjectiveItem | null>(null);

  useEffect(() => {
    if (!companyId) return;
    Promise.all([getDepartments(companyId), getEmployees(companyId, { compact: true })])
      .then(([depts, emps]) => {
        setDepartments(depts);
        setEmployees(emps);
      })
      .catch(() => showToast(tr("Couldn't load departments and employees"), "danger"));
  }, [companyId, showToast]);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    getObjectives(companyId, { period, department_id: departmentId || undefined })
      .then(setObjectives)
      .catch(() => showToast(tr("Couldn't load objectives"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, period, departmentId, showToast]);

  const avgProgress = objectives.length
    ? Math.round(objectives.reduce((sum, o) => sum + o.progress_percent, 0) / objectives.length)
    : 0;

  async function handleSaveObjective(draft: ObjectiveDraft) {
    if (!companyId) return;
    if (editing) {
      const updated = await updateObjective(editing.id, draft);
      setObjectives((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      showToast(tr("Objective saved"), "success");
    } else {
      const created = await createObjective(companyId, draft);
      setObjectives((prev) => (created.period === period ? [...prev, created] : prev));
      showToast(tr("Objective created"), "success");
    }
    setEditing(null);
  }

  async function handleDeleteObjective(objective: ObjectiveItem) {
    if (!window.confirm(tr("Delete the objective \"{{p0}}\"?", { p0: objective.title }))) return;
    try {
      await deleteObjective(objective.id);
      setObjectives((prev) => prev.filter((o) => o.id !== objective.id));
      showToast(tr("Objective deleted"), "default");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't delete the objective"), "danger");
    }
  }

  async function handleAddKeyResult(objective: ObjectiveItem, draft: NewKeyResultDraft) {
    try {
      const updated = await addKeyResult(objective.id, draft);
      setObjectives((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't add the key result"), "danger");
    }
  }

  async function handleDeleteKeyResult(keyResultId: string) {
    try {
      const updated = await deleteKeyResult(keyResultId);
      setObjectives((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't delete the key result"), "danger");
    }
  }

  return (
    <AppShellPage initialNavId="okr">
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1>{tr("Goals (OKR)")}</h1>
          <p className="page-sub">
            {tr("Set an")}{" "}<b>objective</b>{tr(", attach measurable")}{" "}<b>{tr("key results")}</b>{tr(", and track progress rolled up by department & owner.")}
          </p>
        </div>
        <Button variant="primary" onClick={() => { setEditing(null); setModalOpen(true); }}>
          {tr("New objective")}
        </Button>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <OkrFilterBar period={period} onChangePeriod={setPeriod} departmentId={departmentId} onChangeDepartmentId={setDepartmentId} departments={departments} />
        <span className="muted" style={{ fontSize: 13 }}>
          {tr("Average progress for")}{" "}<b>{period}</b>: {avgProgress}% · {objectives.length} objectives
        </span>
      </div>

      {loading ? (
        <p className="muted">{tr("Loading…")}</p>
      ) : objectives.length === 0 ? (
        <Panel>
          <p className="muted" style={{ padding: 16 }}>
            {tr("No objectives for")}{" "}<b>{period}</b> {tr("yet. Click \"New objective\" to add one.")}
          </p>
        </Panel>
      ) : (
        objectives.map((o) => (
          <OkrObjectiveCard
            key={o.id}
            objective={o}
            onEdit={() => { setEditing(o); setModalOpen(true); }}
            onDelete={() => handleDeleteObjective(o)}
            onAddKeyResult={(draft) => handleAddKeyResult(o, draft)}
            onDeleteKeyResult={handleDeleteKeyResult}
          />
        ))
      )}

      <ObjectiveFormModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditing(null); }}
        onSave={handleSaveObjective}
        defaultPeriod={period}
        departments={departments}
        employees={employees}
        editing={editing}
      />
    </AppShellPage>
  );
}
