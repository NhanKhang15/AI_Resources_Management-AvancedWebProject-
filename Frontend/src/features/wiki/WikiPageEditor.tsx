import { tr } from "@/i18n";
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
      content.trim() ? tr("Ask the AI to expand this page. What should it add?") : tr("Ask the AI to write this page. What's the topic?")
    );
    if (!instruction || !instruction.trim()) return;
    setAiLoading(true);
    try {
      const res = await aiAssistWiki({ company_id: companyId, title, existing_content: content, instruction: instruction.trim() });
      setContent(res.content);
      showToast(tr("The AI finished writing"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("The AI couldn't write the content"), "danger");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSave() {
    if (!title.trim()) {
      showToast(tr("Enter a title"), "danger");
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
    <Panel title={isNew ? tr("New page") : tr("Edit page")} style={{ flex: 1, minWidth: 320 }}>
      <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
        <label style={{ width: 70 }}>
          {tr("Icon")}
          <input type="text" value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={4} />
        </label>
        <label style={{ flex: 1 }}>
          {tr("Title")}
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={tr("e.g. Onboarding process")} />
        </label>
      </div>

      <label style={{ display: "block", marginBottom: 12 }}>
        {tr("Parent page")}
        <select value={parentId ?? ""} onChange={(e) => setParentId(e.target.value || null)}>
          <option value="">{tr("— (Top level) —")}</option>
          {otherPages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.icon} {p.title}
            </option>
          ))}
        </select>
      </label>

      <Button onClick={handleAiAssist} disabled={aiLoading} style={{ marginBottom: 12 }}>
        {aiLoading ? tr("AI is writing…") : tr("Write with AI")}
      </Button>

      <label style={{ display: "block", marginBottom: 4 }}>
        {tr("Content (markdown:")}{" "}<code>{tr("# heading")}</code>, <code>{tr("**bold**")}</code>, <code>{tr("- list")}</code>, <code>[link](url)</code>)
      </label>
      <textarea rows={14} value={content} onChange={(e) => setContent(e.target.value)} style={{ width: "100%", fontFamily: "monospace", fontSize: 13 }} />

      <label style={{ display: "flex", alignItems: "center", gap: 8, margin: "12px 0" }}>
        <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
        {tr("Visible to the whole company")}
      </label>

      <div style={{ display: "flex", gap: 10 }}>
        <Button variant="primary" onClick={handleSave} disabled={saving}>
          {saving ? tr("Saving…") : tr("Save")}
        </Button>
        <Button onClick={onCancel}>{tr("Cancel")}</Button>
        {onDelete && (
          <Button variant="reject" onClick={onDelete} style={{ marginLeft: "auto" }}>
            {tr("Delete")}
          </Button>
        )}
      </div>
    </Panel>
  );
}
