import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import type { ClientItem, ClientStatus, StageStatus, ClientStages } from "../../api/clients";
import type { EmployeeListItem } from "../../api/employees";
import type { ProjectOptionItem } from "../../api/projects";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";

interface ClientDetailProps {
  client: ClientItem;
  employees: EmployeeListItem[];
  projects: ProjectOptionItem[];
  onPatch: (patch: {
    status?: ClientStatus;
    owner_id?: string | null;
    contract_info?: string;
    notes?: string;
    source?: string;
    linked_project_id?: string | null;
    stages?: Partial<ClientStages>;
  }) => void;
  onAddComment: (content: string) => void;
}

const STAGES_CONFIG: { key: keyof ClientStages; label: string }[] = [
  { key: "rnd", label: "R&D" },
  { key: "define", label: tr("Define") },
  { key: "suggest", label: tr("Suggest & Select") },
  { key: "solution", label: tr("Solution") },
];

export function ClientDetail({ client, employees, projects, onPatch, onAddComment }: ClientDetailProps) {
  const { showToast } = useToast();
  const [contractInfo, setContractInfo] = useState(client.contract_info || "");
  const [notes, setNotes] = useState(client.notes || "");
  const [shareEmail, setShareEmail] = useState("");
  const [newComment, setNewComment] = useState("");
  const [linkProjectId, setLinkProjectId] = useState("0");

  useEffect(() => {
    setContractInfo(client.contract_info || "");
    setNotes(client.notes || "");
    setShareEmail("");
    setNewComment("");
    setLinkProjectId("0");
  }, [client.id]);

  const handleStageChange = (stageKey: keyof ClientStages, nextStatus: StageStatus) => {
    onPatch({ stages: { [stageKey]: nextStatus } });
  };

  const handleAddComment = () => {
    if (!newComment.trim()) return;
    onAddComment(newComment.trim());
    setNewComment("");
  };

  return (
    <div className="cl-detail">
      <div className="cl-d-head">
        <div>
          <h2 className="cl-d-name">{client.name}</h2>
          <div className="cl-d-sub">
            {client.contact_name} ({client.contact_role}) · {client.phone}
          </div>
        </div>
        <div className="cl-d-src muted">{client.source || tr("Added manually")}</div>
      </div>

      <div className="cl-d-row3">
        <label className="cl-fld">
          {tr("Status")}
          <select value={client.status} onChange={(e) => onPatch({ status: e.target.value as ClientStatus })}>
            <option value="lead">{tr("Lead")}</option>
            <option value="active">{tr("Active")}</option>
            <option value="closed">{tr("Won")}</option>
            <option value="lost">{tr("Lost")}</option>
          </select>
        </label>
        <label className="cl-fld">
          {tr("Account owner")}
          <select value={client.owner_id ?? ""} onChange={(e) => onPatch({ owner_id: e.target.value || null })}>
            <option value="">{tr("— Unassigned —")}</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.full_name}
              </option>
            ))}
          </select>
        </label>
        <label className="cl-fld">
          {tr("Contract")}
          <input
            value={contractInfo}
            placeholder={tr("e.g. Signed Jul 15, value…")}
            onChange={(e) => setContractInfo(e.target.value)}
            onBlur={() => onPatch({ contract_info: contractInfo })}
          />
        </label>
      </div>

      <div className="cl-sec">
        <div className="cl-sec-h">{tr("Delivery process: which steps are done or in progress")}</div>
        <div className="cl-stages">
          {STAGES_CONFIG.map(({ key, label }) => (
            <div key={key} className="cl-stage">
              <div className="cl-stage-name">{label}</div>
              <div className="cl-stage-btns">
                <button type="button" className={`cl-stbtn ${client.stages[key] === "pending" ? "on cl-sp" : ""}`} onClick={() => handleStageChange(key, "pending")}>
                  {tr("Not started")}
                </button>
                <button type="button" className={`cl-stbtn ${client.stages[key] === "doing" ? "on cl-sd" : ""}`} onClick={() => handleStageChange(key, "doing")}>
                  {tr("In progress")}
                </button>
                <button type="button" className={`cl-stbtn ${client.stages[key] === "done" ? "on cl-sx" : ""}`} onClick={() => handleStageChange(key, "done")}>
                  {tr("Done")}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="cl-sec">
        <div className="cl-sec-h">{tr("Linked project")}</div>
        <p className="muted">{client.linked_project_name ? tr("Linked project: {{p0}}", { p0: client.linked_project_name }) : tr("No project linked yet.")}</p>
        <div className="cl-link-row">
          <select value={linkProjectId} onChange={(e) => setLinkProjectId(e.target.value)}>
            <option value="0">{tr("+ Link an existing project…")}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (linkProjectId === "0") return;
              onPatch({ linked_project_id: linkProjectId });
              showToast(tr("Project linked"), "success");
            }}
          >
            {tr("Link")}
          </Button>
        </div>
      </div>

      <div className="cl-sec">
        <div className="cl-sec-h">{tr("Share with the client (email verification)")}</div>
        <div className="cl-share-note">{tr("The client gets an email, confirms their address, then uses the portal to message you and see what they need.")}</div>
        <div className="cl-link-row">
          <input type="email" placeholder="email@khachhang.com" value={shareEmail} onChange={(e) => setShareEmail(e.target.value)} />
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              if (!shareEmail.trim()) {
                showToast(tr("Enter the client's email"), "danger");
                return;
              }
              // TODO: gửi email verify thật — cần cấu hình SMTP + cổng khách hàng công khai
              // (chưa có hạ tầng email trong hệ thống). Hiện chỉ là demo UI.
              showToast(tr("Verification invite sent to {{p0}}", { p0: shareEmail }), "success");
              setShareEmail("");
            }}
          >
            {tr("Send invite")}
          </Button>
        </div>
      </div>

      <div className="cl-sec">
        <div className="cl-sec-h">{tr("Internal notes")}</div>
        <textarea className="cl-note" placeholder={tr("Internal notes (the client can't see these)…")} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => onPatch({ notes })} />
      </div>

      <div className="cl-sec">
        <div className="cl-sec-h">
          {tr("Conversation")}{" "}<small className="muted">{tr("(team + verified client)")}</small>
        </div>
        <div className="cl-comments">
          {client.comments && client.comments.length ? (
            client.comments.map((comment) => (
              <div key={comment.id} className="cl-comment">
                <Avatar name={comment.author_name} size={24} />
                <div>
                  <b>{comment.author_name}</b> <small className="muted">· {new Date(comment.created_at).toLocaleString("en-GB")}</small>
                  <p>{comment.content}</p>
                </div>
              </div>
            ))
          ) : (
            <div className="muted">{tr("No messages yet.")}</div>
          )}
        </div>
        <div className="cl-cmt-form">
          <textarea
            rows={2}
            placeholder={tr("Write a message… (Ctrl+Enter to send)")}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            onKeyDown={(e) => {
              if (e.ctrlKey && e.key === "Enter") {
                e.preventDefault();
                handleAddComment();
              }
            }}
          />
          <Button variant="primary" size="sm" onClick={handleAddComment}>
            {tr("Send")}
          </Button>
        </div>
      </div>
    </div>
  );
}
