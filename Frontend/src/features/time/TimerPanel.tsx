import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { Panel } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import type { FlatTask } from "../../api/tasks";

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

/**
 * TimerPanel
 * Đồng hồ bấm giờ cho task đang chọn (task thật của tôi) — start/stop, log
 * phút khi dừng.
 * CSS gốc tham chiếu: .panel (id=timerBox)
 */
export interface TimerPanelProps {
  tasks: FlatTask[];
  onStop: (taskId: string, minutes: number) => void;
}

export function TimerPanel({ tasks, onStop }: TimerPanelProps) {
  const [taskId, setTaskId] = useState("");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  function handleStart() {
    if (!taskId) return;
    setElapsed(0);
    setRunning(true);
  }

  function handleStop() {
    setRunning(false);
    const minutes = Math.max(1, Math.round(elapsed / 60));
    onStop(taskId, minutes);
    setElapsed(0);
  }

  return (
    <Panel title={tr("Timer")} style={{ border: "2px solid var(--line)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <select
          value={taskId}
          onChange={(e) => setTaskId(e.target.value)}
          disabled={running}
          style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 8, minWidth: 260 }}
        >
          <option value="">{tr("— Choose what you're working on —")}</option>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        {running && (
          <span style={{ fontSize: 20, fontWeight: 700, color: "var(--brand)", fontVariantNumeric: "tabular-nums" }}>
            {formatElapsed(elapsed)}
          </span>
        )}

        {running ? (
          <Button variant="reject" onClick={handleStop}>
            {tr("Stop & log time")}
          </Button>
        ) : (
          <Button variant="primary" onClick={handleStart} disabled={!taskId}>
            {tr("Start timer")}
          </Button>
        )}
      </div>
      {tasks.length === 0 && (
        <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
          {tr("You don't have any open tasks. Create or pick one up on the Tasks page.")}
        </p>
      )}
    </Panel>
  );
}
