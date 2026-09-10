import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getWorkflows, createWorkflow, deleteWorkflow, runWorkflow, suggestWorkflowName, type WorkflowItem } from "../api/automations";

export function AutomationsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiPrompt, setAiPrompt] = useState("");
  const [isAiBuilding, setIsAiBuilding] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);

  useEffect(() => {
    if (!companyId) return;
    getWorkflows(companyId)
      .then(setWorkflows)
      .catch(() => showToast("Không tải được danh sách luồng", "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  async function handleAiBuildWorkflow(e: FormEvent) {
    e.preventDefault();
    if (!companyId || !aiPrompt.trim()) {
      showToast("Vui lòng nhập mô tả bằng lời để AI đặt tên cho luồng", "default");
      return;
    }
    setIsAiBuilding(true);
    try {
      const { name } = await suggestWorkflowName(companyId, aiPrompt.trim());
      const workflow = await createWorkflow(companyId, name);
      setWorkflows((prev) => [workflow, ...prev]);
      setAiPrompt("");
      showToast("AI đã đặt tên và tạo luồng: khi có việc quá hạn → nhắc người phụ trách", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Tạo luồng thất bại", "danger");
    } finally {
      setIsAiBuilding(false);
    }
  }

  async function handleQuickCreate() {
    if (!companyId) return;
    try {
      const workflow = await createWorkflow(companyId, "Nhắc việc quá hạn");
      setWorkflows((prev) => [workflow, ...prev]);
      showToast("Đã tạo luồng mới", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Tạo luồng thất bại", "danger");
    }
  }

  async function handleRun(workflow: WorkflowItem) {
    setRunningId(workflow.id);
    try {
      const updated = await runWorkflow(workflow.id);
      setWorkflows((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
      showToast(updated.last_run_result, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Chạy luồng thất bại", "danger");
    } finally {
      setRunningId(null);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteWorkflow(id);
      setWorkflows((prev) => prev.filter((w) => w.id !== id));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Xoá luồng thất bại", "danger");
    }
  }

  return (
    <AppShellPage initialNavId="automations">
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Luồng tự động</h1>
          <p className="page-sub">
            Phiên bản rút gọn: 1 luồng thật — <b>khi có việc quá hạn → tự động nhắc người phụ trách</b> qua thông báo. Bấm "Chạy tay" để thực thi ngay.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={handleQuickCreate}>
          + Tạo luồng
        </Button>
      </div>

      <Panel>
        <div className="panel-h">✨ Không rảnh? Mô tả bằng lời — AI đặt tên luồng cho bạn</div>
        <form onSubmit={handleAiBuildWorkflow} className="settings-form" style={{ maxWidth: 720 }}>
          <label>
            <textarea
              rows={3}
              placeholder="VD: Nhắc mọi người khi việc bị trễ hạn để không bỏ sót."
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
            />
          </label>
          <p className="muted" style={{ fontSize: 12, margin: "-4px 0 4px" }}>
            AI chỉ đặt tên phù hợp — luồng tạo ra luôn là cặp trigger/action thật ở trên (chưa hỗ trợ luồng tuỳ ý nhiều bước).
          </p>
          <Button variant="primary" type="submit" disabled={isAiBuilding} style={{ alignSelf: "flex-start", marginTop: 4 }}>
            {isAiBuilding ? "⏳ AI đang đặt tên..." : "✨ Tạo luồng bằng AI"}
          </Button>
        </form>
      </Panel>

      <Panel>
        <div className="panel-h">Luồng tự động hiện có ({workflows.length})</div>
        {loading ? (
          <p className="muted">Đang tải...</p>
        ) : workflows.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>Chưa có luồng nào.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
            {workflows.map((wf) => (
              <div key={wf.id} style={{ padding: "14px 16px", borderRadius: 12, border: "1px solid var(--line)", background: "var(--bg)", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <b>{wf.name}</b>
                  <span className="alert-tag alert-soft" style={{ fontSize: 11 }}>• Đang bật</span>
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  🎯 {wf.trigger_label} → ⚡ {wf.action_label}
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  ▶ Đã chạy {wf.run_count} lần{wf.last_run_result ? ` · ${wf.last_run_result}` : ""}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button size="sm" variant="primary" onClick={() => handleRun(wf)} disabled={runningId === wf.id}>
                    {runningId === wf.id ? "Đang chạy..." : "▶ Chạy tay"}
                  </Button>
                  <Button size="sm" variant="reject" onClick={() => handleDelete(wf.id)}>Xoá</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </AppShellPage>
  );
}
