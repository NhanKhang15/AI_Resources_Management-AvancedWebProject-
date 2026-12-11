import { tr } from "@/i18n";
export type ProjectViewMode = "folder" | "kanban" | "timeline" | "roadmap" | "mindmap" | "list" | "assignment";

const VIEWS: { key: ProjectViewMode; label: string }[] = [
  { key: "folder", label: tr("Folders") },
  { key: "kanban", label: tr("Kanban") },
  { key: "timeline", label: tr("Timeline") },
  { key: "roadmap", label: tr("Roadmap") },
  { key: "mindmap", label: tr("Mind map") },
  { key: "list", label: tr("List") },
  { key: "assignment", label: tr("Assignments") },
];

/**
 * ProjectViewTabs
 * 6 tab chế độ xem dự án — khớp nguyên bản .tabs trong HTML gốc trang Dự án
 * (view=folder|kanban|timeline|roadmap|mindmap|list).
 * CSS gốc tham chiếu: .tabs, .tab (+ .on)
 */
export interface ProjectViewTabsProps {
  view: ProjectViewMode;
  onChangeView: (view: ProjectViewMode) => void;
}

export function ProjectViewTabs({ view, onChangeView }: ProjectViewTabsProps) {
  return (
    <div className="tabs">
      {VIEWS.map((v) => (
        <button
          key={v.key}
          type="button"
          className={`tab${view === v.key ? " on" : ""}`}
          onClick={() => onChangeView(v.key)}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}
