import { tr } from "@/i18n";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HeroBanner } from "./HeroBanner/HeroBanner";
import { ConversationBar } from "./ConversationBar";
import { ComposerRow } from "./Composer/ComposerRow";
import { FileChip } from "./Composer/FileChip";
import { ModelPicker } from "./Composer/ModelPicker";
import { ChatWindow } from "./Chat/ChatWindow";
import { AttentionPanel } from "./AttentionPanel/AttentionPanel";
import { Panel } from "../../components/ui/Panel";
import { useToast } from "../../components/ui/Toast";
import { useAuth } from "../../auth/AuthContext";
import { uploadFile } from "../../api/events";
import { updateMyAvatar } from "../../api/auth";
import { getTasksList, remindTask } from "../../api/tasks";
import { listProposals, decideProposal, formatAmountVi } from "../../api/proposals";
import {
  listConversations,
  createConversation,
  deleteConversation,
  getMessages,
  sendMessage,
  getAssistantModels,
  type Conversation,
  type AssistantMessage,
  type AiModelOption,
  type AiProvider,
} from "../../api/assistant";
import type { AttnCategory, AttentionItem, ChatMessage, UserProfile } from "../../types/assistant";

interface PendingAttachment {
  name: string;
  url: string | null;
  uploading: boolean;
}

const FEATURE_PREFILLS: Record<string, string> = {
  assign_task: tr("Assign a task to "),
  create_meeting: tr("Create a meeting: "),
  personal_reminder: tr("Remind me to "),
  create_report: tr("Summarise the progress of my tasks and projects this week"),
  clevel_advisor: tr("As an advisor (CFO, CTO, CMO…), analyse this for me: "),
  today_tasks: tr("What do I need to do today?"),
  read_image: tr("Read the text in the image I attached and summarise it for me."),
};

/**
 * AssistantWrap
 * Wrapper chính của tính năng Trợ lý: quản lý phiên hội thoại (nhiều phiên),
 * lịch sử tin nhắn và gửi/nhận tin nhắn thật qua backend (assistant app,
 * function-calling tools) — không còn phản hồi giả lập. Panel "việc cần để ý"
 * lấy dữ liệu thật từ Đề xuất chờ duyệt + Công việc trễ hạn toàn công ty.
 * Thẻ HTML gốc: <div id=assistant class=assistant-wrap data-thread=0>
 * CSS gốc tham chiếu: .assistant-wrap
 */
export interface AssistantWrapProps {
  threadId: string;
  user: UserProfile;
  quote: string;
}

function toChatMessage(m: AssistantMessage): ChatMessage {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    attachmentUrl: m.attachment_url,
    attachmentName: m.attachment_name,
    createdAt: m.created_at,
  };
}

const PROVIDER_STORAGE_KEY = "assistant:provider";

function loadSavedProvider(): AiProvider | null {
  try {
    const v = localStorage.getItem(PROVIDER_STORAGE_KEY);
    return v === "cloud" || v === "groq" || v === "local" ? v : null;
  } catch {
    return null;
  }
}

function sortByUpdatedDesc(list: Conversation[]): Conversation[] {
  return [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

function daysLate(dueDate: string): number {
  const due = new Date(dueDate + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(1, Math.round((today.getTime() - due.getTime()) / 86400000));
}

export function AssistantWrap({ threadId, user, quote }: AssistantWrapProps) {
  const { employee, refetch } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const canApproveProposals = employee?.companies?.[0]?.can_approve_proposals ?? false;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatValue, setChatValue] = useState("");
  const [attachedFile, setAttachedFile] = useState<PendingAttachment | null>(null);
  const [sending, setSending] = useState(false);
  const [attentionCategories, setAttentionCategories] = useState<AttnCategory[]>([]);
  const [attentionItems, setAttentionItems] = useState<AttentionItem[]>([]);
  const [models, setModels] = useState<AiModelOption[]>([]);
  const [provider, setProvider] = useState<AiProvider>("cloud");

  useEffect(() => {
    getAssistantModels()
      .then((res) => {
        setModels(res.models);
        const saved = loadSavedProvider();
        const savedAvailable = res.models.some((m) => m.id === saved && m.available);
        setProvider(saved && savedAvailable ? saved : res.default);
      })
      .catch(() => {
        // Không lấy được danh sách model -> ẩn nút chọn, backend dùng model mặc định.
      });
  }, []);

  function handleChangeProvider(next: AiProvider) {
    setProvider(next);
    try {
      localStorage.setItem(PROVIDER_STORAGE_KEY, next);
    } catch {
      // Trình duyệt chặn localStorage: vẫn dùng lựa chọn trong phiên hiện tại.
    }
  }

  const loadAttentionData = useCallback(async () => {
    if (!companyId) return;
    try {
      const [proposals, taskRes] = await Promise.all([
        canApproveProposals ? listProposals(companyId, "pending") : Promise.resolve([]),
        getTasksList("all", { company_id: companyId, flag_filter: "overdue", ordering: "due_date", limit: 20 }),
      ]);

      const approveItems: AttentionItem[] = proposals.map((p) => ({
        id: p.id,
        category: "approve",
        title: p.title,
        meta: formatAmountVi(p.amount),
      }));
      const lateItems: AttentionItem[] = taskRes.results.map((t) => ({
        id: t.id,
        category: "late",
        title: t.name,
        meta: t.due_date ? tr("{{p0}} days late", { p0: daysLate(t.due_date) }) : tr("Overdue"),
      }));

      const categories: AttnCategory[] = [];
      if (approveItems.length) categories.push({ key: "approve", label: tr("Awaiting approval"), count: approveItems.length });
      if (lateItems.length) categories.push({ key: "late", label: tr("Late or blocked"), count: lateItems.length });

      setAttentionCategories(categories);
      setAttentionItems([...approveItems, ...lateItems]);
    } catch {
      // Không chặn trang Trợ lý nếu panel "việc cần để ý" tải lỗi.
    }
  }, [companyId, canApproveProposals]);

  useEffect(() => {
    loadAttentionData();
  }, [loadAttentionData]);

  async function handleAttentionAction(item: AttentionItem, action: "primary" | "secondary") {
    if (item.category === "approve") {
      try {
        await decideProposal(item.id, action === "primary" ? "approved" : "rejected");
        setAttentionItems((prev) => prev.filter((i) => i.id !== item.id));
        setAttentionCategories((prev) =>
          prev
            .map((c) => (c.key === "approve" ? { ...c, count: c.count - 1 } : c))
            .filter((c) => c.count > 0)
        );
        showToast(action === "primary" ? tr("Approved: {{p0}}", { p0: item.title }) : tr("Rejected: {{p0}}", { p0: item.title }), action === "primary" ? "success" : "default");
      } catch (err) {
        showToast(err instanceof Error ? err.message : tr("Couldn't process the proposal"), "danger");
      }
      return;
    }

    if (action === "secondary") {
      navigate(`/tasks?task_id=${item.id}`);
      return;
    }
    try {
      await remindTask(item.id);
      showToast(tr("Reminder sent: {{p0}}", { p0: item.title }), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't send the reminder"), "danger");
    }
  }

  async function handleChangeAvatar(file: File) {
    try {
      const uploaded = await uploadFile(file);
      await updateMyAvatar(uploaded.url);
      await refetch();
      showToast(tr("Profile photo updated"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't change the profile photo"), "danger");
    }
  }

  async function handleAttachFile(file: File) {
    setAttachedFile({ name: file.name, url: null, uploading: true });
    try {
      const res = await uploadFile(file);
      setAttachedFile({ name: res.name || file.name, url: res.url, uploading: false });
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Upload failed"), "danger");
      setAttachedFile(null);
    }
  }

  // Mỗi lần vào trang Trợ lý (kể cả sau khi đăng nhập lại) đều bắt đầu bằng 1 cuộc trò
  // chuyện MỚI (trống) — không tự resume cuộc trò chuyện gần nhất. Danh sách hội thoại cũ
  // vẫn tải về để hiển thị trong ConversationBar, người dùng tự chọn nếu muốn xem lại.
  useEffect(() => {
    if (!companyId) return;
    listConversations(companyId)
      .then((convos) => setConversations(convos))
      .catch(() => showToast(tr("Couldn't load conversations"), "danger"));
  }, [companyId, showToast]);

  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }
    getMessages(activeConversationId)
      .then((msgs) => setMessages(msgs.map(toChatMessage)))
      .catch(() => showToast(tr("Couldn't load the conversation history"), "danger"));
  }, [activeConversationId, showToast]);

  const handleNewConversation = useCallback(async () => {
    if (!companyId) return;
    try {
      const convo = await createConversation(companyId);
      setConversations((prev) => sortByUpdatedDesc([convo, ...prev]));
      setActiveConversationId(convo.id);
    } catch {
      showToast(tr("Couldn't start a new conversation"), "danger");
    }
  }, [companyId, showToast]);

  const handleDeleteConversation = useCallback(
    async (id: string) => {
      try {
        await deleteConversation(id);
        setConversations((prev) => prev.filter((c) => c.id !== id));
        if (id === activeConversationId) {
          setActiveConversationId((prev) => {
            const remaining = conversations.filter((c) => c.id !== prev);
            return remaining[0]?.id ?? null;
          });
        }
      } catch {
        showToast(tr("Couldn't delete the conversation"), "danger");
      }
    },
    [activeConversationId, conversations, showToast]
  );

  async function handleSend(overrideContent?: string) {
    const content = (overrideContent ?? chatValue).trim();
    const attachment = attachedFile && !attachedFile.uploading && attachedFile.url
      ? { url: attachedFile.url, name: attachedFile.name }
      : null;
    if ((!content && !attachment) || !companyId || sending || attachedFile?.uploading) return;

    setChatValue("");
    setAttachedFile(null);

    let convoId = activeConversationId;
    if (!convoId) {
      try {
        const convo = await createConversation(companyId);
        setConversations((prev) => sortByUpdatedDesc([convo, ...prev]));
        setActiveConversationId(convo.id);
        convoId = convo.id;
      } catch {
        showToast(tr("Couldn't start a new conversation"), "danger");
        return;
      }
    }

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content,
      attachmentUrl: attachment?.url ?? null,
      attachmentName: attachment?.name ?? null,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    try {
      const res = await sendMessage(convoId, content, attachment, models.length ? provider : undefined);
      setMessages((prev) => [...prev, toChatMessage(res.message)]);
      setConversations((prev) => sortByUpdatedDesc(prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))));
    } catch (err) {
      const detail = err instanceof Error ? err.message : tr("Something went wrong");
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant", content: `⚠️ ${detail}`, createdAt: new Date().toISOString() },
      ]);
      showToast(detail, "danger");
    } finally {
      setSending(false);
    }
  }

  const pendingTasksCount = attentionItems.length;

  return (
    <div className="assistant-wrap" id="assistant" data-thread={threadId}>
      <HeroBanner user={user} pendingTasksCount={pendingTasksCount} quote={quote} onChangeAvatar={handleChangeAvatar} />

      <AttentionPanel
        totalCount={pendingTasksCount}
        categories={attentionCategories}
        items={attentionItems}
        onAction={handleAttentionAction}
      />

      {companyId ? (
        <>
          <ConversationBar
            conversations={conversations}
            activeId={activeConversationId}
            onSelect={setActiveConversationId}
            onCreate={handleNewConversation}
            onDelete={handleDeleteConversation}
          />
          <ChatWindow
            messages={messages}
            sending={sending}
            userAvatarUrl={user.avatarUrl}
            onSuggestion={(text) => handleSend(text)}
          />

          <div className="composer-dock">
            <ModelPicker models={models} value={provider} onChange={handleChangeProvider} disabled={sending} />
            {attachedFile && (
              <FileChip
                fileName={attachedFile.uploading ? tr("{{p0}} (uploading…)", { p0: attachedFile.name }) : attachedFile.name}
                onRemove={() => setAttachedFile(null)}
              />
            )}
            <ComposerRow
              value={chatValue}
              onChange={setChatValue}
              onSend={() => handleSend()}
              onAttachFile={handleAttachFile}
              onSelectFeature={(opt) => setChatValue(FEATURE_PREFILLS[opt.id] ?? "")}
              onSearchClick={() => showToast(tr("Search is coming soon"), "default")}
              disabled={sending || attachedFile?.uploading}
              canSend={Boolean(attachedFile?.url)}
            />
          </div>
        </>
      ) : (
        <Panel style={{ marginTop: 20 }}>{tr("You're not part of a company yet, so the AI assistant isn't available.")}</Panel>
      )}
    </div>
  );
}
