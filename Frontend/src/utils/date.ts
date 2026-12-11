import { tr } from "@/i18n";
const WEEKDAYS = [tr("Sunday"), tr("Monday"), tr("Tuesday"), tr("Wednesday"), tr("Thursday"), tr("Friday"), tr("Saturday")];

/** Định dạng "Thứ Tư, 22/07/2026" giống .hero-date trong HTML gốc. */
export function formatVietnameseDate(date: Date): string {
  const weekday = WEEKDAYS[date.getDay()];
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${weekday}, ${dd}/${mm}/${yyyy}`;
}

/** "Chào buổi sáng/chiều/tối" theo giờ hiện tại, giống .hero-title trong HTML gốc. */
export function getGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 11) return tr("Good morning");
  if (hour < 18) return tr("Good afternoon");
  return tr("Good evening");
}
