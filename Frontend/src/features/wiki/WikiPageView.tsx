import { tr } from "@/i18n";
import { Panel } from "../../components/ui/Panel";
import { Button } from "../../components/ui/Button";
import type { WikiPageItem } from "../../api/wiki";
import { renderMiniMarkdown } from "./miniMarkdown";

export interface WikiPageViewProps {
  page: WikiPageItem | null;
  onCreateNew: () => void;
  onEdit: () => void;
  onAddChild: () => void;
}

export function WikiPageView({ page, onCreateNew, onEdit, onAddChild }: WikiPageViewProps) {
  if (!page) {
    return (
      <Panel title={tr("Get started")} style={{ flex: 1, minWidth: 320 }}>
        <p className="muted" style={{ padding: "6px 4px" }}>
          {tr("Choose a page on the left to read it, or")}{" "}
          <a href="#new" onClick={(e) => { e.preventDefault(); onCreateNew(); }}>
            {tr("create a new page")}
          </a>
          {tr(". Ideas: onboarding process, sales SOP, leave policy, product handbook…")}
        </p>
      </Panel>
    );
  }

  return (
    <Panel style={{ flex: 1, minWidth: 320 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <h2 style={{ margin: "0 0 4px" }}>
          {page.icon} {page.title}
        </h2>
        <Button onClick={onEdit}>{tr("Edit")}</Button>
      </div>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 14 }}>
        {tr("Updated by")}{" "}{page.author_name || "—"} · {new Date(page.updated_at).toLocaleString("en-GB")}
        {!page.is_public && tr(" · Private")}
      </div>
      <div
        style={{ fontSize: 14, lineHeight: 1.7 }}
        dangerouslySetInnerHTML={{ __html: renderMiniMarkdown(page.content) }}
      />
      <div style={{ marginTop: 16 }}>
        <Button onClick={onAddChild}>{tr("+ Add subpage")}</Button>
      </div>
    </Panel>
  );
}
