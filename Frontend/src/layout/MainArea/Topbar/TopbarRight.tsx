import { NotificationBell } from "./NotificationBell";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { GamificationBadge } from "./GamificationBadge";
import type { UserProfile } from "../../../types/assistant";

/**
 * TopbarRight
 * Notification bell and gamification badge (the UI is English-only).
 * Thẻ HTML gốc: <div class=topbar-right>
 * CSS gốc tham chiếu: .topbar-right
 */
export interface TopbarRightProps {
  currentLang: string;
  onChangeLang: (lang: string) => void;
  user: UserProfile;
  online?: boolean;
}

export function TopbarRight({ user, online = true }: TopbarRightProps) {
  return (
    <div className="topbar-right">
      <LanguageSwitcher />
      <NotificationBell />
      <GamificationBadge
        rating={user.rating}
        level={user.level}
        online={online}
        achievementPoints={user.achievementPoints}
      />
    </div>
  );
}
