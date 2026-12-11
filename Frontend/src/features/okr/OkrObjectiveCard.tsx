import { tr } from "@/i18n";
import { useState } from "react";
import { Panel } from "../../components/ui/Panel";
import { Chip } from "../../components/ui/Chip";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { Button } from "../../components/ui/Button";
import { colorForDept } from "./deptColor";
import type { ObjectiveItem } from "../../api/okr";

export interface NewKeyResultDraft {
  title: string;
  unit: string;
  start_value: number;
  current_value: number;
  target_value: number;
}

export interface OkrObjectiveCardProps {
  objective: ObjectiveItem;
  onEdit: () => void;
  onDelete: () => void;
  onAddKeyResult: (draft: NewKeyResultDraft) => void | Promise<void>;
  onDeleteKeyResult: (keyResultId: string) => void;
}

export function OkrObjectiveCard({ objective, onEdit, onDelete, onAddKeyResult, onDeleteKeyResult }: OkrObjectiveCardProps) {
  const [addingKr, setAddingKr] = useState(false);
  const [krTitle, setKrTitle] = useState("");
  const [krStart, setKrStart] = useState("0");
  const [krTarget, setKrTarget] = useState("100");
  const [krCurrent, setKrCurrent] = useState("0");
  const [krUnit, setKrUnit] = useState("");
  const [krError, setKrError] = useState<string | null>(null);

  const overall = Math.round(objective.progress_percent);
  const progressColor = overall >= 70 ? "var(--green-700)" : overall >= 30 ? "#F59E0B" : "#EF4444";

  async function handleAddKr() {
    if (!krTitle.trim()) {
      setKrError(tr("Enter a key result."));
      return;
    }
    setKrError(null);
    await onAddKeyResult({
      title: krTitle.trim(),
      unit: krUnit.trim(),
      start_value: Number(krStart) || 0,
      current_value: Number(krCurrent) || 0,
      target_value: Number(krTarget) || 100,
    });
    setKrTitle("");
    setKrStart("0");
    setKrTarget("100");
    setKrCurrent("0");
    setKrUnit("");
    setAddingKr(false);
  }

  return (
    <Panel style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
        <div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4, flexWrap: "wrap" }}>
            {objective.department && <Chip label={objective.department} color={colorForDept(objective.department)} />}
            <span className="muted" style={{ fontSize: 12.5 }}>
              {objective.owner_name || tr("Unassigned")} · {objective.period}
            </span>
          </div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>🎯 {objective.title}</h3>
          {objective.description && <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>{objective.description}</p>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <b style={{ color: progressColor }}>{overall}%</b>
          <Button onClick={onEdit}>✏️</Button>
          <Button variant="reject" onClick={onDelete}>🗑</Button>
        </div>
      </div>

      <ProgressBar progress={overall} color={progressColor} size="big" />

      <div style={{ marginTop: 12 }}>
        {objective.key_results.map((kr) => (
          <div key={kr.id} className="kr-row" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, marginBottom: 4 }}>{kr.title}</div>
              <ProgressBar progress={Math.round(kr.progress_percent)} color="var(--progress)" />
            </div>
            <span className="muted" style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>
              {kr.current_value}/{kr.target_value} {kr.unit}
            </span>
            <button type="button" className="a-btn" onClick={() => onDeleteKeyResult(kr.id)} title={tr("Delete key result")}>
              ✕
            </button>
          </div>
        ))}
      </div>

      {addingKr ? (
        <div style={{ marginTop: 10, padding: 10, border: "1px solid var(--line)", borderRadius: 8 }}>
          <label style={{ display: "block", marginBottom: 8 }}>
            {tr("Key result")}
            <input
              type="text"
              value={krTitle}
              onChange={(e) => {
                setKrTitle(e.target.value);
                if (krError) setKrError(null);
              }}
              placeholder={tr("e.g. Sign 20 new contracts")}
              style={{ borderColor: krError ? "#EF4444" : undefined }}
            />
          </label>
          {krError && <p style={{ color: "#EF4444", fontSize: 12.5, margin: "0 0 8px" }}>{krError}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <label style={{ width: 90 }}>
              {tr("Start")}
              <input type="number" value={krStart} onChange={(e) => setKrStart(e.target.value)} />
            </label>
            <label style={{ width: 90 }}>
              {tr("Target")}
              <input type="number" value={krTarget} onChange={(e) => setKrTarget(e.target.value)} />
            </label>
            <label style={{ width: 90 }}>
              {tr("Current")}
              <input type="number" value={krCurrent} onChange={(e) => setKrCurrent(e.target.value)} />
            </label>
            <label style={{ width: 120 }}>
              {tr("Unit")}
              <input type="text" value={krUnit} onChange={(e) => setKrUnit(e.target.value)} placeholder={tr("contracts, %, VND")} />
            </label>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Button variant="primary" size="sm" onClick={handleAddKr}>{tr("Add")}</Button>
            <Button size="sm" onClick={() => { setAddingKr(false); setKrError(null); }}>{tr("Cancel")}</Button>
          </div>
        </div>
      ) : (
        <Button variant="ghost" size="sm" onClick={() => setAddingKr(true)}>
          {tr("+ Add key result")}
        </Button>
      )}
    </Panel>
  );
}
