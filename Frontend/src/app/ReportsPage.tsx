import { useEffect, useState } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getWorkReport, sendWorkReport, downloadWorkReportDocx, type ReportPeriod, type WorkReport } from "../api/reports";

const PERIOD_LABEL: Record<ReportPeriod, string> = { today: "Hôm nay", week: "Tuần này", month: "Tháng này" };

function formatDMY(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function ReportsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();
  const [period, setPeriod] = useState<ReportPeriod>("week");
  const [report, setReport] = useState<WorkReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    getWorkReport(companyId, period)
      .then(setReport)
      .catch(() => showToast("Không tải được báo cáo", "danger"))
      .finally(() => setLoading(false));
  }, [companyId, period, showToast]);

  async function handleSend() {
    if (!companyId) return;
    setSending(true);
    try {
      await sendWorkReport(companyId, period);
      showToast("Đã gửi báo cáo cho Sếp trong hệ thống", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gửi báo cáo thất bại", "danger");
    } finally {
      setSending(false);
    }
  }

  async function handleExportDocx() {
    if (!companyId) return;
    setExporting(true);
    try {
      await downloadWorkReportDocx(companyId, period);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Tải file Word thất bại", "danger");
    } finally {
      setExporting(false);
    }
  }

  const today = new Date();

  return (
    <AppShellPage initialNavId="reports">
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Báo cáo công việc</h1>
          <p className="page-sub">
            Người lập: {employee?.full_name || "—"} · {today.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })} · Kỳ: {PERIOD_LABEL[period]}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Button size="sm" variant="ghost" onClick={handleExportDocx} disabled={exporting}>
            {exporting ? "⏳ Đang tải..." : "📘 Tải file Word"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => window.print()}>
            🖨️ In / PDF
          </Button>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8 }}>
          {(["today", "week", "month"] as ReportPeriod[]).map((p) => (
            <Button key={p} size="sm" variant={period === p ? "primary" : "ghost"} onClick={() => setPeriod(p)}>
              {PERIOD_LABEL[p]}
            </Button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Button size="sm" variant="primary" onClick={handleSend} disabled={sending}>
            {sending ? "Đang gửi..." : "📢 Gửi Sếp trong hệ thống"}
          </Button>
        </div>
      </div>

      {loading || !report ? (
        <p className="muted">Đang tải...</p>
      ) : (
        <>
          <div className="kpi-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 16 }}>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(16,185,129,0.12)", color: "#10B981" }}>✅</span>
              <div className="kpi-meta"><b>{report.completed_in_period}/{report.total_in_period}</b><small>Hoàn thành</small></div>
            </div>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(79,110,247,0.12)", color: "#4F6EF7" }}>🔧</span>
              <div className="kpi-meta"><b>{report.in_progress}</b><small>Đang làm</small></div>
            </div>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444" }}>⏰</span>
              <div className="kpi-meta"><b>{report.overdue_count}</b><small>Trễ hạn</small></div>
            </div>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(245,158,11,0.12)", color: "#F59E0B" }}>📁</span>
              <div className="kpi-meta"><b>{report.project_count}</b><small>Dự án</small></div>
            </div>
          </div>

          <Panel style={{ border: "1px solid rgba(239,68,68,0.3)" }}>
            <div className="panel-h" style={{ color: "var(--danger)" }}>⚠️ Công việc trễ hạn ({report.overdue_count})</div>
            {report.overdue_tasks.length === 0 ? (
              <p className="muted" style={{ fontSize: 13 }}>Không có việc nào trễ hạn 🎉</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {report.overdue_tasks.map((t) => (
                  <div key={t.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, padding: "6px 0", borderBottom: "1px solid var(--line-2)" }}>
                    <span><b>• {t.name}</b> {t.project_name && <small className="muted">({t.project_name})</small>}</span>
                    {t.due_date && <span className="alert-tag" style={{ background: "#FEE2E2", color: "#991B1B", fontSize: 11 }}>{formatDMY(t.due_date)}</span>}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </>
      )}
    </AppShellPage>
  );
}
