import { tr } from "@/i18n";
import { GlyphIcon } from "../components/ui/GlyphIcon";
import { useEffect, useState } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getEmployees, type EmployeeListItem } from "../api/employees";
import {
  getPayslips,
  createPayslip,
  decidePayslip,
  getPayrollSummary,
  formatVnd,
  type PayslipItem,
  type PayrollSummary,
} from "../api/payroll";
import { CreatePayslipModal, type PayslipDraft } from "../features/payroll/CreatePayslipModal";

const MANAGER_ROLES = ["Giám đốc", "Quản lý"];

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function periodLabel(period: string): string {
  const [y, m] = period.split("-");
  return `${m}/${y}`;
}

export function PayrollPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const isManager = MANAGER_ROLES.includes(employee?.companies?.[0]?.role_in_company ?? "");
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<"my" | "approve" | "finance">("my");
  const [myPayslips, setMyPayslips] = useState<PayslipItem[]>([]);
  const [pendingPayslips, setPendingPayslips] = useState<PayslipItem[]>([]);
  const [summary, setSummary] = useState<PayrollSummary | null>(null);
  const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
  const [period, setPeriod] = useState(currentPeriod());
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    getPayslips(companyId, { scope: "mine" })
      .then(setMyPayslips)
      .catch(() => showToast(tr("Couldn't load payslips"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  useEffect(() => {
    if (!companyId || activeTab !== "approve" || !isManager) return;
    getPayslips(companyId, { scope: "pending", period })
      .then(setPendingPayslips)
      .catch(() => showToast(tr("Couldn't load payslips awaiting approval"), "danger"));
    if (employees.length === 0) {
      getEmployees(companyId, { compact: true }).then(setEmployees).catch(() => {});
    }
  }, [companyId, activeTab, period, isManager, employees.length, showToast]);

  useEffect(() => {
    if (!companyId || activeTab !== "finance" || !isManager) return;
    getPayrollSummary(companyId, period)
      .then(setSummary)
      .catch(() => showToast(tr("Couldn't load the financial report"), "danger"));
  }, [companyId, activeTab, period, isManager, showToast]);

  async function handleCreatePayslip(draft: PayslipDraft) {
    if (!companyId) return;
    const created = await createPayslip(companyId, draft);
    if (created.period === period) setPendingPayslips((prev) => [...prev, created]);
    showToast(tr("Payslip proposal created"), "success");
  }

  async function handleDecide(payslip: PayslipItem, decision: "approved" | "rejected") {
    try {
      await decidePayslip(payslip.id, decision);
      setPendingPayslips((prev) => prev.filter((p) => p.id !== payslip.id));
      showToast(decision === "approved" ? tr("Approved pay for {{p0}}", { p0: payslip.employee_name }) : tr("Rejected pay for {{p0}}", { p0: payslip.employee_name }), decision === "approved" ? "success" : "default");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't complete the action"), "danger");
    }
  }

  const latest = myPayslips[0] ?? null;

  return (
    <AppShellPage initialNavId="payroll">
      <div className="page-head">
        <h1>{tr("Payroll & finance")}</h1>
        <p className="page-sub">{tr("Approve payroll proposed by accounting and see cost and revenue reports.")}</p>
      </div>

      <div className="tabs" style={{ display: "flex", gap: 6, marginBottom: 18, borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
        {[
          { id: "my" as const, label: tr("My payslips") },
          ...(isManager ? [{ id: "approve" as const, label: tr("Approve payroll") }, { id: "finance" as const, label: tr("Financial report") }] : []),
        ].map((tab) => (
          <button
            key={tab.id}
            className={`tab ${activeTab === tab.id ? "on" : ""}`}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: "8px 16px",
              borderRadius: 10,
              border: "none",
              background: activeTab === tab.id ? "var(--brand-soft)" : "transparent",
              color: activeTab === tab.id ? "var(--brand)" : "var(--muted)",
              fontWeight: activeTab === tab.id ? 700 : 500,
              cursor: "pointer",
              fontSize: 14,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "my" && (
        <>
          {loading ? (
            <p className="muted">{tr("Loading…")}</p>
          ) : !latest ? (
            <Panel>
              <p className="muted" style={{ padding: 16 }}>{tr("You don't have any payslips yet.")}</p>
            </Panel>
          ) : (
            <Panel className="payslip">
              <div className="panel-h">{tr("Latest payslip ·")}{" "}{periodLabel(latest.period)}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginTop: 12 }}>
                <div style={{ padding: "10px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--bg)" }}>
                  <span className="muted" style={{ fontSize: 12, display: "block" }}>{tr("Base salary")}</span>
                  <b style={{ fontSize: 16 }}>{formatVnd(latest.base_salary)}</b>
                </div>
                <div style={{ padding: "10px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--bg)" }}>
                  <span className="muted" style={{ fontSize: 12, display: "block" }}>{tr("Allowances")}</span>
                  <b style={{ fontSize: 16 }}>{formatVnd(latest.allowance)}</b>
                </div>
                <div style={{ padding: "10px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--bg)" }}>
                  <span className="muted" style={{ fontSize: 12, display: "block" }}>{tr("Bonus")}</span>
                  <b style={{ fontSize: 16, color: "var(--ok)" }}>+{formatVnd(latest.bonus)}</b>
                </div>
                <div style={{ padding: "10px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--bg)" }}>
                  <span className="muted" style={{ fontSize: 12, display: "block" }}>{tr("Gross income")}</span>
                  <b style={{ fontSize: 16 }}>{formatVnd(latest.gross)}</b>
                </div>
                <div style={{ padding: "10px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--bg)" }}>
                  <span className="muted" style={{ fontSize: 12, display: "block" }}>{tr("Insurance")}</span>
                  <b style={{ fontSize: 16, color: "var(--danger)" }}>−{formatVnd(latest.insurance_deduction)}</b>
                </div>
                <div style={{ padding: "10px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--bg)" }}>
                  <span className="muted" style={{ fontSize: 12, display: "block" }}>{tr("Income tax")}</span>
                  <b style={{ fontSize: 16, color: "var(--danger)" }}>−{formatVnd(latest.tax_deduction)}</b>
                </div>
                <div style={{ padding: "10px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--bg)" }}>
                  <span className="muted" style={{ fontSize: 12, display: "block" }}>{tr("Other deductions")}</span>
                  <b style={{ fontSize: 16, color: "var(--danger)" }}>−{formatVnd(latest.other_deduction)}</b>
                </div>
                <div style={{ padding: "10px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--bg)" }}>
                  <span className="muted" style={{ fontSize: 12, display: "block" }}>{tr("Working days")}</span>
                  <b style={{ fontSize: 16 }}>{latest.work_days}</b>
                </div>
                <div style={{ padding: "10px 14px", border: "2px solid var(--brand)", borderRadius: 10, background: "var(--brand-soft)", gridColumn: "1 / -1" }}>
                  <span style={{ fontSize: 13, color: "var(--brand)", fontWeight: 600, display: "block" }}>{tr("Net pay")}</span>
                  <b style={{ fontSize: 22, color: "var(--brand)" }}>{formatVnd(latest.net_pay)}</b>
                </div>
              </div>
              {latest.status !== "approved" && (
                <p className="muted" style={{ marginTop: 10, fontSize: 13 }}>
                  {latest.status === "pending" ? tr("Awaiting approval.") : tr("Rejected.")}
                </p>
              )}
            </Panel>
          )}

          {myPayslips.length > 0 && (
            <Panel>
              <div className="panel-h">{tr("My payslip history")}</div>
              <div className="table-wrap">
                <table className="task-table">
                  <thead>
                    <tr>
                      <th>{tr("Period")}</th>
                      <th>{tr("Base")}</th>
                      <th>{tr("Bonus")}</th>
                      <th>{tr("Insurance")}</th>
                      <th>{tr("Tax")}</th>
                      <th>{tr("Net pay")}</th>
                      <th>{tr("Status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myPayslips.map((p) => (
                      <tr key={p.id}>
                        <td>{periodLabel(p.period)}</td>
                        <td>{formatVnd(p.base_salary)}</td>
                        <td style={{ color: "var(--ok)" }}>{formatVnd(p.bonus)}</td>
                        <td style={{ color: "var(--danger)" }}>{formatVnd(p.insurance_deduction)}</td>
                        <td style={{ color: "var(--danger)" }}>{formatVnd(p.tax_deduction)}</td>
                        <td><b>{formatVnd(p.net_pay)}</b></td>
                        <td>{p.status === "approved" ? tr("Approved") : p.status === "pending" ? tr("Pending") : tr("Rejected")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}

      {activeTab === "approve" && isManager && (
        <Panel>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
            <div>
              <div className="panel-h">{tr("Payroll awaiting approval ·")}{" "}{periodLabel(period)}</div>
              <p className="muted" style={{ fontSize: 13 }}>
                {tr("Payslips proposed for this period. A director or manager reviews and approves them.")}
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
              <Button variant="primary" onClick={() => setModalOpen(true)}>{tr("Propose payslip")}</Button>
            </div>
          </div>
          {pendingPayslips.length === 0 ? (
            <p className="muted" style={{ padding: 16 }}>{tr("Nothing to approve for this period.")}</p>
          ) : (
            <div className="table-wrap">
              <table className="task-table">
                <thead>
                  <tr>
                    <th>{tr("Employee")}</th>
                    <th>{tr("Department")}</th>
                    <th>{tr("Base salary")}</th>
                    <th>{tr("Bonus")}</th>
                    <th>{tr("Net pay")}</th>
                    <th>{tr("Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingPayslips.map((p) => (
                    <tr key={p.id}>
                      <td><b>{p.employee_name}</b></td>
                      <td>{p.department || "—"}</td>
                      <td>{formatVnd(p.base_salary)}</td>
                      <td>+{formatVnd(p.bonus)}</td>
                      <td><b>{formatVnd(p.net_pay)}</b></td>
                      <td style={{ display: "flex", gap: 6 }}>
                        <Button size="sm" variant="approve" onClick={() => handleDecide(p, "approved")}>{tr("Approve")}</Button>
                        <Button size="sm" variant="reject" onClick={() => handleDecide(p, "rejected")}>{tr("Reject")}</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <CreatePayslipModal isOpen={modalOpen} onClose={() => setModalOpen(false)} onCreate={handleCreatePayslip} defaultPeriod={period} employees={employees} />
        </Panel>
      )}

      {activeTab === "finance" && isManager && (
        <Panel>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div className="panel-h">{tr("Financial report & payroll cost")}</div>
            <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
          </div>
          {summary ? (
            <>
              <div className="kpi-grid dash-kpi" style={{ marginTop: 12, marginBottom: 16 }}>
                <div className="kpi">
                  <span className="kpi-ico" style={{ background: "rgba(20, 21, 19, .08)", color: "var(--text)" }}><GlyphIcon glyph="💵" /></span>
                  <div className="kpi-meta">
                    <b>{formatVnd(summary.total_net_pay)}</b>
                    <small>{tr("Total payroll")}{" "}{periodLabel(summary.period)} ({summary.payslip_count} {tr("approved payslips)")}</small>
                  </div>
                </div>
                <div className="kpi">
                  <span className="kpi-ico" style={{ background: "rgba(16, 185, 129, 0.15)", color: "#10B981" }}><GlyphIcon glyph="📈" /></span>
                  <div className="kpi-meta">
                    <b>{summary.growth_percent === null ? "—" : `${summary.growth_percent > 0 ? "+" : ""}${summary.growth_percent}%`}</b>
                    <small>{tr("Compared with")}{" "}{periodLabel(summary.previous_period)}</small>
                  </div>
                </div>
              </div>
              <p className="setting-note">
                {tr("Calculated from approved payslips, not estimates.")}
              </p>
            </>
          ) : (
            <p className="muted" style={{ padding: 16 }}>{tr("Loading…")}</p>
          )}
        </Panel>
      )}
    </AppShellPage>
  );
}
