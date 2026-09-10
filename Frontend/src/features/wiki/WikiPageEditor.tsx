import { useState } from "react";
import { Panel } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import { useToast } from "../../components/ui/Toast";
import { aiAssistWiki, type WikiPageItem } from "../../api/wiki";
import { useAuth } from "../../auth/AuthContext";

export interface WikiPageDraft {
  icon: string;
  title: string;
  content: string;
  parent_id: string | null;
  is_public: boolean;
}

export interface WikiPageEditorProps {
  initial: WikiPageDraft;
  otherPages: WikiPageItem[];
  isNew: boolean;
  onSave: (draft: WikiPageDraft) => void | Promise<void>;
  onCancel: () => void;
  onDelete?: () => void;
}

export function WikiPageEditor({ initial, otherPages, isNew, onSave, onCancel, onDelete }: WikiPageEditorProps) {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [icon, setIcon] = useState(initial.icon);
  const [title, setTitle] = useState(initial.title);
  const [content, setContent] = useState(initial.content);
  const [parentId, setParentId] = useState<string | null>(initial.parent_id);
  const [isPublic, setIsPublic] = useState(initial.is_public);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  async function handleAiAssist() {
    if (!companyId) return;
    const instruction = window.prompt(
      content.trim() ? "Nhờ AI viết thêm/mở rộng nội dung — nhập yêu cầu:" : "Nhờ AI viết nội dung cho trang này — nhập chủ đề/yêu cầu:"
    );
    if (!instruction || !instruction.trim()) return;
    setAiLoading(true);
    try {
      const res = await aiAssistWiki({ company_id: companyId, title, existing_content: content, instruction: instruction.trim() });
      setContent(res.content);
      showToast("AI đã viết xong nội dung", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "AI viết nội dung thất bại", "danger");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSave() {
    if (!title.trim()) {
      showToast("Vui lòng nhập tiêu đề", "danger");
      return;
    }
    setSaving(true);
    try {
      await onSave({ icon: icon.trim() || "📄", title: title.trim(), content, parent_id: parentId, is_public: isPublic });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title={isNew ? "✨ Tạo trang" : "✏️ Sửa trang"} style={{ flex: 1, minWidth: 320 }}>
      <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
        <label style={{ width: 70 }}>
          Icon
          <input type="text" value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={4} />
        </label>
        <label style={{ flex: 1 }}>
          Tiêu đề
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Quy trình onboarding" />
        </label>
      </div>

      <label style={{ display: "block", marginBottom: 12 }}>
        Trang cha
        <select value={parentId ?? ""} onChange={(e) => setParentId(e.target.value || null)}>
          <option value="">— (Trang gốc) —</option>
          {otherPages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.icon} {p.title}
            </option>
          ))}
        </select>
      </label>

      <Button onClick={handleAiAssist} disabled={aiLoading} style={{ marginBottom: 12 }}>
        {aiLoading ? "AI đang viết..." : "🤖 Nhờ AI viết/mở rộng"}
      </Button>

      <label style={{ display: "block", marginBottom: 4 }}>
        Nội dung (markdown: <code>#&nbsp;tiêu đề</code>, <code>**đậm**</code>, <code>-&nbsp;danh sách</code>, <code>[link](url)</code>)
      </label>
      <textarea rows={14} value={content} onChange={(e) => setContent(e.target.value)} style={{ width: "100%", fontFamily: "monospace", fontSize: 13 }} />

      <label style={{ display: "flex", alignItems: "center", gap: 8, margin: "12px 0" }}>
        <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
        Công khai cho toàn công ty
      </label>

      <div style={{ display: "flex", gap: 10 }}>
        <Button variant="primary" onClick={handleSave} disabled={saving}>
          💾 {saving ? "Đang lưu..." : "Lưu"}
        </Button>
        <Button onClick={onCancel}>Huỷ</Button>
        {onDelete && (
          <Button variant="reject" onClick={onDelete} style={{ marginLeft: "auto" }}>
            🗑 Xoá
          </Button>
        )}
      </div>
    </Panel>
  );
}
