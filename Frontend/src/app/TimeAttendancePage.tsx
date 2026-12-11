import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getTodayAttendance, checkIn, checkOut, getAttendanceHistory, type AttendanceRecordItem } from "../api/attendance";

function currentMonthLabel(): string {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
}

function formatTime(iso: string | null): string {
  if (!iso) return "--:--";
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function formatDateVi(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function TimeAttendancePage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [today, setToday] = useState<AttendanceRecordItem | null>(null);
  const [history, setHistory] = useState<AttendanceRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([getTodayAttendance(), getAttendanceHistory()])
      .then(([t, h]) => {
        setToday(t);
        setHistory(h);
      })
      .catch(() => showToast(tr("Couldn't load attendance"), "danger"))
      .finally(() => setLoading(false));
  }, [showToast]);

  async function handleCheckIn() {
    if (!companyId) return;
    setBusy(true);
    try {
      const record = await checkIn(companyId);
      setToday(record);
      setHistory((prev) => [record, ...prev]);
      showToast(tr("Clocked in at {{p0}}", { p0: formatTime(record.check_in_at) }), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't clock in or out"), "danger");
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckOut() {
    setBusy(true);
    try {
      const record = await checkOut();
      setToday(record);
      setHistory((prev) => prev.map((r) => (r.id === record.id ? record : r)));
      showToast(tr("Clocked out"), "default");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't clock in or out"), "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShellPage initialNavId="time-attendance">
      <div className="page-head">
        <h1>{tr("Attendance")}</h1>
        <p className="page-sub">{tr("Clock in and out and see your daily attendance.")}</p>
      </div>

      <Panel>
        <div className="panel-h">{tr("Today")}</div>
        <div style={{ textAlign: "center", padding: "24px 0" }}>
          <div style={{ fontSize: 36, fontWeight: 800, marginBottom: 8, color: "var(--brand)" }}>
            {loading ? "--:--" : formatTime(today?.check_in_at ?? null)}
          </div>
          {!loading && today?.check_out_at ? (
            <p className="muted" style={{ fontSize: 13 }}>{tr("You're done for today. Clocked out at")}{" "}{formatTime(today.check_out_at)}.</p>
          ) : (
            <Button
              variant={today?.check_in_at ? "reject" : "primary"}
              size="lg"
              onClick={today?.check_in_at ? handleCheckOut : handleCheckIn}
              disabled={busy || loading}
            >
              {today?.check_in_at ? tr("Clock out") : tr("Clock in")}
            </Button>
          )}
        </div>
      </Panel>

      <Panel>
        <div className="panel-h">{tr("Attendance for")}{" "}{currentMonthLabel()}</div>
        <div className="table-wrap">
          <table className="task-table">
            <thead>
              <tr>
                <th>{tr("Date")}</th>
                <th>{tr("In")}</th>
                <th>{tr("Out")}</th>
                <th>{tr("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="muted" style={{ textAlign: "center", padding: 16 }}>{tr("Loading…")}</td></tr>
              ) : history.length === 0 ? (
                <tr><td colSpan={4} className="muted" style={{ textAlign: "center", padding: 16 }}>{tr("No records yet.")}</td></tr>
              ) : (
                history.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDateVi(r.work_date)}</td>
                    <td>{formatTime(r.check_in_at)}</td>
                    <td>{formatTime(r.check_out_at)}</td>
                    <td>
                      <span className={`alert-tag ${r.status === "late" ? "" : "alert-soft"}`} style={r.status === "late" ? { background: "var(--tint-red)", color: "var(--on-tint-red)" } : undefined}>
                        {r.status_label}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </AppShellPage>
  );
}
