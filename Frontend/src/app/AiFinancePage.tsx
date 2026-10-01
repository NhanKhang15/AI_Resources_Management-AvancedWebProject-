import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { formatVnd } from "../api/payroll";
import { getFinanceSummary, analyzeFinance, type FinanceSummary } from "../api/finance";

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function periodLabel(period: string): string {
  const [y, m] = period.split("-");
  return `Tháng ${m}/${y}`;
}

export function AiFinancePage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [period, setPeriod] = useState(currentPeriod());
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [pastedData, setPastedData] = useState("");
  const [question, setQuestion] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState("");

  function loadSummary() {
    if (!companyId) return;
    setLoading(true);
    getFinanceSummary(companyId, period)
      .then(setSummary)
      .catch(() => showToast("Không tải được báo cáo thu chi", "danger"))
      .finally(() => setLoading(false));
  }

  useEffect(loadSummary, [companyId, period, showToast]);

  function handleCsvFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPastedData(String(reader.result ?? ""));
    reader.onerror = () => showToast("Không đọc được file CSV", "danger");
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  }

  function handleAiAnalyze(e: FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    setIsAnalyzing(true);
    setAiAnalysisResult("");
    analyzeFinance({ company_id: companyId, period, pasted_data: pastedData || undefined, question: question || undefined })
      .then((res) => {
        setAiAnalysisResult(res.analysis);
        setSummary(res.summary);
        if (res.imported_count > 0) {
          showToast(`Đã nhập ${res.imported_count} giao dịch và AI hoàn tất phân tích`, "success");
          setPastedData("");
        } else {
          showToast("AI đã hoàn tất phân tích tài chính", "success");
        }
      })
      .catch((err) => showToast(err instanceof Error ? err.message : "Phân tích thất bại", "danger"))
      .finally(() => setIsAnalyzing(false));
  }

  return (
    <AppShellPage initialNavId="ai-finance">
      <div className="page-head">
        <h1>💵 Tài chính AI</h1>
        <p className="page-sub">Import dữ liệu kế toán → AI tư vấn dòng tiền, thu chi. Kèm báo cáo thu–chi từ hệ thống.</p>
      </div>

      <form onSubmit={(e) => e.preventDefault()} className="filters" style={{ margin: "0 0 12px", display: "flex", alignItems: "center", gap: 10 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 13 }}>
          Kỳ báo cáo
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "6px 12px", fontSize: 13 }} />
        </label>
      </form>

      <Panel>
        <div className="panel-h">📊 Báo cáo thu – chi hệ thống — {periodLabel(period)}</div>
        {loading || !summary ? (
          <p className="muted">Đang tải...</p>
        ) : (
          <>
            <div className="kpi-grid dash-kpi" style={{ marginBottom: 14 }}>
              <div className="kpi">
                <span className="kpi-ico" style={{ background: "rgba(16,185,129,0.12)", color: "#10B981" }}>📈</span>
                <div className="kpi-meta">
                  <b>{formatVnd(summary.revenue)}</b>
                  <small>Doanh thu</small>
                </div>
              </div>
              <div className="kpi">
                <span className="kpi-ico" style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444" }}>📉</span>
                <div className="kpi-meta">
                  <b>{formatVnd(summary.total_expense)}</b>
                  <small>Tổng chi phí</small>
                </div>
              </div>
              <div className="kpi">
                <span className="kpi-ico" style={{ background: "rgba(79,110,247,0.12)", color: "#4F6EF7" }}>💰</span>
                <div className="kpi-meta">
                  <b style={{ color: summary.profit >= 0 ? "var(--ok)" : "var(--danger)" }}>{formatVnd(summary.profit)}</b>
                  <small>Lợi nhuận</small>
                </div>
              </div>
            </div>

            <div className="table-wrap">
              <table className="task-table">
                <tbody>
                  <tr>
                    <td>Quỹ lương (đã duyệt)</td>
                    <td style={{ textAlign: "right", color: "var(--danger)" }}>{formatVnd(summary.payroll_cost)}</td>
                  </tr>
                  <tr>
                    <td>Đề xuất mua sắm/tạm ứng đã duyệt</td>
                    <td style={{ textAlign: "right", color: "var(--danger)" }}>{formatVnd(summary.proposal_cost)}</td>
                  </tr>
                  <tr>
                    <td>Chi phí khác (nhập tay)</td>
                    <td style={{ textAlign: "right", color: "var(--danger)" }}>{formatVnd(summary.other_expense)}</td>
                  </tr>
                  <tr style={{ background: "var(--bg)", fontWeight: 700 }}>
                    <td>TỔNG CHI</td>
                    <td style={{ textAlign: "right" }}>{formatVnd(summary.total_expense)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      <Panel>
        <div className="panel-h">📥 Import dữ liệu kế toán → AI tư vấn</div>
        <p className="setting-note" style={{ marginBottom: 12 }}>
          Dán bảng số liệu hoặc tải lên file CSV (mỗi dòng 1 giao dịch) — hệ thống lưu thật thành khoản thu/chi của kỳ, sau đó AI phân tích <b>dòng tiền, thu–chi</b> và đưa khuyến nghị.
        </p>

        <form onSubmit={handleAiAnalyze} className="settings-form" style={{ maxWidth: 720 }}>
          <label>
            Dán dữ liệu (mỗi dòng 1 giao dịch, ngăn cách bằng dấu phẩy) — tuỳ chọn
            <textarea
              rows={5}
              placeholder={`Ngày,Diễn giải,Thu,Chi\n01/07,Thu tiền KH A,50000000,\n03/07,Trả lương,,120000000`}
              value={pastedData}
              onChange={(e) => setPastedData(e.target.value)}
            />
          </label>

          <label>
            Hoặc tải lên file CSV — tuỳ chọn
            <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} />
          </label>

          <label>
            Câu hỏi / yêu cầu cho AI (tuỳ chọn)
            <input
              type="text"
              placeholder="VD: Dòng tiền tháng này có rủi ro gì? Nên cắt giảm khoản nào?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>

          <Button variant="primary" type="submit" disabled={isAnalyzing} style={{ alignSelf: "flex-start", marginTop: 8 }}>
            {isAnalyzing ? "⏳ AI đang phân tích..." : "🤖 Phân tích & tư vấn"}
          </Button>
        </form>

        {aiAnalysisResult && (
          <div style={{ marginTop: 16, padding: 14, background: "var(--brand-soft)", borderRadius: 10, border: "1px solid var(--brand)" }}>
            <pre style={{ whiteSpace: "pre-wrap", fontSize: 13, color: "var(--text)", fontFamily: "inherit" }}>
              {aiAnalysisResult}
            </pre>
          </div>
        )}
      </Panel>
    </AppShellPage>
  );
}
