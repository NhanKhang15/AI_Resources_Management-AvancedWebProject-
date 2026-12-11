import { tr } from "@/i18n";
import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getEmployees, type EmployeeListItem } from "../api/employees";
import { getOffboardingRecords, processOffboarding, type OffboardingRecordItem, type OffboardingKind } from "../api/offboarding";

export function OffboardingPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
  const [history, setHistory] = useState<OffboardingRecordItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [leavingUserId, setLeavingUserId] = useState("");
  const [recipientId, setRecipientId] = useState("");
  const [kind, setKind] = useState<OffboardingKind>("resignation");
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [handoverNote, setHandoverNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    Promise.all([getEmployees(companyId, { compact: true }), getOffboardingRecords(companyId)])
      .then(([emps, records]) => {
        setEmployees(emps);
        setHistory(records);
      })
      .catch(() => showToast(tr("Couldn't load data"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  async function handleProcessOffboarding(e: FormEvent) {
    e.preventDefault();
    if (!companyId || !leavingUserId || !recipientId) {
      showToast(tr("Choose the leaving employee and who takes over"), "default");
      return;
    }
    setSubmitting(true);
    try {
      const record = await processOffboarding({
        company_id: companyId,
        employee_id: leavingUserId,
        recipient_id: recipientId,
        kind,
        effective_date: effectiveDate,
        reason,
        handover_note: handoverNote,
      });
      setHistory((prev) => [record, ...prev]);
      setEmployees((prev) => prev.filter((e) => e.id !== leavingUserId));
      setLeavingUserId("");
      setRecipientId("");
      setReason("");
      setHandoverNote("");
      showToast(tr("Offboarding done: {{p0}} tasks and {{p1}} clients handed over", { p0: record.tasks_transferred, p1: record.clients_transferred }), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Offboarding failed"), "danger");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShellPage initialNavId="offboarding">
      <div className="page-head">
        <h1>{tr("Offboarding")}</h1>
        <p className="page-sub">
          {tr("Choose who is leaving and who takes over. Ledgerly")}{" "}<b>{tr("moves all their tasks & clients")}</b>, <b>{tr("deactivates the account")}</b> {tr("(history is kept) and generates the")}{" "}<b>{tr("termination decision")}</b>.
        </p>
      </div>

      <Panel>
        <div className="panel-h">{tr("Offboard an employee")}</div>
        <form onSubmit={handleProcessOffboarding} className="settings-form" style={{ maxWidth: 640 }}>
          <label>
            {tr("Leaving employee")}
            <select value={leavingUserId} onChange={(e) => setLeavingUserId(e.target.value)}>
              <option value="">{tr("— Choose an employee —")}</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name}{e.position_title ? ` — ${e.position_title}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            {tr("Takes over")}
            <select value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
              <option value="">{tr("— Choose a person —")}</option>
              {employees.filter((e) => e.id !== leavingUserId).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name}{e.position_title ? ` — ${e.position_title}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            {tr("Type")}
            <select value={kind} onChange={(e) => setKind(e.target.value as OffboardingKind)}>
              <option value="resignation">{tr("Resignation")}</option>
              <option value="termination">{tr("Termination of contract")}</option>
            </select>
          </label>

          <label>
            {tr("Effective date")}
            <input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </label>

          <label>
            {tr("Reason (optional)")}
            <input type="text" placeholder={tr("e.g. resignation letter dated…")} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>

          <label>
            {tr("Handover notes (optional)")}
            <input type="text" placeholder={tr("e.g. also hand over the email account and team documents…")} value={handoverNote} onChange={(e) => setHandoverNote(e.target.value)} />
          </label>

          <Button variant="primary" type="submit" disabled={submitting} style={{ alignSelf: "flex-start", marginTop: 8 }}>
            {submitting ? tr("Processing…") : tr("Offboard and hand over")}
          </Button>

          <p className="setting-note" style={{ marginTop: 12 }}>
            {tr("All of the leaver's")}{" "}<b>{tr("unfinished tasks")}</b> {tr("(as owner or collaborator) and")}{" "}<b>clients</b> {tr("move to the new person, who is notified. The leaver's account is deactivated but its history is kept.")}
          </p>
        </form>
      </Panel>

      <Panel>
        <div className="panel-h">{tr("Offboarding history")}</div>
        <div className="table-wrap">
          <table className="task-table">
            <thead>
              <tr>
                <th>{tr("Decision no.")}</th>
                <th>{tr("Employee")}</th>
                <th>{tr("Type")}</th>
                <th>{tr("Handed to")}</th>
                <th>{tr("Transferred")}</th>
                <th>{tr("Effective")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="muted" style={{ textAlign: "center", padding: 24, fontSize: 13 }}>{tr("Loading…")}</td></tr>
              ) : history.length === 0 ? (
                <tr><td colSpan={6} className="muted" style={{ textAlign: "center", padding: 24, fontSize: 13 }}>{tr("Nothing yet.")}</td></tr>
              ) : (
                history.map((h) => (
                  <tr key={h.id}>
                    <td><b>{h.decision_no}</b></td>
                    <td>{h.employee_name}</td>
                    <td>{h.kind_label}</td>
                    <td>{h.recipient_name || "—"}</td>
                    <td>{h.tasks_transferred} {tr("tasks ·")}{" "}{h.clients_transferred} clients</td>
                    <td className="muted">{h.effective_date}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </AppShellPage>
  );
}
