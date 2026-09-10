import { useEffect, useState } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getAvatarProps } from "../utils/avatar";
import { formatVnd } from "../api/payroll";
import { getTeamPerformance, submitPerformanceReview, type TeamPerformanceResponse, type TeamMemberPerformance } from "../api/performance";
import { ReviewScoreModal } from "../features/performance/ReviewScoreModal";

const MANAGER_ROLES = ["Giám đốc", "Quản lý"];

const DIMENSIONS = [
  { key: "result_score" as const, label: "Kết quả", weightKey: "result" as const, tip: "Hoàn thành thêm việc khó (đánh dấu độ khó Lớn/Rất lớn) trong kỳ." },
  { key: "ontime_score" as const, label: "Đúng hạn", weightKey: "ontime" as const, tip: "Hoàn thành việc trước hoặc đúng hạn chót." },
  { key: "quality_score" as const, label: "Chất lượng", weightKey: "quality" as const, tip: "Được quản lý đánh giá cao hơn về chất lượng công việc." },
  { key: "proactive_score" as const, label: "Chủ động", weightKey: "proactive" as const, tip: "Chủ động đề xuất, không chờ được giao việc." },
  { key: "value_score" as const, label: "Đóng góp giá trị", weightKey: "value" as const, tip: "Tham gia dự án tạo doanh thu, đóng góp phần việc trọng yếu." },
];

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const STATUS_COLORS: Record<string, { bg: string; fg: string }> = {
  "Tốt": { bg: "#BBF7D0", fg: "#166534" },
  "Khá": { bg: "#BFDBFE", fg: "#1E40AF" },
  "Cần cải thiện": { bg: "#FEF08A", fg: "#854D0E" },
  "Thấp": { bg: "#FEE2E2", fg: "#991B1B" },
};

export function PerformancePage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const isManager = MANAGER_ROLES.includes(employee?.companies?.[0]?.role_in_company ?? "");
  const { showToast } = useToast();

  const [period, setPeriod] = useState(currentPeriod());
  const [data, setData] = useState<TeamPerformanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState<TeamMemberPerformance | null>(null);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    getTeamPerformance(companyId, period)
      .then(setData)
      .catch(() => showToast("Không tải được dữ liệu hiệu suất", "danger"))
      .finally(() => setLoading(false));
  }, [companyId, period, showToast]);

  async function handleSaveReview(scores: { quality_score: number; proactive_score: number; value_score: number }) {
    if (!companyId || !reviewing) return;
    try {
      await submitPerformanceReview({ company_id: companyId, employee_id: reviewing.employee_id, period, ...scores });
      setData((prev) =>
        prev
          ? {
              ...prev,
              members: prev.members.map((m) =>
                m.employee_id === reviewing.employee_id
                  ? {
                      ...m,
                      ...scores,
                      is_reviewed: true,
                      total_score: Math.round(
                        m.result_score * prev.weights.result +
                          m.ontime_score * prev.weights.ontime +
                          scores.quality_score * prev.weights.quality +
                          scores.proactive_score * prev.weights.proactive +
                          scores.value_score * prev.weights.value
                      ),
                    }
                  : m
              ),
            }
          : prev
      );
      showToast("Đã lưu chấm điểm", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Lưu chấm điểm thất bại", "danger");
    }
  }

  const me = data?.members.find((m) => m.employee_id === employee?.id) ?? null;

  const levers = me
    ? DIMENSIONS.map((d) => ({
        ...d,
        score: me[d.key] ?? 0,
        potential: (data?.weights[d.weightKey] ?? 0) * (100 - (me[d.key] ?? 0)),
      }))
        .sort((a, b) => b.potential - a.potential)
        .slice(0, 2)
    : [];

  return (
    <AppShellPage initialNavId="performance">
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Hiệu suất</h1>
          <p className="page-sub">Đánh giá 5 chiều &amp; chỉ số đóng góp hiệu quả công việc</p>
        </div>
        <label style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
          Kỳ:
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ padding: "6px 10px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }} />
        </label>
      </div>

      {loading || !data ? (
        <p className="muted">Đang tải...</p>
      ) : (
        <>
          {me && (
            <Panel className="perf-self">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{ width: 90, height: 90, borderRadius: "50%", border: "8px solid var(--brand)", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 24, color: "var(--brand)", flexShrink: 0 }}>
                    {me.total_score}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>
                      {me.full_name} <span className="alert-tag alert-soft" style={{ marginLeft: 6 }}>{me.status}</span>
                    </div>
                    <div className="muted" style={{ fontSize: 12, margin: "4px 0" }}>
                      {me.department || "Chung"} · Kỳ {period}
                    </div>
                    <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 2 }}>
                      <span>✅ {me.completed_count} việc xong ({me.effort_points} điểm nỗ lực)</span>
                      <span>⏱ Đúng hạn {me.on_time_count}/{me.completed_count} ({me.ontime_score}%)</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {DIMENSIONS.map((d) => {
                    const val = me[d.key];
                    const weight = Math.round(data.weights[d.weightKey] * 100);
                    return (
                      <div key={d.key} style={{ fontSize: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                          <span>{d.label} <small className="muted">· {weight}%</small></span>
                          <b>{val ?? "—"}</b>
                        </div>
                        <div style={{ height: 6, width: "100%", background: "var(--line)", borderRadius: 99 }}>
                          <div style={{ height: "100%", width: `${val ?? 0}%`, background: "var(--brand)", borderRadius: 99 }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Panel>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16, marginTop: 16 }}>
            {me && (
              <Panel>
                <div className="panel-h">🎯 2 đòn bẩy cải thiện lớn nhất</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {levers.map((l) => (
                    <div key={l.key} style={{ padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 8 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        <b>{l.label}</b> <span className="muted">({l.score}/100)</span>{" "}
                        <span style={{ color: "var(--ok)", float: "right" }}>+{Math.round(l.potential)} điểm tiềm năng</span>
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{l.tip}</div>
                    </div>
                  ))}
                </div>
              </Panel>
            )}

            {me && (
              <Panel>
                <div className="panel-h">💰 Chi phí / Đóng góp giá trị</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, textAlign: "center", marginBottom: 12 }}>
                  <div style={{ padding: 10, background: "var(--bg)", borderRadius: 8 }}>
                    <span className="muted" style={{ fontSize: 11, display: "block" }}>Chi phí (lương/kỳ)</span>
                    <b style={{ fontSize: 15 }}>{me.cost_net_pay != null ? formatVnd(me.cost_net_pay) : "—"}</b>
                  </div>
                  <div style={{ padding: 10, background: "var(--bg)", borderRadius: 8 }}>
                    <span className="muted" style={{ fontSize: 11, display: "block" }}>Đóng góp giá trị</span>
                    <b style={{ fontSize: 15 }}>{me.value_score ?? "—"}{me.value_score != null ? "/100" : ""}</b>
                  </div>
                </div>
                <p className="muted" style={{ fontSize: 12 }}>
                  {/* todo: chưa có mô hình quy đổi doanh thu theo đầu việc/dự án — chỉ hiển thị chi phí lương thật và điểm đóng góp giá trị do quản lý chấm. */}
                  Chi phí lấy từ phiếu lương đã duyệt trong kỳ. Doanh thu quy đổi theo dự án chưa được theo dõi trong hệ thống.
                </p>
              </Panel>
            )}
          </div>

          <Panel style={{ marginTop: 16 }}>
            <div className="panel-h">👥 Hiệu suất toàn nhóm ({data.members.length} người) · Kỳ {period}</div>
            <div className="table-wrap">
              <table className="task-table">
                <thead>
                  <tr>
                    <th>Nhân viên</th>
                    <th>Phòng ban</th>
                    <th>Điểm</th>
                    <th>Kết quả</th>
                    <th>Đúng hạn</th>
                    <th>Chất lượng</th>
                    <th>Chủ động</th>
                    <th>Đóng góp GT</th>
                    <th>Chi phí</th>
                    {isManager && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {data.members.map((m) => {
                    const { initials, backgroundColor } = getAvatarProps({ full_name: m.full_name });
                    const colors = STATUS_COLORS[m.status];
                    return (
                      <tr key={m.employee_id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ width: 22, height: 22, borderRadius: "50%", background: backgroundColor, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700 }}>
                              {initials}
                            </span>
                            <b>{m.full_name}</b>
                          </div>
                        </td>
                        <td className="muted">{m.department || "—"}</td>
                        <td>
                          <b>{m.total_score}</b>{" "}
                          <span className="alert-tag" style={{ background: colors.bg, color: colors.fg, fontSize: 11 }}>
                            {m.status}
                          </span>
                        </td>
                        <td>{m.result_score}</td>
                        <td>{m.ontime_score}</td>
                        <td>{m.quality_score ?? "—"}</td>
                        <td>{m.proactive_score ?? "—"}</td>
                        <td>{m.value_score ?? "—"}</td>
                        <td className="muted">{m.cost_net_pay != null ? formatVnd(m.cost_net_pay) : "—"}</td>
                        {isManager && (
                          <td>
                            <Button size="sm" onClick={() => setReviewing(m)}>
                              {m.is_reviewed ? "Sửa chấm" : "📝 Chấm"}
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}

      <ReviewScoreModal isOpen={reviewing !== null} onClose={() => setReviewing(null)} member={reviewing} onSave={handleSaveReview} />
    </AppShellPage>
  );
}
