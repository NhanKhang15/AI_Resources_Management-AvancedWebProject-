import { tr } from "@/i18n";
import { GlyphIcon } from "../components/ui/GlyphIcon";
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
  return `${m}/${y}`;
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
      .catch(() => showToast(tr("Couldn't load the income and expense report"), "danger"))
      .finally(() => setLoading(false));
  }

  useEffect(loadSummary, [companyId, period, showToast]);

  function handleCsvFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPastedData(String(reader.result ?? ""));
    reader.onerror = () => showToast(tr("Couldn't read the CSV file"), "danger");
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
          showToast(tr("Imported {{p0}} transactions; the AI analysis is ready", { p0: res.imported_count }), "success");
          setPastedData("");
        } else {
          showToast(tr("The AI analysis is ready"), "success");
        }
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Analysis failed"), "danger"))
      .finally(() => setIsAnalyzing(false));
  }

  return (
    <AppShellPage initialNavId="ai-finance">
      <div className="page-head">
        <h1>{tr("AI finance")}</h1>
        <p className="page-sub">{tr("Import accounting data and get AI advice on cash flow, plus the income and expense report from Ledgerly.")}</p>
      </div>

      <form onSubmit={(e) => e.preventDefault()} className="filters" style={{ margin: "0 0 12px", display: "flex", alignItems: "center", gap: 10 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 13 }}>
          {tr("Period")}
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "6px 12px", fontSize: 13 }} />
        </label>
      </form>

      <Panel>
        <div className="panel-h">{tr("Income and expenses ·")}{" "}{periodLabel(period)}</div>
        {loading || !summary ? (
          <p className="muted">{tr("Loading…")}</p>
        ) : (
          <>
            <div className="kpi-grid dash-kpi" style={{ marginBottom: 14 }}>
              <div className="kpi">
                <span className="kpi-ico" style={{ background: "rgba(16,185,129,0.12)", color: "#10B981" }}><GlyphIcon glyph="📈" /></span>
                <div className="kpi-meta">
                  <b>{formatVnd(summary.revenue)}</b>
                  <small>{tr("Revenue")}</small>
                </div>
              </div>
              <div className="kpi">
                <span className="kpi-ico" style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444" }}><GlyphIcon glyph="📉" /></span>
                <div className="kpi-meta">
                  <b>{formatVnd(summary.total_expense)}</b>
                  <small>{tr("Total expenses")}</small>
                </div>
              </div>
              <div className="kpi">
                <span className="kpi-ico" style={{ background: "rgba(20, 21, 19, .08)", color: "var(--text)" }}><GlyphIcon glyph="💰" /></span>
                <div className="kpi-meta">
                  <b style={{ color: summary.profit >= 0 ? "var(--ok)" : "var(--danger)" }}>{formatVnd(summary.profit)}</b>
                  <small>{tr("Profit")}</small>
                </div>
              </div>
            </div>

            <div className="table-wrap">
              <table className="task-table">
                <tbody>
                  <tr>
                    <td>{tr("Payroll (approved)")}</td>
                    <td style={{ textAlign: "right", color: "var(--danger)" }}>{formatVnd(summary.payroll_cost)}</td>
                  </tr>
                  <tr>
                    <td>{tr("Approved purchases and advances")}</td>
                    <td style={{ textAlign: "right", color: "var(--danger)" }}>{formatVnd(summary.proposal_cost)}</td>
                  </tr>
                  <tr>
                    <td>{tr("Other expenses (manual)")}</td>
                    <td style={{ textAlign: "right", color: "var(--danger)" }}>{formatVnd(summary.other_expense)}</td>
                  </tr>
                  <tr style={{ background: "var(--bg)", fontWeight: 700 }}>
                    <td>{tr("Total expenses")}</td>
                    <td style={{ textAlign: "right" }}>{formatVnd(summary.total_expense)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      <Panel>
        <div className="panel-h">{tr("Import accounting data for AI advice")}</div>
        <p className="setting-note" style={{ marginBottom: 12 }}>
          {tr("Paste a table or upload a CSV (one transaction per line). Ledgerly saves them as this period's income and expenses, then the AI analyses")}{" "}<b>{tr("cash flow")}</b> {tr("and makes recommendations.")}
        </p>

        <form onSubmit={handleAiAnalyze} className="settings-form" style={{ maxWidth: 720 }}>
          <label>
            {tr("Paste data (one transaction per line, comma-separated, optional)")}
            <textarea
              rows={5}
              placeholder={tr("Date,Description,In,Out\n01/07,Payment from client A,50000000,\n03/07,Payroll,,120000000")}
              value={pastedData}
              onChange={(e) => setPastedData(e.target.value)}
            />
          </label>

          <label>
            {tr("Or upload a CSV (optional)")}
            <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} />
          </label>

          <label>
            {tr("Question for the AI (optional)")}
            <input
              type="text"
              placeholder={tr("e.g. What are this month's cash-flow risks? What should we cut?")}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>

          <Button variant="primary" type="submit" disabled={isAnalyzing} style={{ alignSelf: "flex-start", marginTop: 8 }}>
            {isAnalyzing ? tr("Analysing…") : tr("Analyse with AI")}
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
