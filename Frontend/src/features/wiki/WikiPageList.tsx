import { tr } from "@/i18n";
import { Panel } from "../../components/ui/Panel";
import type { WikiPageItem } from "../../api/wiki";

export interface WikiPageListProps {
  pages: WikiPageItem[];
  selectedId: string | null;
  onSelect: (page: WikiPageItem) => void;
}

interface TreeNode {
  page: WikiPageItem;
  children: TreeNode[];
}

function buildTree(pages: WikiPageItem[]): TreeNode[] {
  const byId = new Map(pages.map((p) => [p.id, { page: p, children: [] as TreeNode[] }]));
  const roots: TreeNode[] = [];
  for (const node of byId.values()) {
    const parent = node.page.parent_id ? byId.get(node.page.parent_id) : null;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

function renderNode(node: TreeNode, depth: number, selectedId: string | null, onSelect: (p: WikiPageItem) => void) {
  return (
    <div key={node.page.id}>
      <button
        type="button"
        className={`wiki-page-item${node.page.id === selectedId ? " on" : ""}`}
        style={{ paddingLeft: 12 + depth * 16 }}
        onClick={() => onSelect(node.page)}
      >
        {node.page.icon} {node.page.title}
      </button>
      {node.children.map((child) => renderNode(child, depth + 1, selectedId, onSelect))}
    </div>
  );
}

export function WikiPageList({ pages, selectedId, onSelect }: WikiPageListProps) {
  const tree = buildTree(pages);
  return (
    <Panel title={tr("All pages ({{p0}})", { p0: pages.length })} className="wiki-list" style={{ width: 280, flexShrink: 0, maxHeight: "70vh", overflow: "auto" }}>
      {pages.length === 0 && <div className="mini-empty">{tr("No pages yet.")}</div>}
      {tree.map((node) => renderNode(node, 0, selectedId, onSelect))}
    </Panel>
  );
}
