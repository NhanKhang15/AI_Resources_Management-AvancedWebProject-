import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HeroBanner } from "./HeroBanner/HeroBanner";
import { ConversationBar } from "./ConversationBar";
import { ComposerRow } from "./Composer/ComposerRow";
import { FileChip } from "./Composer/FileChip";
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
  type Conversation,
  type AssistantMessage,
} from "../../api/assistant";
import type { AttnCategory, AttentionItem, ChatMessage, UserProfile } from "../../types/assistant";

interface PendingAttachment {
  name: string;
  url: string | null;
  uploading: boolean;
}

const FEATURE_PREFILLS: Record<string, string> = {
  assign_task: "Giao việc cho ",
  create_meeting: "Tạo cuộc họp: ",
  personal_reminder: "Nhắc tôi ",
  create_report: "Tổng hợp báo cáo tiến độ công việc/dự án của tôi tuần này",
  clevel_advisor: "Với vai trò cố vấn (CFO/CTO/CMO...), hãy phân tích giúp tôi: ",
  today_tasks: "Hôm nay tôi cần làm gì?",
  read_image: "Đọc nội dung/chữ viết trong ảnh tôi đính kèm (bấm 📎 để đính kèm ảnh) và tóm tắt giúp tôi.",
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
        meta: t.due_date ? `Trễ ${daysLate(t.due_date)} ngày` : "Trễ hạn",
      }));

      const categories: AttnCategory[] = [];
      if (approveItems.length) categories.push({ key: "approve", label: "🖐️ Chờ duyệt", count: approveItems.length });
      if (lateItems.length) categories.push({ key: "late", label: "🔥 Trễ / vướng", count: lateItems.length });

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
        showToast(action === "primary" ? `Đã duyệt: ${item.title}` : `Đã từ chối: ${item.title}`, action === "primary" ? "success" : "default");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Không xử lý được đề xuất", "danger");
      }
      return;
    }

    if (action === "secondary") {
      navigate(`/tasks?task_id=${item.id}`);
      return;
    }
    try {
      await remindTask(item.id);
      showToast(`Đã gửi nhắc hẹn: ${item.title}`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không gửi được nhắc hẹn", "danger");
    }
  }

  async function handleChangeAvatar(file: File) {
    try {
      const uploaded = await uploadFile(file);
      await updateMyAvatar(uploaded.url);
      await refetch();
      showToast("Đã cập nhật ảnh đại diện", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Đổi ảnh đại diện thất bại", "danger");
    }
  }

  async function handleAttachFile(file: File) {
    setAttachedFile({ name: file.name, url: null, uploading: true });
    try {
      const res = await uploadFile(file);
      setAttachedFile({ name: res.name || file.name, url: res.url, uploading: false });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Tải file lên thất bại", "danger");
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
      .catch(() => showToast("Không tải được danh sách cuộc trò chuyện", "danger"));
  }, [companyId, showToast]);

  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }
    getMessages(activeConversationId)
      .then((msgs) => setMessages(msgs.map(toChatMessage)))
      .catch(() => showToast("Không tải được lịch sử hội thoại", "danger"));
  }, [activeConversationId, showToast]);

  const handleNewConversation = useCallback(async () => {
    if (!companyId) return;
    try {
      const convo = await createConversation(companyId);
      setConversations((prev) => sortByUpdatedDesc([convo, ...prev]));
      setActiveConversationId(convo.id);
    } catch {
      showToast("Không tạo được cuộc trò chuyện mới", "danger");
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
        showToast("Không xoá được cuộc trò chuyện", "danger");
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
        showToast("Không tạo được cuộc trò chuyện mới", "danger");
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
      const res = await sendMessage(convoId, content, attachment);
      setMessages((prev) => [...prev, toChatMessage(res.message)]);
      setConversations((prev) => sortByUpdatedDesc(prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))));
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Đã có lỗi xảy ra";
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
            {attachedFile && (
              <FileChip
                fileName={attachedFile.uploading ? `${attachedFile.name} (đang tải lên…)` : attachedFile.name}
                onRemove={() => setAttachedFile(null)}
              />
            )}
            <ComposerRow
              value={chatValue}
              onChange={setChatValue}
              onSend={() => handleSend()}
              onAttachFile={handleAttachFile}
              onSelectFeature={(opt) => setChatValue(FEATURE_PREFILLS[opt.id] ?? "")}
              onSearchClick={() => showToast("Tìm kiếm đang được phát triển", "default")}
              disabled={sending || attachedFile?.uploading}
              canSend={Boolean(attachedFile?.url)}
            />
          </div>
        </>
      ) : (
        <Panel style={{ marginTop: 20 }}>Bạn chưa thuộc công ty nào nên chưa thể dùng Trợ lý AI.</Panel>
      )}
    </div>
  );
}
