import { tr } from "@/i18n";
import { useState, useEffect, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import {
  getFormula,
  saveFormula,
  getLevels,
  createLevel,
  updateLevel,
  deleteLevel,
  recalculateScores,
  type LevelTierItem,
} from "../api/scoring";

export function LevelsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [diffPoints, setDiffPoints] = useState(3);
  const [onTimeBonus, setOnTimeBonus] = useState(5);
  const [autoApplySalary, setAutoApplySalary] = useState(true);
  const [levels, setLevels] = useState<LevelTierItem[]>([]);
  const [recalculating, setRecalculating] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    Promise.all([getFormula(companyId), getLevels(companyId)])
      .then(([formula, lvl]) => {
        setDiffPoints(formula.points_per_effort_unit);
        setOnTimeBonus(formula.on_time_bonus);
        setAutoApplySalary(formula.auto_apply_salary);
        setLevels(lvl);
      })
      .catch(() => showToast(tr("Couldn't load levels"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  function handleSaveFormula(e: FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    saveFormula(companyId, {
      points_per_effort_unit: diffPoints,
      on_time_bonus: onTimeBonus,
      auto_apply_salary: autoApplySalary,
    })
      .then(() => showToast(tr("Scoring formula saved"), "success"))
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't save the formula"), "danger"));
  }

  function handleRecalculate() {
    if (!companyId) return;
    setRecalculating(true);
    recalculateScores(companyId)
      .then((res) => showToast(tr("Recalculated points for {{p0}} employees and applied pay grades", { p0: res.updated }), "success"))
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't recalculate points"), "danger"))
      .finally(() => setRecalculating(false));
  }

  function handleAddLevel() {
    if (!companyId) return;
    const nextLevel = (levels[levels.length - 1]?.level ?? 0) + 1;
    createLevel(companyId, { level: nextLevel, name: tr("Level {{p0}}", { p0: nextLevel }), min_points: 0, base_salary: 0, allowance: 0 })
      .then((tier) => setLevels((prev) => [...prev, tier]))
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't add the level"), "danger"));
  }

  function patchLevel(id: string, patch: Partial<LevelTierItem>) {
    setLevels((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  function handleSaveLevel(lvl: LevelTierItem) {
    updateLevel(lvl.id, {
      name: lvl.name,
      min_points: lvl.min_points,
      base_salary: lvl.base_salary,
      allowance: lvl.allowance,
      benefits: lvl.benefits,
    })
      .then(() => showToast(tr("Saved Lv {{p0}}", { p0: lvl.level }), "success"))
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't save"), "danger"));
  }

  function handleDeleteLevel(lvl: LevelTierItem) {
    deleteLevel(lvl.id)
      .then(() => {
        setLevels((prev) => prev.filter((l) => l.id !== lvl.id));
        showToast(tr("Deleted Lv {{p0}}", { p0: lvl.level }), "default");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't delete"), "danger"));
  }

  return (
    <AppShellPage initialNavId="levels">
      <div className="page-head">
        <h1>{tr("Levels & scoring")}</h1>
        <p className="page-sub">
          {tr("Set how points are scored and the level ladder with pay grades and benefits. Reaching a new level applies its pay grade from the next payroll.")}
        </p>
      </div>

      {loading ? (
        <div style={{ padding: 24, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>{tr("Loading…")}</div>
      ) : (
        <>
          {/* 1. Formula Panel */}
          <Panel>
            <div className="panel-h">{tr("Scoring formula")}</div>
            <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
              {tr("Points per person = Σ (completed task × difficulty × points per unit) + (each on-time task × on-time bonus). Difficulty: Small=1 · Medium=3 · Large=5 · Very large=8 units.")}
            </p>
            <form onSubmit={handleSaveFormula} className="settings-form" style={{ maxWidth: 640 }}>
              <label>
                {tr("Points per difficulty unit")}
                <input type="number" value={diffPoints} onChange={(e) => setDiffPoints(Number(e.target.value))} />
              </label>
              <label>
                {tr("Bonus points per on-time task")}
                <input type="number" value={onTimeBonus} onChange={(e) => setOnTimeBonus(Number(e.target.value))} />
              </label>

              <label style={{ flexDirection: "row", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
                <input type="checkbox" checked={autoApplySalary} onChange={(e) => setAutoApplySalary(e.target.checked)} />
                <span>
                  {tr("Apply")}{" "}<b>{tr("base salary + allowance")}</b> {tr("by level automatically when running payroll")}
                </span>
              </label>

              <Button variant="primary" type="submit" style={{ alignSelf: "flex-start", marginTop: 8 }}>
                {tr("Save formula")}
              </Button>

              <p className="setting-note" style={{ marginTop: 10 }}>
                {tr("Example: one")}{" "}<b>{tr("Large")}</b> {tr("task (5 units) on time, points per unit =")}{" "}{diffPoints} → {5 * diffPoints} + {onTimeBonus} ={" "}
                <b>{5 * diffPoints + onTimeBonus} {tr("points")}</b>.
              </p>
            </form>
          </Panel>

          {/* 2. Level Matrix Panel */}
          <Panel>
            <div className="panel-h">{tr("Level ladder → pay grades & benefits")}</div>
            <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
              {tr("Each level has a points threshold, monthly base salary, allowance and benefits. Reach the threshold and you move up automatically.")}
            </p>

            <div className="table-wrap">
              <table className="task-table">
                <thead>
                  <tr>
                    <th>{tr("Level")}</th>
                    <th>{tr("Level name")}</th>
                    <th>{tr("Points threshold")}</th>
                    <th>{tr("Base salary / month (VND)")}</th>
                    <th>{tr("Allowance (VND)")}</th>
                    <th>{tr("Benefits")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {levels.map((lvl, index) => (
                    <tr key={lvl.id}>
                      <td>
                        <b>Lv {lvl.level}</b>
                      </td>
                      <td>
                        <input
                          type="text"
                          value={lvl.name}
                          onChange={(e) => patchLevel(lvl.id, { name: e.target.value })}
                          style={{ padding: "4px 8px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13 }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={lvl.min_points}
                          onChange={(e) => patchLevel(lvl.id, { min_points: Number(e.target.value) })}
                          style={{ padding: "4px 8px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, width: 90 }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={lvl.base_salary}
                          onChange={(e) => patchLevel(lvl.id, { base_salary: Number(e.target.value) })}
                          style={{ padding: "4px 8px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, width: 120 }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={lvl.allowance}
                          onChange={(e) => patchLevel(lvl.id, { allowance: Number(e.target.value) })}
                          style={{ padding: "4px 8px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, width: 100 }}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={lvl.benefits}
                          onChange={(e) => patchLevel(lvl.id, { benefits: e.target.value })}
                          style={{ padding: "4px 8px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, width: 160 }}
                        />
                      </td>
                      <td style={{ display: "flex", gap: 6 }}>
                        <Button size="sm" variant="ghost" onClick={() => handleSaveLevel(lvl)}>
                          {tr("Save")}
                        </Button>
                        {index > 0 ? (
                          <Button size="sm" variant="ghost" onClick={() => handleDeleteLevel(lvl)}>
                            {tr("Delete")}
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
              <Button variant="ghost" size="sm" onClick={handleAddLevel}>
                {tr("+ Add level")}{" "}{(levels[levels.length - 1]?.level ?? 0) + 1}
              </Button>
              <Button variant="primary" size="sm" onClick={handleRecalculate} disabled={recalculating}>
                {recalculating ? tr("Recalculating…") : tr("Recalculate points and apply pay grades company-wide")}
              </Button>
            </div>
          </Panel>
        </>
      )}
    </AppShellPage>
  );
}
