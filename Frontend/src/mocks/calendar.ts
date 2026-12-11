import { tr } from "@/i18n";
import type { CalendarEventItem } from "../types/calendar";

/**
 * Lưới ngày trong HTML gốc (tháng 4/2026) rỗng hoàn toàn (JS runtime cũ tự
 * inject sự kiện) — mock vài sự kiện hợp lý theo ngữ cảnh app quản lý công việc.
 */
export const calendarEvents: CalendarEventItem[] = [
  { id: "e1", title: tr("Weekly sync"), start: "2026-04-06T09:00:00", end: "2026-04-06T10:00:00", kind: "work", type: "meeting", eventDate: "2026-04-06", startTime: "09:00", endTime: "10:00" },
  { id: "e2", title: tr("Product demo with a client"), start: "2026-04-10T14:00:00", end: "2026-04-10T15:30:00", kind: "work", type: "meeting", eventDate: "2026-04-10", startTime: "14:00", endTime: "15:30" },
  { id: "e3", title: tr("Submit the monthly report"), start: "2026-04-15", allDay: true, kind: "work", type: "reminder", eventDate: "2026-04-15" },
  { id: "e4", title: tr("Colleague's birthday"), start: "2026-04-22", allDay: true, kind: "personal", type: "personal", eventDate: "2026-04-22" },
  { id: "e5", title: tr("Routine health check"), start: "2026-04-27T08:00:00", end: "2026-04-27T09:30:00", kind: "personal", type: "personal", eventDate: "2026-04-27", startTime: "08:00", endTime: "09:30" },
];
