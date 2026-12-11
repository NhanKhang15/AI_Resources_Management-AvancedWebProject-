import { tr } from "@/i18n";
import { Panel } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import type { TimeLogItem } from "../../api/timeTracking";

export interface WeekSummaryPanelProps {
  weekLabel: string;
  logs: TimeLogItem[];
  onPrevWeek: () => void;
  onThisWeek: () => void;
  onNextWeek: () => void;
}

function formatDateVi(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function WeekSummaryPanel({ weekLabel, logs, onPrevWeek, onThisWeek, onNextWeek }: WeekSummaryPanelProps) {
  const totalMinutes = logs.reduce((sum, l) => sum + l.minutes, 0);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;

  return (
    <Panel style={{ flex: 1.2, minWidth: 320 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontWeight: 700 }}>📅 {weekLabel}</span>
        <span style={{ display: "flex", gap: 6 }}>
          <Button variant="ghost" size="sm" onClick={onPrevWeek}>←</Button>
          <Button variant="ghost" size="sm" onClick={onThisWeek}>{tr("This week")}</Button>
          <Button variant="ghost" size="sm" onClick={onNextWeek}>→</Button>
        </span>
      </div>
      <div style={{ fontSize: 22, fontWeight: 800, color: "var(--green-700)", margin: "2px 0 8px" }}>
        {h}h{m > 0 ? ` ${m}m` : ""} <span className="muted" style={{ fontSize: 13, fontWeight: 400 }}>{tr("this week")}</span>
      </div>
      {logs.length === 0 ? (
        <p className="muted" style={{ fontSize: 13 }}>{tr("No time logged this week.")}</p>
      ) : (
        logs.map((l) => (
          <div key={l.id} className="dash-row">
            <div className="dash-row-title">{l.task_name}{l.note ? ` — ${l.note}` : ""}</div>
            <span className="muted" style={{ fontSize: 12.5 }}>{formatDateVi(l.log_date)}</span>
            <b style={{ fontSize: 13 }}>{Math.floor(l.minutes / 60)}h{l.minutes % 60}m</b>
          </div>
        ))
      )}
    </Panel>
  );
}
