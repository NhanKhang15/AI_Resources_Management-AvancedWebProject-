import { tr } from "@/i18n";
import { useState } from "react";
import { Panel } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import type { FlatTask } from "../../api/tasks";

export interface ManualLogFormProps {
  tasks: FlatTask[];
  onSubmit: (taskId: string, minutes: number, date: string, note: string) => void;
}

export function ManualLogForm({ tasks, onSubmit }: ManualLogFormProps) {
  const [taskId, setTaskId] = useState("");
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(30);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit() {
    if (!taskId) {
      setError(tr("Choose a task before logging time."));
      return;
    }
    if (hours * 60 + minutes <= 0) {
      setError(tr("Enter a duration greater than 0."));
      return;
    }
    setError(null);
    onSubmit(taskId, hours * 60 + minutes, date, note.trim());
    setNote("");
  }

  return (
    <Panel title={tr("Log time manually")} style={{ flex: 1, minWidth: 300 }}>
      <form className="settings-form" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <label>
          {tr("Task")}
          <select
            value={taskId}
            onChange={(e) => {
              setTaskId(e.target.value);
              if (error) setError(null);
            }}
          >
            <option value="">{tr("— Choose a task —")}</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ flex: 1, minWidth: 90 }}>
            {tr("Hours")}
            <input type="number" min={0} max={24} value={hours} onChange={(e) => setHours(Number(e.target.value))} />
          </label>
          <label style={{ flex: 1, minWidth: 90 }}>
            {tr("Minutes")}
            <input type="number" min={0} max={59} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
          </label>
          <label style={{ flex: 1, minWidth: 140 }}>
            {tr("Date")}
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <label>
          {tr("Note")}
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("What did you work on…")} />
        </label>
        {error && <p style={{ color: "#EF4444", fontSize: 13, margin: 0 }}>{error}</p>}
        <Button variant="primary" type="submit">
          {tr("Log time")}
        </Button>
      </form>
    </Panel>
  );
}
