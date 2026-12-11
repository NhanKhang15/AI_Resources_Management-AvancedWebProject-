import { tr } from "@/i18n";
import { GlyphIcon } from "../components/ui/GlyphIcon";
import { useEffect, useState } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../components/ui/Toast";
import { getStatisticsOverview, type StatisticsOverview } from "../api/statistics";
import { getLeaderboard, type LeaderboardEntry } from "../api/scoring";

export function StatisticsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [overview, setOverview] = useState<StatisticsOverview | null>(null);
  const [topContribs, setTopContribs] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId) return;
    Promise.all([getStatisticsOverview(companyId), getLeaderboard(companyId, "all")])
      .then(([ov, board]) => {
        setOverview(ov);
        setTopContribs(board.slice(0, 5));
      })
      .catch(() => showToast(tr("Couldn't load statistics"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  const maxDeptCount = overview ? Math.max(1, ...overview.department_distribution.map((d) => d.count)) : 1;
  const progressPct = overview && overview.task_total ? Math.round((overview.task_completed / overview.task_total) * 100) : 0;

  return (
    <AppShellPage initialNavId="statistics">
      <div className="page-head">
        <h1>{tr("Statistics")}</h1>
        <p className="page-sub">{tr("The whole organisation at a glance.")}</p>
      </div>

      {loading || !overview ? (
        <p className="muted">{tr("Loading…")}</p>
      ) : (
        <>
          <div className="kpi-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 16 }}>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(20, 21, 19, .08)", color: "var(--text)" }}><GlyphIcon glyph="👥" /></span>
              <div className="kpi-meta"><b>{overview.employee_count}</b><small>{tr("People")}</small></div>
            </div>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(16,185,129,0.12)", color: "#10B981" }}><GlyphIcon glyph="🏢" /></span>
              <div className="kpi-meta"><b>{overview.department_count}</b><small>{tr("Departments")}</small></div>
            </div>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(245,158,11,0.12)", color: "#F59E0B" }}><GlyphIcon glyph="📂" /></span>
              <div className="kpi-meta"><b>{overview.project_count}</b><small>{tr("Projects")}</small></div>
            </div>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(16,185,129,0.12)", color: "#10B981" }}><GlyphIcon glyph="✅" /></span>
              <div className="kpi-meta"><b>{overview.task_completed}/{overview.task_total}</b><small>{tr("Tasks done")}</small></div>
            </div>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444" }}><GlyphIcon glyph="⏰" /></span>
              <div className="kpi-meta"><b>{overview.task_overdue}</b><small>{tr("Overdue tasks")}</small></div>
            </div>
            <div className="kpi">
              <span className="kpi-ico" style={{ background: "rgba(245,158,11,0.12)", color: "#F59E0B" }}><GlyphIcon glyph="✋" /></span>
              <div className="kpi-meta"><b>{overview.proposals_pending}</b><small>{tr("Awaiting approval")}</small></div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, marginBottom: 16 }}>
            <Panel>
              <div className="panel-h">{tr("Task progress")}</div>
              <div style={{ textAlign: "center", padding: "20px 0" }}>
                <div style={{ width: 110, height: 110, borderRadius: "50%", border: "10px solid var(--brand)", margin: "0 auto", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 26, color: "var(--brand)" }}>
                  {progressPct}%
                </div>
                <div style={{ marginTop: 14, display: "flex", justifyContent: "center", gap: 16, fontSize: 13 }}>
                  <span>{tr("Done (")}{overview.task_completed})</span>
                  <span>{tr("In progress (")}{overview.task_total - overview.task_completed - overview.task_overdue})</span>
                  <span>{tr("Overdue (")}{overview.task_overdue})</span>
                </div>
              </div>
            </Panel>

            <Panel>
              <div className="panel-h">{tr("People by department")}</div>
              {overview.department_distribution.length === 0 ? (
                <p className="muted" style={{ fontSize: 13 }}>{tr("No data yet.")}</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {overview.department_distribution.map((d) => (
                    <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
                      <span style={{ width: 100, flexShrink: 0 }}>{d.name}</span>
                      <div style={{ flex: 1, height: 8, background: "var(--line)", borderRadius: 99 }}>
                        <div style={{ width: `${(d.count / maxDeptCount) * 100}%`, height: "100%", background: "var(--brand)", borderRadius: 99 }} />
                      </div>
                      <b style={{ width: 24, textAlign: "right" }}>{d.count}</b>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <Panel>
            <div className="panel-h">{tr("Top contributors")}</div>
            {topContribs.length === 0 ? (
              <p className="muted" style={{ fontSize: 13 }}>{tr("No data yet.")}</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {topContribs.map((item, i) => (
                  <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--bg)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <b style={{ color: "var(--brand)", fontSize: 15 }}>#{i + 1}</b>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{item.full_name}</div>
                        <small className="muted">{item.position_title || item.department || "—"}</small>
                      </div>
                    </div>
                    <b>{item.total_points} {tr("points · ★")}{" "}{item.rating.toFixed(1)}</b>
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
