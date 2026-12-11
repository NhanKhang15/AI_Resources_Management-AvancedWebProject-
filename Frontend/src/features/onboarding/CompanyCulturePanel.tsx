import { tr } from "@/i18n";
import { useState } from "react";
import { Panel } from "../../components/ui/Panel";

const DEFAULT_CULTURE = tr("Welcome to the company!\n\n• Core values: integrity, responsibility, collaboration, growth.\n• Working hours and attendance follow the employee handbook.\n• Speak up, respect your colleagues, and focus on results.\n• For any questions, contact HR & Admin.");

export interface CompanyCulturePanelProps {
  read: boolean;
  onRead: () => void;
}

export function CompanyCulturePanel({ read, onRead }: CompanyCulturePanelProps) {
  const [culture, setCulture] = useState(DEFAULT_CULTURE);
  const [draft, setDraft] = useState(DEFAULT_CULTURE);

  return (
    <Panel>
      <div className="panel-h">{tr("Company culture")}</div>
      <div style={{ padding: "4px 6px 10px", whiteSpace: "pre-wrap", color: "var(--text-2)" }}>{culture}</div>
      <button type="button" className="btn btn-primary btn-sm" style={{ margin: "0 6px 10px" }} disabled={read} onClick={onRead}>
        {read ? tr("Read") : tr("I've read it")}
      </button>
      <details style={{ margin: "0 6px 8px" }}>
        <summary className="muted" style={{ cursor: "pointer" }}>{tr("Edit the culture text (management)")}</summary>
        <form
          className="settings-form"
          style={{ marginTop: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            setCulture(draft);
          }}
        >
          <textarea rows={6} style={{ width: "100%", font: "inherit" }} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button type="submit" className="btn btn-ghost btn-sm">{tr("Save")}</button>
        </form>
      </details>
    </Panel>
  );
}
