import { tr } from "@/i18n";
import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getWorkflows, createWorkflow, deleteWorkflow, runWorkflow, suggestWorkflowName, type WorkflowItem } from "../api/automations";

export function AutomationsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiPrompt, setAiPrompt] = useState("");
  const [isAiBuilding, setIsAiBuilding] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);

  useEffect(() => {
    if (!companyId) return;
    getWorkflows(companyId)
      .then(setWorkflows)
      .catch(() => showToast(tr("Couldn't load automations"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  async function handleAiBuildWorkflow(e: FormEvent) {
    e.preventDefault();
    if (!companyId || !aiPrompt.trim()) {
      showToast(tr("Describe the automation in words so the AI can name it"), "default");
      return;
    }
    setIsAiBuilding(true);
    try {
      const { name } = await suggestWorkflowName(companyId, aiPrompt.trim());
      const workflow = await createWorkflow(companyId, name);
      setWorkflows((prev) => [workflow, ...prev]);
      setAiPrompt("");
      showToast(tr("The AI named and created the automation: when a task is overdue, remind its owner"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't create the automation"), "danger");
    } finally {
      setIsAiBuilding(false);
    }
  }

  async function handleQuickCreate() {
    if (!companyId) return;
    try {
      const workflow = await createWorkflow(companyId, tr("Overdue task reminder"));
      setWorkflows((prev) => [workflow, ...prev]);
      showToast(tr("Automation created"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't create the automation"), "danger");
    }
  }

  async function handleRun(workflow: WorkflowItem) {
    setRunningId(workflow.id);
    try {
      const updated = await runWorkflow(workflow.id);
      setWorkflows((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
      showToast(updated.last_run_result, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't run the automation"), "danger");
    } finally {
      setRunningId(null);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteWorkflow(id);
      setWorkflows((prev) => prev.filter((w) => w.id !== id));
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't delete the automation"), "danger");
    }
  }

  return (
    <AppShellPage initialNavId="automations">
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>{tr("Automations")}</h1>
          <p className="page-sub">
            {tr("One working automation for now:")}{" "}<b>{tr("when a task is overdue, remind its owner")}</b> {tr("with a notification. Click \"Run now\" to run it immediately.")}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={handleQuickCreate}>
          {tr("+ New automation")}
        </Button>
      </div>

      <Panel>
        <div className="panel-h">{tr("Describe it in words and the AI names it for you")}</div>
        <form onSubmit={handleAiBuildWorkflow} className="settings-form" style={{ maxWidth: 720 }}>
          <label>
            <textarea
              rows={3}
              placeholder={tr("e.g. Remind people when their tasks are late so nothing slips.")}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
            />
          </label>
          <p className="muted" style={{ fontSize: 12, margin: "-4px 0 4px" }}>
            {tr("The AI only names it; the automation is always the trigger and action above (multi-step automations aren't supported yet).")}
          </p>
          <Button variant="primary" type="submit" disabled={isAiBuilding} style={{ alignSelf: "flex-start", marginTop: 4 }}>
            {isAiBuilding ? tr("Naming…") : tr("Create with AI")}
          </Button>
        </form>
      </Panel>

      <Panel>
        <div className="panel-h">{tr("Automations (")}{workflows.length})</div>
        {loading ? (
          <p className="muted">{tr("Loading…")}</p>
        ) : workflows.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>{tr("No automations yet.")}</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
            {workflows.map((wf) => (
              <div key={wf.id} style={{ padding: "14px 16px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <b>{wf.name}</b>
                  <span className="alert-tag alert-soft" style={{ fontSize: 11 }}>{tr("• On")}</span>
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  🎯 {wf.trigger_label} → ⚡ {wf.action_label}
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {tr("Ran")}{" "}{wf.run_count} times{wf.last_run_result ? ` · ${wf.last_run_result}` : ""}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button size="sm" variant="primary" onClick={() => handleRun(wf)} disabled={runningId === wf.id}>
                    {runningId === wf.id ? tr("Running…") : tr("Run now")}
                  </Button>
                  <Button size="sm" variant="reject" onClick={() => handleDelete(wf.id)}>{tr("Delete")}</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </AppShellPage>
  );
}
