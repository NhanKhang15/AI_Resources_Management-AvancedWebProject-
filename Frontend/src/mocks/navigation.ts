import { tr } from "@/i18n";
import type { NavItemData } from "../types/assistant";

/**
 * Danh sách nav chính, thứ tự và icon lấy nguyên bản từ HTML gốc (.nav .nav-item).
 * href đã chuyển sang dạng đường dẫn URL thật (dùng react-router-dom).
 */
export const mainNavItems: NavItemData[] = [
  { id: "assistant", label: tr("Assistant"), href: "/assistant", icon: "assistant", active: true },
  { id: "dashboard", label: tr("Dashboard"), href: "/dashboard", icon: "dashboard" },
  { id: "tasks", label: tr("Tasks"), href: "/tasks", icon: "tasks" },
  { id: "projects", label: tr("Projects"), href: "/projects", icon: "projects" },
  { id: "calendar", label: tr("Calendar"), href: "/calendar", icon: "calendar" },
  { id: "events", label: tr("Events"), href: "/events", icon: "events" },
  { id: "wiki", label: tr("Wiki"), href: "/wiki", icon: "wiki" },
  { id: "okr", label: tr("Goals"), href: "/okr", icon: "okr" },
  { id: "time", label: tr("Time tracking"), href: "/time", icon: "time" },
  { id: "templates", label: tr("Templates"), href: "/templates", icon: "templates" },
  { id: "leaderboard", label: tr("Leaderboard"), href: "/leaderboard", icon: "leaderboard" },
  { id: "honor", label: tr("Honor board"), href: "/honor", icon: "honor" },
  { id: "payroll", label: tr("Payroll"), href: "/payroll", icon: "payroll" },
  { id: "clients", label: tr("Clients"), href: "/clients", icon: "clients" },
  { id: "performance", label: tr("Performance"), href: "/performance", icon: "performance" },
  { id: "people", label: tr("People"), href: "/people", icon: "people" },
  { id: "recruitment", label: tr("Recruitment"), href: "/recruitment", icon: "recruitment" },
  { id: "connections", label: tr("Integrations"), href: "/connections", icon: "connections" },
  { id: "settings", label: tr("Settings"), href: "/settings", icon: "settings" },
];

/**
 * Nav phụ hiện khi bấm "Xem thêm". Rỗng trong HTML gốc (JS runtime cũ tự inject
 * theo quyền user) — để trống mặc định, thêm mục khi có yêu cầu thực tế.
 */
export const moreNavItems: NavItemData[] = [
  { id: "offboarding", label: tr("Offboarding"), href: "/offboarding", icon: "people" },
  { id: "ai-finance", label: tr("AI finance"), href: "/ai-finance", icon: "dashboard" },
  { id: "profile", label: tr("My profile"), href: "/profile", icon: "people" },
  { id: "documents", label: tr("My documents"), href: "/documents", icon: "wiki" },
  { id: "leave", label: tr("Leave"), href: "/leave", icon: "calendar" },
  { id: "time-attendance", label: tr("Attendance"), href: "/time-attendance", icon: "time" },
  { id: "proposals", label: tr("Proposals"), href: "/proposals", icon: "tasks" },
  { id: "reports", label: tr("Reports"), href: "/reports", icon: "dashboard" },
  { id: "statistics", label: tr("Statistics"), href: "/statistics", icon: "dashboard" },
  { id: "automations", label: tr("Automations"), href: "/automations", icon: "assistant" },
  { id: "levels", label: tr("Levels & formulas"), href: "/levels", icon: "settings" },
];
