import { Panel } from "../../components/ui/Panel";
import { ProgressBar } from "../../components/ui/ProgressBar";
import type { FlatTask } from "../../api/tasks";
import type { TimeLogItem } from "../../api/timeTracking";

export interface TaskEstimateTableProps {
  tasks: FlatTask[];
  logs: TimeLogItem[];
  onChangeEstimate: (taskId: string, hours: number | null) => void;
}

export function TaskEstimateTable({ tasks, logs, onChangeEstimate }: TaskEstimateTableProps) {
  if (tasks.length === 0) {
    return (
      <Panel title="🎯 Việc của tôi — ước lượng vs thực tế">
        <p className="muted">Không có task đang mở.</p>
      </Panel>
    );
  }

  return (
    <Panel title="🎯 Việc của tôi — ước lượng vs thực tế">
      <table className="tbl">
        <thead>
          <tr>
            <th style={{ textAlign: "left" }}>Task</th>
            <th>Ước lượng (h)</th>
            <th>Đã log</th>
            <th style={{ width: 180 }}>Tiến độ giờ</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const loggedMinutes = logs.filter((l) => l.task_id === task.id).reduce((sum, l) => sum + l.minutes, 0);
            const loggedH = Math.floor(loggedMinutes / 60);
            const loggedM = loggedMinutes % 60;
            const pct = task.estimate_hours ? Math.min(100, Math.round((loggedMinutes / 60 / task.estimate_hours) * 100)) : null;
            return (
              <tr key={task.id}>
                <td style={{ textAlign: "left" }}>{task.name}</td>
                <td style={{ textAlign: "center" }}>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    value={task.estimate_hours ?? ""}
                    placeholder="—"
                    onChange={(e) => onChangeEstimate(task.id, e.target.value === "" ? null : Number(e.target.value))}
                    style={{ width: 70, padding: "4px 6px", border: "1px solid var(--line)", borderRadius: 7, textAlign: "center" }}
                  />
                </td>
                <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                  {loggedH}h{loggedM}m
                </td>
                <td>
                  {pct === null ? (
                    <span className="muted" style={{ fontSize: 12 }}>Chưa ước lượng</span>
                  ) : (
                    <ProgressBar progress={pct} color={pct >= 100 ? "#EF4444" : "var(--brand)"} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}
