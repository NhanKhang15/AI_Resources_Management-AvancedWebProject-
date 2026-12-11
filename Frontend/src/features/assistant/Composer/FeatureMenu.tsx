import { tr } from "@/i18n";
import type { RefObject } from "react";
import { Dropdown } from "../../../components/ui/Dropdown";
import { Icon, type IconName } from "../../../components/ui/Icon";

export interface FeatureOption {
  id: string;
  label: string;
  icon: IconName;
}

export const FEATURE_OPTIONS: FeatureOption[] = [
  { id: "assign_task", label: tr("Assign a task"), icon: "tasks" },
  { id: "create_meeting", label: tr("Create a meeting"), icon: "calendar" },
  { id: "personal_reminder", label: tr("Personal reminder"), icon: "clock" },
  { id: "create_report", label: tr("Create a report"), icon: "wiki" },
  { id: "clevel_advisor", label: tr("C-level advisor"), icon: "user" },
  { id: "today_tasks", label: tr("What's on today"), icon: "dashboard" },
  { id: "read_image", label: tr("Read an image or handwriting"), icon: "edit" },
];

/**
 * FeatureMenu
 * Menu các tính năng nhanh (giao việc, tạo lịch, tạo mẫu...). Rỗng trong HTML
 * gốc (JS runtime cũ tự inject).
 * Thẻ HTML gốc: <div id=featMenu class="feat-menu sf-hidden">
 * CSS gốc tham chiếu: .feat-menu, .feat-opt:hover
 */
export interface FeatureMenuProps {
  isOpen: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  onSelect: (option: FeatureOption) => void;
}

export function FeatureMenu({ isOpen, onClose, anchorRef, onSelect }: FeatureMenuProps) {
  return (
    <Dropdown isOpen={isOpen} onClose={onClose} anchorRef={anchorRef} className="feat-menu">
      {FEATURE_OPTIONS.map((opt) => (
        <div
          key={opt.id}
          className="feat-opt"
          onClick={() => {
            onSelect(opt);
            onClose();
          }}
        >
          <Icon name={opt.icon} size={18} />
          <span>{opt.label}</span>
        </div>
      ))}
    </Dropdown>
  );
}
