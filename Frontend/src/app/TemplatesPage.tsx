import { tr } from "@/i18n";
import { useState, useEffect, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { apiFetch } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import {
  getTaskTemplates,
  createTaskTemplate,
  deleteTaskTemplate,
  getRecurringTasks,
  createRecurringTask,
  deleteRecurringTask,
  getTaskDependencies,
  createTaskDependency,
  deleteTaskDependency,
  type TaskTemplateItem,
  type RecurringTaskItem,
  type TaskDependencyItem,
} from "../api/taskTemplates";

export function TemplatesPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();
  const [tasks, setTasks] = useState<{ id: string; name: string }[]>([]);

  // Panel 1: Templates state
  const [templates, setTemplates] = useState<TaskTemplateItem[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplTitle, setTplTitle] = useState("");
  const [tplDesc, setTplDesc] = useState("");
  const [tplPriority, setTplPriority] = useState<"low" | "med" | "high">("med");
  const [tplEstHours, setTplEstHours] = useState(0);
  const [tplSubtasks, setTplSubtasks] = useState("");

  // Panel 2: Recurring tasks state
  const [recurringList, setRecurringList] = useState<RecurringTaskItem[]>([]);
  const [recurTaskId, setRecurTaskId] = useState("");
  const [recurCycle, setRecurCycle] = useState<"" | "daily" | "weekly" | "monthly">("");
  const [recurUntil, setRecurUntil] = useState("");

  // Panel 3: Dependencies state
  const [depList, setDepList] = useState<TaskDependencyItem[]>([]);
  const [depTaskId, setDepTaskId] = useState("");
  const [depDependsOnId, setDepDependsOnId] = useState("");

  useEffect(() => {
    // Fetch task list for options
    apiFetch<any[]>("/companies/")
      .then((companies) => {
        const extractedTasks: { id: string; name: string }[] = [];
        const extractNodes = (nodes: any[]) => {
          for (const node of nodes || []) {
            if (node.type === "task") {
              extractedTasks.push({ id: node.id, name: node.name });
            }
            if (node.children) extractNodes(node.children);
          }
        };
        extractNodes(companies);
        setTasks(extractedTasks);
      })
      .catch(() => setTasks([]));
  }, []);

  useEffect(() => {
    if (!companyId) return;
    Promise.all([getTaskTemplates(companyId), getRecurringTasks(companyId), getTaskDependencies(companyId)])
      .then(([tpls, recur, deps]) => {
        setTemplates(tpls);
        setRecurringList(recur);
        setDepList(deps);
      })
      .catch(() => showToast(tr("Couldn't load templates"), "danger"));
  }, [companyId, showToast]);

  // Handle Save Template
  function handleCreateTemplate(e: FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    if (!tplName.trim()) {
      showToast(tr("Enter a template name."), "default");
      return;
    }

    createTaskTemplate(companyId, {
      name: tplName.trim(),
      title: tplTitle.trim() || tplName.trim(),
      description: tplDesc.trim(),
      priority: tplPriority,
      est_hours: Number(tplEstHours) || 0,
      subtasks: tplSubtasks.split("\n").map((s) => s.trim()).filter(Boolean),
    })
      .then((tpl) => {
        setTemplates((prev) => [tpl, ...prev]);
        setTplName("");
        setTplTitle("");
        setTplDesc("");
        setTplPriority("med");
        setTplEstHours(0);
        setTplSubtasks("");
        setIsFormOpen(false);
        showToast(tr("Template saved"), "success");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't save the template"), "danger"));
  }

  function handleDeleteTemplate(id: string) {
    deleteTaskTemplate(id)
      .then(() => {
        setTemplates((prev) => prev.filter((t) => t.id !== id));
        showToast(tr("Template deleted"), "default");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't delete the template"), "danger"));
  }

  // Handle Recurring Task
  function handleAddRecurring(e: FormEvent) {
    e.preventDefault();
    if (!recurTaskId || !companyId) {
      showToast(tr("Choose the task to repeat"), "default");
      return;
    }
    if (!recurCycle) {
      showToast(tr("Choose how often it repeats"), "default");
      return;
    }
    createRecurringTask(companyId, { task_id: recurTaskId, recurrence: recurCycle, recur_until: recurUntil || null })
      .then((item) => {
        setRecurringList((prev) => [...prev, item]);
        setRecurTaskId("");
        setRecurCycle("");
        setRecurUntil("");
        showToast(tr("Recurrence set"), "success");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't set the recurrence"), "danger"));
  }

  function handleDeleteRecurring(id: string) {
    deleteRecurringTask(id)
      .then(() => {
        setRecurringList((prev) => prev.filter((r) => r.id !== id));
        showToast(tr("Recurrence removed"), "default");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't remove the recurrence"), "danger"));
  }

  // Handle Dependency
  function handleAddDependency(e: FormEvent) {
    e.preventDefault();
    if (!depTaskId || !depDependsOnId || !companyId) {
      showToast(tr("Choose both tasks"), "default");
      return;
    }
    if (depTaskId === depDependsOnId) {
      showToast(tr("A task can't depend on itself"), "default");
      return;
    }
    createTaskDependency(companyId, { task_id: depTaskId, depends_on_id: depDependsOnId })
      .then((item) => {
        setDepList((prev) => [...prev, item]);
        setDepTaskId("");
        setDepDependsOnId("");
        showToast(tr("Dependency added"), "success");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't add the dependency"), "danger"));
  }

  function handleDeleteDependency(id: string) {
    deleteTaskDependency(id)
      .then(() => {
        setDepList((prev) => prev.filter((d) => d.id !== id));
        showToast(tr("Dependency removed"), "default");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't remove the dependency"), "danger"));
  }

  return (
    <AppShellPage initialNavId="templates">
      <div className="page-head">
        <h1>{tr("Templates, recurrence & dependencies")}</h1>
        <p className="page-sub">
          {tr("Standardise repeat work: create tasks from")}{" "}<b>templates</b> {tr("(with subtasks), set tasks to")}{" "}<b>recur</b>{tr(", and declare")}{" "}<b>dependencies</b> {tr("between tasks.")}
        </p>
      </div>

      {/* Panel 1: Mẫu công việc */}
      <Panel>
        <div className="panel-h">{tr("Task templates")}</div>
        {templates.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>
            {tr("No templates yet. Create one below to reuse for repeat processes (onboarding, content, invoicing…).")}
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--line)",
                  background: "var(--bg)",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{tpl.name}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    {tpl.title} • {tpl.subtasks.length} {tr("subtasks •")}{" "}{tpl.est_hours}h
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => handleDeleteTemplate(tpl.id)}>
                  {tr("Delete")}
                </Button>
              </div>
            ))}
          </div>
        )}

        <details open={isFormOpen} style={{ marginTop: 6 }}>
          <summary
            className="muted"
            style={{ cursor: "pointer", fontSize: 13, userSelect: "none" }}
            onClick={(e) => {
              e.preventDefault();
              setIsFormOpen(!isFormOpen);
            }}
          >
            {tr("New template")}
          </summary>
          {isFormOpen && (
            <form onSubmit={handleCreateTemplate} className="settings-form" style={{ maxWidth: 640, marginTop: 10 }}>
              <label>
                {tr("Template name")}{" "}<span className="text-red-500">*</span>
                <input
                  type="text"
                  placeholder={tr("e.g. Blog post workflow")}
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                />
              </label>
              <label>
                {tr("Title of the created task")}
                <input
                  type="text"
                  placeholder={tr("e.g. Write and publish a blog post")}
                  value={tplTitle}
                  onChange={(e) => setTplTitle(e.target.value)}
                />
              </label>
              <label>
                {tr("Description")}
                <input
                  type="text"
                  placeholder={tr("Notes for the assignee…")}
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                />
              </label>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <label style={{ flex: 1, minWidth: 150 }}>
                  {tr("Priority")}
                  <select value={tplPriority} onChange={(e) => setTplPriority(e.target.value as any)}>
                    <option value="low">{tr("Low")}</option>
                    <option value="med">{tr("Medium")}</option>
                    <option value="high">{tr("High")}</option>
                  </select>
                </label>
                <label style={{ flex: 1, minWidth: 150 }}>
                  {tr("Estimate (hours)")}
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    value={tplEstHours}
                    onChange={(e) => setTplEstHours(Number(e.target.value))}
                  />
                </label>
              </div>
              <label>
                {tr("Subtasks (one per line)")}
                <textarea
                  rows={4}
                  placeholder={tr("Research the topic\nWrite a draft\nEdit and SEO\nPublish")}
                  value={tplSubtasks}
                  onChange={(e) => setTplSubtasks(e.target.value)}
                />
              </label>
              <Button variant="primary" type="submit" style={{ alignSelf: "flex-start" }}>
                {tr("Save template")}
              </Button>
            </form>
          )}
        </details>
      </Panel>

      {/* Panel 2: Việc lặp định kỳ */}
      <Panel>
        <div className="panel-h">
          {tr("Recurring tasks")}{" "}
          <small className="muted" style={{ fontWeight: 400, fontSize: 13 }}>
            {tr("(when a task is marked done, the next one is created automatically with its due date moved forward)")}
          </small>
        </div>
        <form onSubmit={handleAddRecurring} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 12 }}>
          <label style={{ flex: 2, minWidth: 220, fontSize: 12, display: "flex", flexDirection: "column", gap: 4 }}>
            {tr("Task")}
            <select
              value={recurTaskId}
              onChange={(e) => setRecurTaskId(e.target.value)}
              style={{ width: "100%", padding: "6px 8px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }}
            >
              <option value="">{tr("— Task —")}</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 4 }}>
            {tr("Repeats")}
            <select
              value={recurCycle}
              onChange={(e) => setRecurCycle(e.target.value as any)}
              style={{ padding: "6px 8px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }}
            >
              <option value="">{tr("Don't repeat")}</option>
              <option value="daily">{tr("Daily")}</option>
              <option value="weekly">{tr("Weekly")}</option>
              <option value="monthly">{tr("Monthly")}</option>
            </select>
          </label>
          <label style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 4 }}>
            {tr("Until (optional)")}
            <input
              type="date"
              value={recurUntil}
              onChange={(e) => setRecurUntil(e.target.value)}
              style={{ padding: "5px 8px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }}
            />
          </label>
          <Button variant="primary" size="sm" type="submit">
            {tr("Set recurrence")}
          </Button>
        </form>

        {recurringList.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>
            {tr("No recurring tasks yet.")}
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
            {recurringList.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "8px 12px",
                  border: "1px solid var(--line)",
                  borderRadius: 8,
                  fontSize: 13,
                }}
              >
                <div>
                  <b>{item.task_title}</b> {tr("• Repeats:")}{" "}
                  <span style={{ color: "var(--green-700)", fontWeight: 600 }}>
                    {item.recurrence === "daily" ? tr("Daily") : item.recurrence === "weekly" ? tr("Weekly") : tr("Monthly")}
                  </span>
                  {item.recur_until ? tr(" (until {{p0}})", { p0: item.recur_until }) : ""}
                </div>
                <Button size="sm" variant="ghost" onClick={() => handleDeleteRecurring(item.id)}>
                  {tr("Delete")}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Panel 3: Phụ thuộc giữa các việc */}
      <Panel>
        <div className="panel-h">
          {tr("Task dependencies")}{" "}
          <small className="muted" style={{ fontWeight: 400, fontSize: 13 }}>
            {tr("(a blocked task can't move to \"In progress\" or \"Done\" until the task it depends on is finished)")}
          </small>
        </div>
        <form onSubmit={handleAddDependency} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 12 }}>
          <label style={{ flex: 1, minWidth: 220, fontSize: 12, display: "flex", flexDirection: "column", gap: 4 }}>
            {tr("Task")}
            <select
              value={depTaskId}
              onChange={(e) => setDepTaskId(e.target.value)}
              style={{ width: "100%", padding: "6px 8px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }}
            >
              <option value="">{tr("— Blocked task —")}</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <span className="muted" style={{ alignSelf: "center", fontSize: 13, marginBottom: 6 }}>
            {tr("depends on →")}
          </span>
          <label style={{ flex: 1, minWidth: 220, fontSize: 12, display: "flex", flexDirection: "column", gap: 4 }}>
            {tr("Must finish first")}
            <select
              value={depDependsOnId}
              onChange={(e) => setDepDependsOnId(e.target.value)}
              style={{ width: "100%", padding: "6px 8px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }}
            >
              <option value="">{tr("— Blocking task —")}</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <Button variant="primary" size="sm" type="submit">
            {tr("Add dependency")}
          </Button>
        </form>

        {depList.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>
            {tr("No dependencies yet.")}
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
            {depList.map((dep) => (
              <div
                key={dep.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "8px 12px",
                  border: "1px solid var(--line)",
                  borderRadius: 8,
                  fontSize: 13,
                }}
              >
                <div>
                  <b>{dep.task_title}</b> <span className="muted">{tr("depends on →")}</span> <b>{dep.depends_on_title}</b>
                </div>
                <Button size="sm" variant="ghost" onClick={() => handleDeleteDependency(dep.id)}>
                  {tr("Delete")}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </AppShellPage>
  );
}
