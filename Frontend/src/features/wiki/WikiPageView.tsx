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
      <Panel title="Bắt đầu" style={{ flex: 1, minWidth: 320 }}>
        <p className="muted" style={{ padding: "6px 4px" }}>
          Chọn một trang bên trái để đọc, hoặc{" "}
          <a href="#new" onClick={(e) => { e.preventDefault(); onCreateNew(); }}>
            tạo trang mới
          </a>
          . Gợi ý: Quy trình onboarding, SOP bán hàng, Chính sách nghỉ phép, Cẩm nang sản phẩm…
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
        <Button onClick={onEdit}>✏️ Sửa</Button>
      </div>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 14 }}>
        Cập nhật bởi {page.author_name || "—"} · {new Date(page.updated_at).toLocaleString("vi-VN")}
        {!page.is_public && " · 🔒 Riêng tư"}
      </div>
      <div
        style={{ fontSize: 14, lineHeight: 1.7 }}
        dangerouslySetInnerHTML={{ __html: renderMiniMarkdown(page.content) }}
      />
      <div style={{ marginTop: 16 }}>
        <Button onClick={onAddChild}>+ Thêm trang con</Button>
      </div>
    </Panel>
  );
}
