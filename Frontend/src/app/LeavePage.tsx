import { tr } from "@/i18n";
import { GlyphIcon } from "../components/ui/GlyphIcon";
import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import {
  getLeaveRequests,
  createLeaveRequest,
  decideLeaveRequest,
  getLeaveBalance,
  type LeaveRequestItem,
  type LeaveType,
  type LeaveBalance,
} from "../api/leave";

const MANAGER_ROLES = ["Giám đốc", "Quản lý"];

export function LeavePage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const isManager = MANAGER_ROLES.includes(employee?.companies?.[0]?.role_in_company ?? "");
  const { showToast } = useToast();

  const [leaveType, setLeaveType] = useState<LeaveType>("annual");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");

  const [balance, setBalance] = useState<LeaveBalance | null>(null);
  const [myLeaves, setMyLeaves] = useState<LeaveRequestItem[]>([]);
  const [deptLeaves, setDeptLeaves] = useState<LeaveRequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId) return;
    Promise.all([
      getLeaveBalance(companyId),
      getLeaveRequests(companyId, "mine"),
      getLeaveRequests(companyId, "department"),
    ])
      .then(([bal, mine, dept]) => {
        setBalance(bal);
        setMyLeaves(mine);
        setDeptLeaves(dept);
      })
      .catch(() => showToast(tr("Couldn't load leave data"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  async function handleSubmitLeave(e: FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    if (!startDate || !endDate) {
      showToast(tr("Choose both a start and an end date."), "default");
      return;
    }
    if (endDate < startDate) {
      showToast(tr("The end date must be after the start date."), "default");
      return;
    }
    try {
      const newLeave = await createLeaveRequest({ company_id: companyId, leave_type: leaveType, start_date: startDate, end_date: endDate, reason });
      setMyLeaves((prev) => [newLeave, ...prev]);
      setReason("");
      showToast(tr("Leave request sent"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't send the request"), "danger");
    }
  }

  async function handleDecide(item: LeaveRequestItem, decision: "approved" | "rejected") {
    try {
      const updated = await decideLeaveRequest(item.id, decision);
      setDeptLeaves((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      showToast(decision === "approved" ? tr("Approved {{p0}}'s request", { p0: item.employee_name }) : tr("Request rejected"), decision === "approved" ? "success" : "default");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't complete the action"), "danger");
    }
  }

  return (
    <AppShellPage initialNavId="leave">
      <div className="page-head">
        <h1>{tr("Leave")}</h1>
        <p className="page-sub">{tr("Request time off and track your requests.")}</p>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi">
          <span className="kpi-ico" style={{ background: "rgba(16,185,129,0.12)", color: "#10B981" }}><GlyphIcon glyph="🗓️" /></span>
          <div className="kpi-meta">
            <b>{balance?.total ?? "—"}</b>
            <small>{tr("Annual leave (days)")}</small>
          </div>
        </div>
        <div className="kpi">
          <span className="kpi-ico" style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444" }}><GlyphIcon glyph="➖" /></span>
          <div className="kpi-meta">
            <b>{balance?.used ?? "—"}</b>
            <small>{tr("Used")}</small>
          </div>
        </div>
        <div className="kpi">
          <span className="kpi-ico" style={{ background: "rgba(20, 21, 19, .08)", color: "var(--text)" }}><GlyphIcon glyph="☑️" /></span>
          <div className="kpi-meta">
            <b>{balance?.remaining ?? "—"}</b>
            <small>{tr("Remaining")}</small>
          </div>
        </div>
      </div>

      <Panel>
        <div className="panel-h">{tr("New leave request")}</div>
        <form onSubmit={handleSubmitLeave} className="settings-form leave-form" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label style={{ flex: 1, minWidth: 140 }}>
            {tr("Type")}
            <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveType)}>
              <option value="annual">{tr("Annual leave")}</option>
              <option value="sick">{tr("Sick leave")}</option>
              <option value="unpaid">{tr("Unpaid leave")}</option>
              <option value="other">{tr("Other")}</option>
            </select>
          </label>
          <label style={{ flex: 1, minWidth: 130 }}>
            {tr("From")}
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <label style={{ flex: 1, minWidth: 130 }}>
            {tr("To")}
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </label>
          <label style={{ flex: 2, minWidth: 200 }}>
            {tr("Reason")}
            <input type="text" placeholder={tr("Reason for leave…")} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <Button variant="primary" type="submit" style={{ flexShrink: 0 }}>
            {tr("Send request")}
          </Button>
        </form>
      </Panel>

      {isManager && (
        <Panel>
          <div className="panel-h">{tr("Team requests to review")}</div>
          {loading ? (
            <p className="muted">{tr("Loading…")}</p>
          ) : deptLeaves.length === 0 ? (
            <p className="muted" style={{ fontSize: 13 }}>{tr("No requests yet.")}</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {deptLeaves.map((item) => (
                <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderBottom: "1px solid var(--line-2)" }}>
                  <span><b>{item.employee_name}</b> · {item.leave_type_label}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span className="muted" style={{ fontSize: 13 }}>{item.start_date}–{item.end_date} ({item.days}{tr("d)")}</span>
                    {item.status === "pending" ? (
                      <div style={{ display: "flex", gap: 6 }}>
                        <Button size="sm" variant="approve" onClick={() => handleDecide(item, "approved")}>✓</Button>
                        <Button size="sm" variant="reject" onClick={() => handleDecide(item, "rejected")}>✕</Button>
                      </div>
                    ) : (
                      <span className="alert-tag alert-soft">{item.status_label}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      <Panel>
        <div className="panel-h">{tr("My requests")}</div>
        {loading ? (
          <p className="muted">{tr("Loading…")}</p>
        ) : myLeaves.length === 0 ? (
          <p className="muted" style={{ fontSize: 13, padding: "4px 0" }}>{tr("No requests yet.")}</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {myLeaves.map((item) => (
              <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }}>
                <div>
                  <b>{item.leave_type_label}</b> ({item.start_date} - {item.end_date}) <span className="muted">{item.reason && `• ${item.reason}`}</span>
                </div>
                <span className="alert-tag" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}>{item.status_label}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </AppShellPage>
  );
}
