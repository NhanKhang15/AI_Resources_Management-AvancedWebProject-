import { tr } from "@/i18n";
import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { ProposalApprovalList } from "../features/proposals/ProposalApprovalList";
import { listProposals, createProposal, decideProposal, formatAmountVi, type Proposal } from "../api/proposals";

export function ProposalsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const canApproveProposals = employee?.companies?.[0]?.can_approve_proposals ?? false;
  const { showToast } = useToast();

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState(0);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [pendingProposals, setPendingProposals] = useState<Proposal[]>([]);
  const [myProposals, setMyProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId) return;
    let isMounted = true;
    Promise.all([listProposals(companyId, "pending"), listProposals(companyId, "mine")])
      .then(([pending, mine]) => {
        if (!isMounted) return;
        setPendingProposals(pending);
        setMyProposals(mine);
      })
      .catch(() => showToast(tr("Couldn't load proposals"), "danger"))
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [companyId, showToast]);

  async function handleCreateProposal(e: FormEvent) {
    e.preventDefault();
    if (!companyId || submitting) return;
    if (!title.trim()) {
      showToast(tr("Enter a proposal title."), "danger");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createProposal({
        company_id: companyId,
        title: title.trim(),
        amount: amount > 0 ? amount : null,
        note: content.trim(),
      });
      setMyProposals((prev) => [created, ...prev]);
      if (created.status === "pending") setPendingProposals((prev) => [created, ...prev]);
      setTitle("");
      setAmount(0);
      setContent("");
      showToast(tr("Proposal sent"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't send the proposal"), "danger");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecide(proposal: Proposal, decision: "approved" | "rejected") {
    const snapshot = pendingProposals;
    setPendingProposals((prev) => prev.filter((p) => p.id !== proposal.id));
    try {
      const updated = await decideProposal(proposal.id, decision);
      setMyProposals((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      showToast(decision === "approved" ? tr("Proposal approved") : tr("Proposal rejected"), decision === "approved" ? "success" : "default");
    } catch (err) {
      setPendingProposals(snapshot);
      showToast(err instanceof Error ? err.message : tr("Couldn't process the proposal"), "danger");
    }
  }

  return (
    <AppShellPage initialNavId="proposals">
      <div className="page-head">
        <h1>{tr("Proposals")}</h1>
        <p className="page-sub">{tr("Send proposals (purchases, advances, expenses…) and track approval.")}</p>
      </div>

      {!companyId ? (
        <Panel>{tr("You're not part of a company yet, so you can't send proposals.")}</Panel>
      ) : (
        <>
          {/* New Proposal Form */}
          <Panel>
            <div className="panel-h">{tr("New proposal")}</div>
            <form onSubmit={handleCreateProposal} className="settings-form" style={{ maxWidth: 640 }}>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <label style={{ flex: 2, minWidth: 220 }}>
                  <span>{tr("Title")}{" "}<span className="text-red-500">*</span></span>
                  <input
                    type="text"
                    placeholder={tr("e.g. Buy 5 monitors for the sales team")}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
                <label style={{ flex: 1, minWidth: 140 }}>
                  {tr("Amount (VND)")}
                  <input type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
                </label>
              </div>
              <label>
                {tr("Details")}
                <textarea rows={3} placeholder={tr("Describe what you need…")} value={content} onChange={(e) => setContent(e.target.value)} />
              </label>
              <Button variant="primary" type="submit" disabled={submitting} style={{ alignSelf: "flex-start", marginTop: 6 }}>
                {submitting ? tr("Sending…") : tr("Send proposal")}
              </Button>
            </form>
          </Panel>

          {loading ? (
            <div style={{ padding: 24, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
              {tr("Loading…")}
            </div>
          ) : (
            <>
              {/* Pending Approval List */}
              <Panel>
                <div className="panel-h">
                  {canApproveProposals ? tr("Waiting for my approval") : tr("Awaiting approval")} ({pendingProposals.length})
                </div>
                <ProposalApprovalList
                  proposals={pendingProposals}
                  onApprove={(p) => handleDecide(p, "approved")}
                  onReject={(p) => handleDecide(p, "rejected")}
                  canApprove={canApproveProposals}
                />
              </Panel>

              {/* My Proposals */}
              <Panel>
                <div className="panel-h">{tr("My proposals")}</div>
                {myProposals.length === 0 ? (
                  <p className="muted" style={{ fontSize: 13 }}>{tr("No proposals yet.")}</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {myProposals.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "10px 14px",
                          borderRadius: 8,
                          border: "1px solid var(--line)",
                          fontSize: 13,
                        }}
                      >
                        <div>
                          <b>{item.title}</b> ({formatAmountVi(item.amount)}){" "}
                          <span className="muted">{item.note && `• ${item.note}`}</span>
                        </div>
                        <span
                          className="alert-tag"
                          style={
                            item.status === "approved"
                              ? { background: "var(--tint-green)", color: "var(--on-tint-green)" }
                              : item.status === "rejected"
                                ? { background: "var(--tint-red)", color: "var(--on-tint-red)" }
                                : { background: "var(--brand-soft)", color: "var(--brand)" }
                          }
                        >
                          {item.status === "approved" ? tr("Approved") : item.status === "rejected" ? tr("Rejected") : tr("Pending")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </>
          )}
        </>
      )}
    </AppShellPage>
  );
}
