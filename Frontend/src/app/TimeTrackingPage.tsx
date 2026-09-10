import { useEffect, useMemo, useState } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { TimerPanel } from "../features/time/TimerPanel";
import { ManualLogForm } from "../features/time/ManualLogForm";
import { WeekSummaryPanel } from "../features/time/WeekSummaryPanel";
import { TaskEstimateTable } from "../features/time/TaskEstimateTable";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getTasksList, updateTask, type FlatTask } from "../api/tasks";
import { getTimeLogs, createTimeLog, type TimeLogItem } from "../api/timeTracking";

function startOfWeek(offsetWeeks: number): Date {
  const now = new Date();
  const day = now.getDay() || 7; // Chủ nhật (0) -> 7, để tuần bắt đầu Thứ Hai
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() - day + 1 + offsetWeeks * 7);
  return monday;
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function formatDMY(d: Date): string {
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

export function TimeTrackingPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [tasks, setTasks] = useState<FlatTask[]>([]);
  const [logs, setLogs] = useState<TimeLogItem[]>([]);
  const [weekOffset, setWeekOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  const weekStart = startOfWeek(weekOffset);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const weekLabel = `Tuần ${formatDMY(weekStart)} – ${formatDMY(weekEnd)}`;
  const weekStartIso = toIsoDate(weekStart);
  const weekEndIso = toIsoDate(weekEnd);

  const weekLogs = useMemo(
    () => logs.filter((l) => l.log_date >= weekStartIso && l.log_date <= weekEndIso),
    [logs, weekStartIso, weekEndIso]
  );

  useEffect(() => {
    if (!companyId) return;
    getTasksList("mine", { company_id: companyId, limit: 100 })
      .then((res) => setTasks(res.results.filter((t) => !t.completed)))
      .catch(() => showToast("Không tải được danh sách task", "danger"));
  }, [companyId, showToast]);

  useEffect(() => {
    getTimeLogs()
      .then(setLogs)
      .catch(() => showToast("Không tải được nhật ký công", "danger"))
      .finally(() => setLoading(false));
  }, [showToast]);

  async function addLog(taskId: string, minutes: number, date: string, note: string) {
    try {
      const log = await createTimeLog({ task_id: taskId, minutes, log_date: date, note: note || undefined });
      setLogs((prev) => [log, ...prev]);
      showToast("Đã lưu công", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Lưu công thất bại", "danger");
    }
  }

  async function handleChangeEstimate(taskId: string, hours: number | null) {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, estimate_hours: hours } : t)));
    try {
      await updateTask(taskId, { estimate_hours: hours });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Cập nhật ước lượng thất bại", "danger");
    }
  }

  return (
    <AppShellPage initialNavId="time">
      <div className="page-head">
        <h1>⏱️ Chấm giờ &amp; ước lượng</h1>
        <p className="page-sub">Bấm giờ khi làm việc, hoặc log công thủ công. Theo dõi thời gian thực tế so với ước lượng của từng task.</p>
      </div>

      <TimerPanel tasks={tasks} onStop={(taskId, minutes) => addLog(taskId, minutes, toIsoDate(new Date()), "Bấm giờ tự động")} />

      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start", marginTop: 16 }}>
        <ManualLogForm tasks={tasks} onSubmit={addLog} />
        {loading ? (
          <p className="muted">Đang tải...</p>
        ) : (
          <WeekSummaryPanel
            weekLabel={weekLabel}
            logs={weekLogs}
            onPrevWeek={() => setWeekOffset((i) => i - 1)}
            onThisWeek={() => setWeekOffset(0)}
            onNextWeek={() => setWeekOffset((i) => i + 1)}
          />
        )}
      </div>

      <div style={{ marginTop: 16 }}>
        <TaskEstimateTable tasks={tasks} logs={logs} onChangeEstimate={handleChangeEstimate} />
      </div>
    </AppShellPage>
  );
}
