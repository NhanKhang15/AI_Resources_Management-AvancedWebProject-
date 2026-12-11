import { tr } from "@/i18n";
import type { CalendarEventItem } from "../../types/calendar";

export function eventTimeRange(event: CalendarEventItem): string {
  if (!event.startTime) return tr("All day");
  return event.endTime ? `${event.startTime}–${event.endTime}` : event.startTime;
}

export function eventSubtitle(event: CalendarEventItem): string {
  if (event.type === "meeting") {
    return tr("{{p0}} · Host: {{p1}}", { p0: event.location || "Online", p1: event.hostName || event.creatorName || "—" });
  }
  return tr("{{p0}} · Personal", { p0: event.location || tr("No location") });
}

export function attendeesLabel(event: CalendarEventItem): string {
  if (event.inviteAllCompany) return tr("Whole company");
  const names = [
    ...(event.invitedDepartmentNames ?? []).map((n) => `${n}`),
    ...(event.invitedEmployeeNames ?? []),
  ];
  return names.length > 0 ? names.join(", ") : event.creatorName || "—";
}

export function eventChipClass(event: CalendarEventItem): string {
  return event.type === "meeting" ? "cal-ev" : event.type === "reminder" ? "cal-ev ev-reminder" : "cal-ev ev-personal";
}

export function eventBarClass(event: CalendarEventItem): string {
  return event.type === "meeting" ? "ev-bar-meeting" : "ev-bar-personal";
}
