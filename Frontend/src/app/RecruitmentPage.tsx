import { tr } from "@/i18n";
import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { Chip } from "../components/ui/Chip";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getDepartments, type DepartmentOption } from "../api/companies";
import {
  getJobPostings,
  createJobPosting,
  updateJobPosting,
  getCandidates,
  updateCandidate,
  generateJd,
  getRecruitmentRequests,
  createRecruitmentRequest,
  decideRecruitmentRequest,
  type JobPostingItem,
  type CandidateItem,
  type CandidateStage,
  type RecruitmentRequestItem,
} from "../api/recruitment";

const REQUEST_STATUS_LABELS: Record<RecruitmentRequestItem["status"], string> = {
  pending: tr("Pending"),
  approved: tr("Approved"),
  rejected: tr("Rejected"),
};

const STAGE_LABELS: Record<CandidateStage, string> = {
  applied: tr("Applied"),
  screening: tr("Screening"),
  interview: tr("Interview"),
  offer: tr("Offer"),
  hired: tr("Hired"),
  rejected: tr("Rejected"),
};

const LEVELS = [tr("Lv 1 · Probation"), tr("Lv 2 · Full-time"), tr("Lv 3 · Established"), tr("Lv 4 · Core"), tr("Lv 5 · Expert"), tr("Lv 6 · Leadership")];

export function RecruitmentPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const canApproveRequests = employee?.companies?.[0]?.can_approve_proposals ?? false;
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState<JobPostingItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [candidatesByJob, setCandidatesByJob] = useState<Record<string, CandidateItem[]>>({});
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [requests, setRequests] = useState<RecruitmentRequestItem[]>([]);

  // Form state — Yêu cầu tuyển dụng từ phòng ban
  const [reqDeptId, setReqDeptId] = useState("");
  const [reqPositionTitle, setReqPositionTitle] = useState("");
  const [reqHeadcount, setReqHeadcount] = useState(1);
  const [reqReason, setReqReason] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [decidingRequestId, setDecidingRequestId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [deptId, setDeptId] = useState("");
  const [level, setLevel] = useState(LEVELS[1]);
  const [reqs, setReqs] = useState("");
  const [jd, setJd] = useState("");
  const [channels, setChannels] = useState("TopCV, VietnamWorks, LinkedIn, Facebook");
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    let isMounted = true;
    setLoading(true);
    Promise.all([getJobPostings(companyId), getDepartments(companyId), getRecruitmentRequests(companyId)])
      .then(([jobs, depts, reqs]) => {
        if (!isMounted) return;
        setPosts(jobs);
        setDepartments(depts);
        setRequests(reqs);
        if (depts.length && !deptId) setDeptId(depts[0].id);
        if (depts.length && !reqDeptId) setReqDeptId(depts[0].id);
      })
      .catch(() => showToast(tr("Couldn't load job posts"), "danger"))
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, showToast]);

  function handleAiGenerateJd() {
    if (!title.trim()) {
      showToast(tr("Enter the position first so the AI can write the job description"), "default");
      return;
    }
    setIsAiGenerating(true);
    const departmentName = departments.find((d) => d.id === deptId)?.name || "";
    generateJd({ title: title.trim(), department: departmentName, level, requirements_note: reqs, company_id: companyId || undefined })
      .then((res) => {
        setJd(res.jd);
        showToast(res.source === "ai" ? tr("The AI drafted the job description") : tr("Job description created from a template (AI isn't enabled for this company)"), "success");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("The AI couldn't write the job description"), "danger"))
      .finally(() => setIsAiGenerating(false));
  }

  function handleCreatePost(e: FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    if (!title.trim()) {
      showToast(tr("Enter the position you're hiring for."), "danger");
      return;
    }
    setIsSubmitting(true);
    createJobPosting(companyId, { title: title.trim(), department_id: deptId || undefined, level, requirements_note: reqs, jd, channels })
      .then((post) => {
        setPosts((prev) => [post, ...prev]);
        setTitle("");
        setReqs("");
        setJd("");
        showToast(tr("Job post created"), "success");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't create the job post"), "danger"))
      .finally(() => setIsSubmitting(false));
  }

  function handleSubmitRequest(e: FormEvent) {
    e.preventDefault();
    if (!reqDeptId) {
      showToast(tr("Choose a department."), "danger");
      return;
    }
    if (!reqPositionTitle.trim()) {
      showToast(tr("Enter the position you need."), "danger");
      return;
    }
    setReqSubmitting(true);
    createRecruitmentRequest({
      department_id: reqDeptId,
      position_title: reqPositionTitle.trim(),
      headcount: reqHeadcount,
      reason: reqReason.trim(),
    })
      .then((req) => {
        setRequests((prev) => [req, ...prev]);
        setReqPositionTitle("");
        setReqHeadcount(1);
        setReqReason("");
        showToast(tr("Hiring request sent"), "success");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't send the request"), "danger"))
      .finally(() => setReqSubmitting(false));
  }

  function handleDecideRequest(id: string, decision: "approved" | "rejected") {
    setDecidingRequestId(id);
    decideRecruitmentRequest(id, decision)
      .then((updated) => {
        setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        showToast(decision === "approved" ? tr("Hiring request approved") : tr("Hiring request rejected"), "success");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't save the change"), "danger"))
      .finally(() => setDecidingRequestId(null));
  }

  function handleToggleStatus(post: JobPostingItem) {
    const nextStatus = post.status === "open" ? "closed" : "open";
    updateJobPosting(post.id, { status: nextStatus })
      .then((updated) => {
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        showToast(nextStatus === "closed" ? tr("Job post closed") : tr("Job post reopened"), "success");
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't change the status"), "danger"));
  }

  function handleCopyLink(post: JobPostingItem) {
    const url = `${window.location.origin}/apply/${post.public_token}`;
    navigator.clipboard
      .writeText(url)
      .then(() => showToast(tr("Public application link copied"), "success"))
      .catch(() => showToast(tr("Couldn't copy the link. Copy it manually."), "danger"));
  }

  function handleToggleCandidates(post: JobPostingItem) {
    if (expandedJobId === post.id) {
      setExpandedJobId(null);
      return;
    }
    setExpandedJobId(post.id);
    if (!candidatesByJob[post.id]) {
      getCandidates(post.id)
        .then((cs) => setCandidatesByJob((prev) => ({ ...prev, [post.id]: cs })))
        .catch(() => showToast(tr("Couldn't load candidates"), "danger"));
    }
  }

  function patchCandidate(jobId: string, candidateId: string, patch: Partial<{ stage: CandidateStage; interview_at: string | null; rating: number | null }>) {
    updateCandidate(candidateId, patch)
      .then((updated) => {
        setCandidatesByJob((prev) => ({
          ...prev,
          [jobId]: (prev[jobId] || []).map((c) => (c.id === updated.id ? updated : c)),
        }));
      })
      .catch((err) => showToast(err instanceof Error ? err.message : tr("Couldn't update the candidate"), "danger"));
  }

  return (
    <AppShellPage initialNavId="recruitment">
      <div className="page-head">
        <h1>{tr("Recruitment")}</h1>
        <p className="page-sub">
          {tr("Create a post, let")}{" "}<b>{tr("AI write the job description")}</b>{tr(", share the")}{" "}<b>{tr("public application link")}</b> {tr("(CVs arrive automatically), copy the text to job boards, then manage the")}{" "}<b>{tr("CV pipeline")}</b> {tr("and")}{" "}<b>{tr("schedule interviews")}</b>.
        </p>
      </div>

      <Panel>
        <div className="panel-h">{tr("Hiring requests from departments")}</div>

        {requests.length === 0 ? (
          <p className="muted" style={{ fontSize: 13, padding: "4px 0" }}>{tr("No requests yet.")}</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
            {requests.map((r) => (
              <div
                key={r.id}
                style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  fontSize: 13, padding: "8px 10px", borderRadius: 8, background: "var(--bg, #F7F7F3)",
                  border: "1px solid var(--line, #E1E1D9)", gap: 10, flexWrap: "wrap",
                }}
              >
                <div>
                  <b>{r.position_title}</b> × {r.headcount} — <span className="muted">{r.department_name}</span>
                  {r.reason && <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{r.reason}</div>}
                  <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>
                    {tr("Sent by")}{" "}{r.requested_by_name || "—"}
                    {r.status !== "pending" && r.decided_by_name && tr(" · {{p0}} by {{p1}}", { p0: r.status === "approved" ? tr("Approved") : tr("Rejected"), p1: r.decided_by_name })}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Chip
                    label={REQUEST_STATUS_LABELS[r.status]}
                    variant={r.status === "approved" ? "done" : r.status === "rejected" ? "late" : "in_progress"}
                  />
                  {r.status === "pending" && canApproveRequests && (
                    <>
                      <Button size="sm" variant="primary" disabled={decidingRequestId === r.id} onClick={() => handleDecideRequest(r.id, "approved")}>
                        {tr("Approve")}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={decidingRequestId === r.id} onClick={() => handleDecideRequest(r.id, "rejected")}>
                        {tr("Reject")}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmitRequest} className="settings-form" style={{ maxWidth: 760 }}>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <label style={{ flex: 2, minWidth: 200 }}>
              {tr("Department")}
              <select value={reqDeptId} onChange={(e) => setReqDeptId(e.target.value)}>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </label>
            <label style={{ flex: 3, minWidth: 220 }}>
              {tr("Position needed")}
              <input type="text" value={reqPositionTitle} onChange={(e) => setReqPositionTitle(e.target.value)} placeholder={tr("e.g. Sales executive")} />
            </label>
            <label style={{ flex: 1, minWidth: 100 }}>
              {tr("Headcount")}
              <input type="number" min={1} value={reqHeadcount} onChange={(e) => setReqHeadcount(Math.max(1, Number(e.target.value) || 1))} />
            </label>
          </div>
          <label>
            {tr("Reason or note (optional)")}
            <input type="text" value={reqReason} onChange={(e) => setReqReason(e.target.value)} placeholder={tr("e.g. Expanding into the southern market")} />
          </label>
          <Button variant="primary" type="submit" disabled={reqSubmitting} style={{ alignSelf: "flex-start" }}>
            {reqSubmitting ? tr("Sending…") : tr("Send hiring request")}
          </Button>
        </form>
      </Panel>

      <Panel>
        <div className="panel-h">{tr("New job post")}</div>
        <form onSubmit={handleCreatePost} className="settings-form" style={{ maxWidth: 760 }}>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <label style={{ flex: 2, minWidth: 220 }}>
              <span>{tr("Position")}{" "}<span className="text-red-500">*</span></span>
              <input type="text" placeholder={tr("e.g. Sales executive")} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label style={{ flex: 1, minWidth: 140 }}>
              {tr("Department")}
              <select value={deptId} onChange={(e) => setDeptId(e.target.value)}>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ flex: 1, minWidth: 140 }}>
              {tr("Level")}
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            {tr("Requirements or notes for the AI (optional)")}
            <input type="text" placeholder={tr("e.g. 2 years' experience, conversational English, Excel")} value={reqs} onChange={(e) => setReqs(e.target.value)} />
          </label>

          <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "6px 0" }}>
            <Button type="button" variant="ghost" size="sm" onClick={handleAiGenerateJd} disabled={isAiGenerating}>
              {isAiGenerating ? tr("AI is writing…") : tr("Write with AI")}
            </Button>
          </div>

          <label>
            {tr("Job description")}
            <textarea rows={8} placeholder={tr("Click 'Write with AI' or type your own…")} value={jd} onChange={(e) => setJd(e.target.value)} />
          </label>

          <label>
            {tr("Channels (optional, comma-separated)")}
            <input type="text" placeholder="TopCV, VietnamWorks, LinkedIn, Facebook" value={channels} onChange={(e) => setChannels(e.target.value)} />
          </label>

          <Button variant="primary" type="submit" disabled={isSubmitting} style={{ alignSelf: "flex-start", marginTop: 8 }}>
            {tr("Publish post")}
          </Button>
        </form>
      </Panel>

      <Panel>
        <div className="panel-h">{tr("Job posts")}</div>
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>{tr("Loading…")}</div>
        ) : posts.length === 0 ? (
          <p className="muted" style={{ fontSize: 13, padding: "8px 0" }}>
            {tr("No job posts yet. Create the first one above.")}
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
            {posts.map((post) => (
              <div key={post.id} style={{ padding: "12px 16px", borderRadius: 10, border: "1px solid var(--line)", background: "var(--bg)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <b style={{ fontSize: 15 }}>{post.title}</b>
                    <span
                      style={{
                        fontSize: 11,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: post.status === "open" ? "#10B98118" : "#EF444418",
                        color: post.status === "open" ? "#10B981" : "#EF4444",
                      }}
                    >
                      {post.status === "open" ? tr("Open") : tr("Closed")}
                    </span>
                    <span className="muted" style={{ fontSize: 12 }}>
                      · {post.candidate_count} candidates
                    </span>
                  </div>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {new Date(post.created_at).toLocaleDateString("en-GB")}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  {tr("Department:")}{" "}{post.department || "—"} {tr("• Level:")}{" "}{post.level || "—"} {tr("• Channels:")}{" "}{post.channels || "—"}
                </div>

                <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                  <Button size="sm" variant="ghost" onClick={() => handleCopyLink(post)}>
                    {tr("Copy application link")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleToggleStatus(post)}>
                    {post.status === "open" ? tr("Close post") : tr("Reopen post")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleToggleCandidates(post)}>
                    {expandedJobId === post.id ? tr("Hide candidates") : tr("Show candidates")}
                  </Button>
                </div>

                {post.jd && (
                  <pre
                    style={{
                      whiteSpace: "pre-wrap",
                      fontSize: 12,
                      background: "var(--panel)",
                      padding: 10,
                      borderRadius: 8,
                      border: "1px solid var(--line)",
                      marginTop: 8,
                    }}
                  >
                    {post.jd}
                  </pre>
                )}

                {expandedJobId === post.id && (
                  <div className="table-wrap" style={{ marginTop: 10 }}>
                    <table className="task-table">
                      <thead>
                        <tr>
                          <th>{tr("Candidate")}</th>
                          <th>{tr("Contact")}</th>
                          <th>CV</th>
                          <th>{tr("Stage")}</th>
                          <th>{tr("Interview")}</th>
                          <th>{tr("Rating")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(candidatesByJob[post.id] || []).length === 0 ? (
                          <tr>
                            <td colSpan={6} className="muted" style={{ textAlign: "center", padding: 12 }}>
                              {tr("No CVs submitted yet.")}
                            </td>
                          </tr>
                        ) : (
                          (candidatesByJob[post.id] || []).map((c) => (
                            <tr key={c.id}>
                              <td>{c.full_name}</td>
                              <td className="muted" style={{ fontSize: 12 }}>
                                {c.email || "—"} {c.phone ? `· ${c.phone}` : ""}
                              </td>
                              <td>
                                {c.cv_file_url ? (
                                  <a href={c.cv_file_url} target="_blank" rel="noreferrer">
                                    {tr("View CV")}
                                  </a>
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td>
                                <select value={c.stage} onChange={(e) => patchCandidate(post.id, c.id, { stage: e.target.value as CandidateStage })}>
                                  {(Object.keys(STAGE_LABELS) as CandidateStage[]).map((s) => (
                                    <option key={s} value={s}>
                                      {STAGE_LABELS[s]}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <input
                                  type="datetime-local"
                                  value={c.interview_at ? c.interview_at.slice(0, 16) : ""}
                                  onChange={(e) => patchCandidate(post.id, c.id, { interview_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
                                  style={{ padding: "4px 6px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 12 }}
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  min={0}
                                  max={10}
                                  step={0.5}
                                  value={c.rating ?? ""}
                                  onChange={(e) => patchCandidate(post.id, c.id, { rating: e.target.value === "" ? null : Number(e.target.value) })}
                                  style={{ width: 60, padding: "4px 6px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 12 }}
                                />
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>
    </AppShellPage>
  );
}
