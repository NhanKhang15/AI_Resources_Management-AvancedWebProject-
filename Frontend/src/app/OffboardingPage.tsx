import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getEmployees, type EmployeeListItem } from "../api/employees";
import { getOffboardingRecords, processOffboarding, type OffboardingRecordItem, type OffboardingKind } from "../api/offboarding";

export function OffboardingPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
  const [history, setHistory] = useState<OffboardingRecordItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [leavingUserId, setLeavingUserId] = useState("");
  const [recipientId, setRecipientId] = useState("");
  const [kind, setKind] = useState<OffboardingKind>("resignation");
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [handoverNote, setHandoverNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    Promise.all([getEmployees(companyId, { compact: true }), getOffboardingRecords(companyId)])
      .then(([emps, records]) => {
        setEmployees(emps);
        setHistory(records);
      })
      .catch(() => showToast("Không tải được dữ liệu", "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  async function handleProcessOffboarding(e: FormEvent) {
    e.preventDefault();
    if (!companyId || !leavingUserId || !recipientId) {
      showToast("Vui lòng chọn nhân viên nghỉ và người nhận bàn giao", "default");
      return;
    }
    setSubmitting(true);
    try {
      const record = await processOffboarding({
        company_id: companyId,
        employee_id: leavingUserId,
        recipient_id: recipientId,
        kind,
        effective_date: effectiveDate,
        reason,
        handover_note: handoverNote,
      });
      setHistory((prev) => [record, ...prev]);
      setEmployees((prev) => prev.filter((e) => e.id !== leavingUserId));
      setLeavingUserId("");
      setRecipientId("");
      setReason("");
      setHandoverNote("");
      showToast(`Đã xử lý nghỉ việc & bàn giao ${record.tasks_transferred} việc, ${record.clients_transferred} khách hàng`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Xử lý nghỉ việc thất bại", "danger");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShellPage initialNavId="offboarding">
      <div className="page-head">
        <h1>👋 Nghỉ việc / Bàn giao</h1>
        <p className="page-sub">
          Chọn nhân viên nghỉ + người nhận bàn giao → tự <b>chuyển toàn bộ việc &amp; khách hàng</b>, <b>vô hiệu hóa tài khoản</b> (giữ lịch sử) và sinh <b>Quyết định thôi việc</b>.
        </p>
      </div>

      <Panel>
        <div className="panel-h">Xử lý nghỉ việc</div>
        <form onSubmit={handleProcessOffboarding} className="settings-form" style={{ maxWidth: 640 }}>
          <label>
            Nhân viên nghỉ việc
            <select value={leavingUserId} onChange={(e) => setLeavingUserId(e.target.value)} required>
              <option value="">— Chọn nhân viên —</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name}{e.position_title ? ` — ${e.position_title}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            Người nhận bàn giao
            <select value={recipientId} onChange={(e) => setRecipientId(e.target.value)} required>
              <option value="">— Chọn người nhận —</option>
              {employees.filter((e) => e.id !== leavingUserId).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name}{e.position_title ? ` — ${e.position_title}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            Hình thức
            <select value={kind} onChange={(e) => setKind(e.target.value as OffboardingKind)}>
              <option value="resignation">Thôi việc (theo nguyện vọng)</option>
              <option value="termination">Chấm dứt HĐLĐ</option>
            </select>
          </label>

          <label>
            Ngày hiệu lực
            <input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </label>

          <label>
            Lý do (tuỳ chọn)
            <input type="text" placeholder="VD: đơn xin nghỉ việc ngày…" value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>

          <label>
            Ghi chú bàn giao (tuỳ chọn)
            <input type="text" placeholder="VD: bàn giao thêm tài khoản email, tài liệu phòng…" value={handoverNote} onChange={(e) => setHandoverNote(e.target.value)} />
          </label>

          <Button variant="primary" type="submit" disabled={submitting} style={{ alignSelf: "flex-start", marginTop: 8 }}>
            {submitting ? "Đang xử lý..." : "👋 Cho nghỉ & bàn giao"}
          </Button>

          <p className="setting-note" style={{ marginTop: 12 }}>
            Toàn bộ <b>công việc chưa xong</b> (vai trò PIC/phối hợp) và <b>khách hàng</b> của người nghỉ sẽ chuyển sang người nhận. Người nhận nhận thông báo. Tài khoản người nghỉ bị vô hiệu hóa nhưng dữ liệu lịch sử vẫn giữ.
          </p>
        </form>
      </Panel>

      <Panel>
        <div className="panel-h">Lịch sử nghỉ việc</div>
        <div className="table-wrap">
          <table className="task-table">
            <thead>
              <tr>
                <th>SỐ QĐ</th>
                <th>NHÂN VIÊN</th>
                <th>HÌNH THỨC</th>
                <th>BÀN GIAO CHO</th>
                <th>ĐÃ CHUYỂN</th>
                <th>HIỆU LỰC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="muted" style={{ textAlign: "center", padding: 24, fontSize: 13 }}>Đang tải...</td></tr>
              ) : history.length === 0 ? (
                <tr><td colSpan={6} className="muted" style={{ textAlign: "center", padding: 24, fontSize: 13 }}>Chưa có.</td></tr>
              ) : (
                history.map((h) => (
                  <tr key={h.id}>
                    <td><b>{h.decision_no}</b></td>
                    <td>{h.employee_name}</td>
                    <td>{h.kind_label}</td>
                    <td>{h.recipient_name || "—"}</td>
                    <td>{h.tasks_transferred} việc · {h.clients_transferred} KH</td>
                    <td className="muted">{h.effective_date}</td>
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
