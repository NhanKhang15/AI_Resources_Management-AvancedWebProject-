import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import {
  getLeaveRequests,
  createLeaveRequest,
  decideLeaveRequest,
  getLeaveBalance,
  type LeaveRequestItem,
  type LeaveType,
  type LeaveBalance,
} from "../api/leave";

const MANAGER_ROLES = ["Giám đốc", "Quản lý"];

export function LeavePage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const isManager = MANAGER_ROLES.includes(employee?.companies?.[0]?.role_in_company ?? "");
  const { showToast } = useToast();

  const [leaveType, setLeaveType] = useState<LeaveType>("annual");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");

  const [balance, setBalance] = useState<LeaveBalance | null>(null);
  const [myLeaves, setMyLeaves] = useState<LeaveRequestItem[]>([]);
  const [deptLeaves, setDeptLeaves] = useState<LeaveRequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId) return;
    Promise.all([
      getLeaveBalance(companyId),
      getLeaveRequests(companyId, "mine"),
      getLeaveRequests(companyId, "department"),
    ])
      .then(([bal, mine, dept]) => {
        setBalance(bal);
        setMyLeaves(mine);
        setDeptLeaves(dept);
      })
      .catch(() => showToast("Không tải được dữ liệu nghỉ phép", "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  async function handleSubmitLeave(e: FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    if (!startDate || !endDate) {
      showToast("Vui lòng chọn đầy đủ ngày bắt đầu và kết thúc.", "default");
      return;
    }
    if (endDate < startDate) {
      showToast("Ngày kết thúc phải sau ngày bắt đầu.", "default");
      return;
    }
    try {
      const newLeave = await createLeaveRequest({ company_id: companyId, leave_type: leaveType, start_date: startDate, end_date: endDate, reason });
      setMyLeaves((prev) => [newLeave, ...prev]);
      setReason("");
      showToast("Đã gửi đơn nghỉ phép thành công", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gửi đơn thất bại", "danger");
    }
  }

  async function handleDecide(item: LeaveRequestItem, decision: "approved" | "rejected") {
    try {
      const updated = await decideLeaveRequest(item.id, decision);
      setDeptLeaves((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      showToast(decision === "approved" ? `Đã duyệt đơn ${item.employee_name}` : "Đã từ chối đơn", decision === "approved" ? "success" : "default");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Xử lý thất bại", "danger");
    }
  }

  return (
    <AppShellPage initialNavId="leave">
      <div className="page-head">
        <h1>🌴 Nghỉ phép</h1>
        <p className="page-sub">Xin nghỉ và theo dõi đơn.</p>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi">
          <span className="kpi-ico" style={{ background: "rgba(16,185,129,0.12)", color: "#10B981" }}>🗓️</span>
          <div className="kpi-meta">
            <b>{balance?.total ?? "—"}</b>
            <small>Phép năm (ngày)</small>
          </div>
        </div>
        <div className="kpi">
          <span className="kpi-ico" style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444" }}>➖</span>
          <div className="kpi-meta">
            <b>{balance?.used ?? "—"}</b>
            <small>Đã dùng</small>
          </div>
        </div>
        <div className="kpi">
          <span className="kpi-ico" style={{ background: "rgba(79,110,247,0.12)", color: "#4F6EF7" }}>☑️</span>
          <div className="kpi-meta">
            <b>{balance?.remaining ?? "—"}</b>
            <small>Còn lại</small>
          </div>
        </div>
      </div>

      <Panel>
        <div className="panel-h">Tạo đơn nghỉ phép</div>
        <form onSubmit={handleSubmitLeave} className="settings-form leave-form" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label style={{ flex: 1, minWidth: 140 }}>
            Loại nghỉ
            <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveType)}>
              <option value="annual">Nghỉ phép năm</option>
              <option value="sick">Nghỉ ốm</option>
              <option value="unpaid">Nghỉ không lương</option>
              <option value="other">Khác</option>
            </select>
          </label>
          <label style={{ flex: 1, minWidth: 130 }}>
            Từ ngày
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <label style={{ flex: 1, minWidth: 130 }}>
            Đến ngày
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </label>
          <label style={{ flex: 2, minWidth: 200 }}>
            Lý do
            <input type="text" placeholder="Lý do nghỉ…" value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <Button variant="primary" type="submit" style={{ flexShrink: 0 }}>
            Gửi đơn
          </Button>
        </form>
      </Panel>

      {isManager && (
        <Panel>
          <div className="panel-h">Đơn của phòng / cần duyệt</div>
          {loading ? (
            <p className="muted">Đang tải...</p>
          ) : deptLeaves.length === 0 ? (
            <p className="muted" style={{ fontSize: 13 }}>Chưa có đơn nào.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {deptLeaves.map((item) => (
                <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderBottom: "1px solid var(--line-2)" }}>
                  <span><b>{item.employee_name}</b> · {item.leave_type_label}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span className="muted" style={{ fontSize: 13 }}>{item.start_date}–{item.end_date} ({item.days}đ)</span>
                    {item.status === "pending" ? (
                      <div style={{ display: "flex", gap: 6 }}>
                        <Button size="sm" variant="approve" onClick={() => handleDecide(item, "approved")}>✓</Button>
                        <Button size="sm" variant="reject" onClick={() => handleDecide(item, "rejected")}>✕</Button>
                      </div>
                    ) : (
                      <span className="alert-tag alert-soft">{item.status_label}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      <Panel>
        <div className="panel-h">Đơn của tôi</div>
        {loading ? (
          <p className="muted">Đang tải...</p>
        ) : myLeaves.length === 0 ? (
          <p className="muted" style={{ fontSize: 13, padding: "4px 0" }}>Chưa có đơn nào.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {myLeaves.map((item) => (
              <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }}>
                <div>
                  <b>{item.leave_type_label}</b> ({item.start_date} - {item.end_date}) <span className="muted">{item.reason && `• ${item.reason}`}</span>
                </div>
                <span className="alert-tag" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}>{item.status_label}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </AppShellPage>
  );
}
