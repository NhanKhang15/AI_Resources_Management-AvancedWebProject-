import { tr } from "@/i18n";
import { useEffect, useState, type FormEvent } from "react";
import { Panel } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";
import { createAdjustment, getAdjustments, type LeaderboardEntry, type PointAdjustmentItem } from "../../api/scoring";

/**
 * AdjustmentsPanel
 * Rewards and penalties: managers give points with a reason (counted into points,
 * level and rank); everyone sees the history they are allowed to see.
 */
export function AdjustmentsPanel({
  companyId,
  people,
  myId,
  onChanged,
}: {
  companyId: string;
  people: LeaderboardEntry[];
  myId: string | null;
  onChanged: () => void;
}) {
  const { showToast } = useToast();
  const [canManage, setCanManage] = useState(false);
  const [items, setItems] = useState<PointAdjustmentItem[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [kind, setKind] = useState<"reward" | "penalty">("reward");
  const [points, setPoints] = useState("50");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  function load() {
    getAdjustments(companyId)
      .then((res) => {
        setCanManage(res.can_manage);
        setItems(res.items);
      })
      .catch(() => {});
  }

  useEffect(load, [companyId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!employeeId) {
      showToast(tr("Choose an employee"), "default");
      return;
    }
    const n = Number(points);
    if (!Number.isFinite(n) || n <= 0) {
      showToast(tr("Points must be greater than 0"), "default");
      return;
    }
    if (!reason.trim()) {
      showToast(tr("Add a reason"), "default");
      return;
    }
    setSaving(true);
    try {
      await createAdjustment({ company_id: companyId, employee_id: employeeId, kind, points: Math.round(n), reason: reason.trim() });
      showToast(kind === "reward" ? tr("Reward given") : tr("Penalty recorded"), "success");
      setReason("");
      load();
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't save"), "danger");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel style={{ marginTop: 18 }}>
      <div className="panel-h">{tr("Rewards & penalties")}</div>
      <p className="panel-sub">
        {canManage
          ? tr("Reward good work or record a penalty. Points count toward the person's level and rank.")
          : tr("Rewards and penalties you have received from your managers.")}
      </p>

      {canManage && (
        <form className="adj-form" onSubmit={submit}>
          <label>
            {tr("Employee")}
            <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="">{tr("— Choose an employee —")}</option>
              {people
                .filter((p) => p.id !== myId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
            </select>
          </label>
          <div className="adj-kind" role="radiogroup" aria-label={tr("Type")}>
            <span className="adj-label">{tr("Type")}</span>
            <div className="seg">
              <button type="button" role="radio" aria-checked={kind === "reward"} className="seg-opt" onClick={() => setKind("reward")}>
                {tr("Reward")}
              </button>
              <button type="button" role="radio" aria-checked={kind === "penalty"} className="seg-opt" onClick={() => setKind("penalty")}>
                {tr("Penalty")}
              </button>
            </div>
          </div>
          <label>
            {tr("Points")}
            <input type="number" min={1} max={10000} value={points} onChange={(e) => setPoints(e.target.value)} style={{ width: 110 }} />
          </label>
          <label className="adj-reason">
            {tr("Reason")}
            <input type="text" maxLength={200} placeholder={tr("e.g. Finished the CRM release a week early")} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <Button variant="primary" type="submit" disabled={saving}>
            {saving ? tr("Saving…") : kind === "reward" ? tr("Give reward") : tr("Record penalty")}
          </Button>
        </form>
      )}

      {items.length === 0 ? (
        <p className="muted" style={{ fontSize: 13.5, margin: "8px 0 0" }}>
          {tr("No rewards or penalties yet.")}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>{tr("Date")}</th>
                <th>{tr("Employee")}</th>
                <th>{tr("Reason")}</th>
                <th>{tr("By")}</th>
                <th style={{ textAlign: "right" }}>{tr("Points")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id}>
                  <td>{new Date(a.created_at).toLocaleDateString("en-GB")}</td>
                  <td>{a.employee_name}</td>
                  <td>{a.reason}</td>
                  <td className="muted">{a.created_by_name ?? "—"}</td>
                  <td style={{ textAlign: "right", fontWeight: 700, color: a.kind === "reward" ? "var(--on-tint-green)" : "var(--on-tint-red)" }}>
                    {a.kind === "reward" ? "+" : "−"}
                    {a.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
