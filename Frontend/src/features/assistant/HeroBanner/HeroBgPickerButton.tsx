import { tr } from "@/i18n";
import { forwardRef } from "react";

/**
 * HeroBgPickerButton
 * Nút 🎨 mở bảng chọn màu nền hero.
 * Thẻ HTML gốc: <button class=hero-bg-btn title="Change background">🎨</button>
 * CSS gốc tham chiếu: .hero-bg-btn
 */
export interface HeroBgPickerButtonProps {
  onClick: () => void;
}

export const HeroBgPickerButton = forwardRef<HTMLButtonElement, HeroBgPickerButtonProps>(function HeroBgPickerButton(
  { onClick },
  ref
) {
  return (
    <button type="button" ref={ref} className="hero-bg-btn" title={tr("Change background")} onClick={onClick}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg>
    </button>
  );
});
