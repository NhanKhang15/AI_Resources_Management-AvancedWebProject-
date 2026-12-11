import { tr } from "@/i18n";
import { useRef, useState } from "react";
import { RatingMenu } from "./RatingMenu";

/**
 * GamificationBadge
 * Hiển thị điểm đánh giá (★ 4.6/5 · Level 1) + trạng thái online, click mở rating-menu.
 * Thẻ HTML gốc: <div class=gami title="My rating">
 * CSS gốc tham chiếu: .gami
 */
export interface GamificationBadgeProps {
  rating: number;
  level: number;
  online: boolean;
  achievementPoints: number;
}

export function GamificationBadge({ rating, level, online }: GamificationBadgeProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div className="gami" title={tr("My rating")} ref={ref} onClick={() => setOpen((v) => !v)}>
      <span className="star"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" /></svg></span>
      <span className="gami-meta">
        <b>{rating.toFixed(1)} / 5</b>
        <small>{tr("Level")}{" "}{level}</small>
      </span>
      {online && <span className="online" />}
      <RatingMenu isOpen={open} onClose={() => setOpen(false)} anchorRef={ref} />
    </div>
  );
}
