import { tr } from "@/i18n";
import type { RefObject } from "react";
import { Dropdown } from "../../../components/ui/Dropdown";

export interface BgPreset {
  id: string;
  label: string;
  background: string;
}

export const BG_PRESETS: BgPreset[] = [
  { id: "default", label: tr("Default"), background: "var(--panel)" },
  { id: "sunrise", label: tr("Sunrise"), background: "linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)" },
  { id: "ocean", label: tr("Ocean"), background: "linear-gradient(135deg, #ECFEFF 0%, var(--green-100) 100%)" },
  { id: "mint", label: tr("Mint"), background: "var(--brand-soft)" },
];

/**
 * HeroBgPicker
 * Bảng chọn preset màu/ảnh nền cho hero. Rỗng trong HTML gốc (JS runtime cũ tự
 * inject) — mock 4 preset gradient + nút tải ảnh lên.
 * Thẻ HTML gốc: <div id=bgPicker class="hero-bg-picker sf-hidden">
 * CSS gốc tham chiếu: .hero-bg-picker, .bg-upload:hover
 */
export interface HeroBgPickerProps {
  isOpen: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  onSelectPreset: (preset: BgPreset) => void;
  onUploadClick: () => void;
}

export function HeroBgPicker({ isOpen, onClose, anchorRef, onSelectPreset, onUploadClick }: HeroBgPickerProps) {
  return (
    <Dropdown isOpen={isOpen} onClose={onClose} anchorRef={anchorRef} className="hero-bg-picker">
      <div className="bg-preset-grid">
        {BG_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="bg-preset"
            title={preset.label}
            style={{ background: preset.background }}
            onClick={() => {
              onSelectPreset(preset);
              onClose();
            }}
          />
        ))}
      </div>
      <button
        type="button"
        className="bg-upload"
        onClick={() => {
          onUploadClick();
          onClose();
        }}
      >
        {tr("Upload image")}
      </button>
    </Dropdown>
  );
}
