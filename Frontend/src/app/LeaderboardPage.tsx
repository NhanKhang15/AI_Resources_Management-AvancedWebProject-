import { tr } from "@/i18n";
import { AdjustmentsPanel } from "../features/scoring/AdjustmentsPanel";
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { getAvatarProps } from "../utils/avatar";
import { useAuth } from "../auth/AuthContext";
import { getLeaderboard, getLevels, type LeaderboardEntry, type LevelTierItem } from "../api/scoring";

export function LeaderboardPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const navigate = useNavigate();

  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [levels, setLevels] = useState<LevelTierItem[]>([]);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!companyId) return;
    Promise.all([getLeaderboard(companyId, "all"), getLevels(companyId)])
      .then(([lb, lvl]) => {
        setEntries([...lb].sort((a, b) => b.total_points - a.total_points));
        setLevels(lvl);
      })
      .catch(() => {
        setEntries([]);
        setLevels([]);
      });
  }, [companyId, reloadKey]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) if (e.department) set.add(e.department);
    return Array.from(set).sort();
  }, [entries]);

  const filteredData = entries.filter((e) => departmentFilter === "all" || e.department === departmentFilter);

  const myEntry = employee ? entries.find((e) => e.id === employee.id) : undefined;
  const myRank = myEntry ? entries.indexOf(myEntry) + 1 : 0;

  return (
    <AppShellPage initialNavId="leaderboard">
      <div className="page-head">
        <h1>{tr("Leaderboard")}</h1>
        <p className="page-sub">
          {tr("Points and levels across the company. Points = completed tasks (by difficulty) + on-time bonus, using the formula management sets.")}
        </p>
      </div>

      {/* KPI Header Grid */}
      <div className="kpi-grid dash-kpi" style={{ marginBottom: 14 }}>
        <div className="kpi">
          <span className="kpi-ico" style={{ background: "rgba(245, 158, 11, 0.15)", color: "#F59E0B" }}>
            🥇
          </span>
          <div className="kpi-meta">
            <b>{myRank ? `#${myRank}` : "—"}</b>
            <small>{tr("My rank")}</small>
          </div>
        </div>
        <div className="kpi">
          <span className="kpi-ico" style={{ background: "rgba(20, 21, 19, .08)", color: "var(--text)" }}>
            ⭐
          </span>
          <div className="kpi-meta">
            <b>{myEntry?.total_points ?? 0}</b>
            <small>{tr("My points · Level")}{" "}{myEntry?.level ?? 1}</small>
          </div>
        </div>
        <div className="kpi">
          <span className="kpi-ico" style={{ background: "rgba(16, 185, 129, 0.15)", color: "#10B981" }}>
            👥
          </span>
          <div className="kpi-meta">
            <b>{entries.length}</b>
            <small>{tr("Participants")}</small>
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <form className="filters" style={{ margin: "0 0 12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 13, fontWeight: 500 }}>
          {tr("Department")}
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            style={{ borderRadius: 10, border: "1px solid var(--line)", padding: "6px 12px", fontSize: 14 }}
          >
            <option value="all">{tr("All")}</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </label>
        <Button variant="ghost" size="sm" onClick={() => navigate("/levels")}>
          {tr("Levels & formula")}
        </Button>
      </form>

      {/* Panel 1: Leaderboard Table */}
      <Panel>
        <div className="panel-h">{tr("Ranking by points")}</div>
        <div className="table-wrap">
          <table className="task-table">
            <thead>
              <tr>
                <th style={{ width: 60 }}>{tr("Rank")}</th>
                <th>{tr("Employee")}</th>
                <th>{tr("Department")}</th>
                <th>{tr("Level")}</th>
                <th>{tr("Points")}</th>
                <th>★</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.map((user) => {
                const { initials, backgroundColor } = getAvatarProps(user);
                const rank = entries.indexOf(user) + 1;
                const rankBadge = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `#${rank}`;
                const isCurrentUser = employee?.id === user.id;

                return (
                  <tr key={user.id} style={isCurrentUser ? { background: "rgba(20, 21, 19, .08)" } : undefined}>
                    <td>
                      <b>{rankBadge}</b>
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span
                          className="mini-ava"
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: "50%",
                            background: backgroundColor,
                            color: "#fff",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 11,
                            fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          {initials}
                        </span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>
                            {user.full_name} {isCurrentUser && <span className="alert-tag alert-soft" style={{ marginLeft: 4 }}>{tr("You")}</span>}
                          </div>
                          <small className="muted" style={{ display: "block", fontSize: 11.5 }}>
                            {user.position_title || tr("Specialist")}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="dept-tag">{user.department || tr("Unassigned")}</span>
                    </td>
                    <td>
                      <b>Lv {user.level}</b> <small className="muted">{user.level_title}</small>
                    </td>
                    <td>
                      <b>{user.total_points}</b>
                    </td>
                    <td>{user.rating.toFixed(1)}</td>
                  </tr>
                );
              })}
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted" style={{ textAlign: "center", padding: 16 }}>
                    {tr("No data yet.")}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Panel 2: Level & Benefits Matrix */}
      <Panel style={{ marginTop: 18 }}>
        <div className="panel-h">{tr("Level ladder & benefits")}</div>
        <div className="table-wrap">
          <table className="task-table">
            <thead>
              <tr>
                <th>{tr("Level")}</th>
                <th>{tr("Level name")}</th>
                <th>{tr("Points threshold")}</th>
                <th>{tr("Base salary / month")}</th>
                <th>{tr("Allowance")}</th>
                <th>{tr("Benefits")}</th>
              </tr>
            </thead>
            <tbody>
              {levels.map((m) => (
                <tr key={m.id} style={m.level === levels.length ? { background: "rgba(16, 185, 129, 0.06)" } : undefined}>
                  <td>
                    <b>Lv {m.level}</b>
                  </td>
                  <td>{m.name}</td>
                  <td>{m.min_points.toLocaleString("en-US")} {tr("points")}</td>
                  <td>
                    <b>{(m.base_salary / 1_000_000).toLocaleString("en-US")}{tr("M VND")}</b>
                  </td>
                  <td>{m.allowance ? `${(m.allowance / 1_000).toLocaleString("en-GB")}k` : "0"}</td>
                  <td className="muted">{m.benefits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="setting-note" style={{ marginTop: 10 }}>
          {tr("Moving up a level automatically applies its")}{" "}<b>{tr("base salary, allowance and benefits")}</b> {tr("(as set in")}{" "}
          <a href="/levels" onClick={(e) => { e.preventDefault(); navigate("/levels"); }}>
            {tr("Levels & formula")}
          </a>
          ).
        </p>
      </Panel>

      {companyId && (
        <AdjustmentsPanel
          companyId={companyId}
          people={entries}
          myId={employee?.id ?? null}
          onChanged={() => setReloadKey((k) => k + 1)}
        />
      )}
    </AppShellPage>
  );
}
