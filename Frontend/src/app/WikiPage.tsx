import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Button } from "../components/ui/Button";
import { WikiPageList } from "../features/wiki/WikiPageList";
import { WikiPageView } from "../features/wiki/WikiPageView";
import { WikiPageEditor, type WikiPageDraft } from "../features/wiki/WikiPageEditor";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getWikiPages, createWikiPage, updateWikiPage, deleteWikiPage, type WikiPageItem } from "../api/wiki";

type Mode = { kind: "view" } | { kind: "new"; parentId: string | null } | { kind: "edit" };

export function WikiPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [pages, setPages] = useState<WikiPageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: "view" });

  useEffect(() => {
    if (!companyId) return;
    getWikiPages(companyId)
      .then(setPages)
      .catch(() => showToast(tr("Couldn't load pages"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  const selected = pages.find((p) => p.id === selectedId) ?? null;

  function handleSelect(page: WikiPageItem) {
    setSelectedId(page.id);
    setMode({ kind: "view" });
  }

  function handleCreateNew() {
    setSelectedId(null);
    setMode({ kind: "new", parentId: null });
  }

  function handleAddChild() {
    if (!selected) return;
    setMode({ kind: "new", parentId: selected.id });
  }

  async function handleSaveDraft(draft: WikiPageDraft) {
    if (!companyId) return;
    if (mode.kind === "new") {
      const page = await createWikiPage(companyId, { ...draft });
      setPages((prev) => [...prev, page]);
      setSelectedId(page.id);
      setMode({ kind: "view" });
      showToast(tr("Page created"), "success");
    } else if (mode.kind === "edit" && selected) {
      const updated = await updateWikiPage(selected.id, draft);
      setPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setMode({ kind: "view" });
      showToast(tr("Changes saved"), "success");
    }
  }

  async function handleDelete() {
    if (!selected) return;
    if (!window.confirm(tr("Delete the page \"{{p0}}\"?", { p0: selected.title }))) return;
    try {
      await deleteWikiPage(selected.id);
      setPages((prev) => prev.filter((p) => p.id !== selected.id && p.parent_id !== selected.id));
      setSelectedId(null);
      setMode({ kind: "view" });
      showToast(tr("Page deleted"), "default");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't delete the page"), "danger");
    }
  }

  return (
    <AppShellPage initialNavId="wiki">
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1>{tr("Wiki")}</h1>
          <p className="page-sub">{tr("Your internal knowledge base: processes, SOPs and notes. Write in markdown, nest pages, and get help from the AI.")}</p>
        </div>
        <Button variant="primary" onClick={handleCreateNew}>
          {tr("New page")}
        </Button>
      </div>

      {loading ? (
        <p className="muted">{tr("Loading…")}</p>
      ) : (
        <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
          <WikiPageList pages={pages} selectedId={selectedId} onSelect={handleSelect} />

          {mode.kind === "new" ? (
            <WikiPageEditor
              isNew
              initial={{ icon: "📄", title: "", content: "", parent_id: mode.parentId, is_public: true }}
              otherPages={pages}
              onSave={handleSaveDraft}
              onCancel={() => setMode({ kind: "view" })}
            />
          ) : mode.kind === "edit" && selected ? (
            <WikiPageEditor
              isNew={false}
              initial={{ icon: selected.icon, title: selected.title, content: selected.content, parent_id: selected.parent_id, is_public: selected.is_public }}
              otherPages={pages.filter((p) => p.id !== selected.id)}
              onSave={handleSaveDraft}
              onCancel={() => setMode({ kind: "view" })}
              onDelete={handleDelete}
            />
          ) : (
            <WikiPageView
              page={selected}
              onCreateNew={handleCreateNew}
              onEdit={() => setMode({ kind: "edit" })}
              onAddChild={handleAddChild}
            />
          )}
        </div>
      )}
    </AppShellPage>
  );
}
