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
      setError("Vui lòng chọn task trước khi lưu công.");
      return;
    }
    if (hours * 60 + minutes <= 0) {
      setError("Vui lòng nhập thời lượng lớn hơn 0.");
      return;
    }
    setError(null);
    onSubmit(taskId, hours * 60 + minutes, date, note.trim());
    setNote("");
  }

  return (
    <Panel title="✍️ Log công thủ công" style={{ flex: 1, minWidth: 300 }}>
      <form className="settings-form" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <label>
          Task
          <select
            value={taskId}
            onChange={(e) => {
              setTaskId(e.target.value);
              if (error) setError(null);
            }}
          >
            <option value="">— Chọn task —</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ flex: 1, minWidth: 90 }}>
            Giờ
            <input type="number" min={0} max={24} value={hours} onChange={(e) => setHours(Number(e.target.value))} />
          </label>
          <label style={{ flex: 1, minWidth: 90 }}>
            Phút
            <input type="number" min={0} max={59} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
          </label>
          <label style={{ flex: 1, minWidth: 140 }}>
            Ngày
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <label>
          Ghi chú
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Làm gì trong thời gian này…" />
        </label>
        {error && <p style={{ color: "#EF4444", fontSize: 13, margin: 0 }}>{error}</p>}
        <Button variant="primary" type="submit">
          ➕ Lưu công
        </Button>
      </form>
    </Panel>
  );
}
