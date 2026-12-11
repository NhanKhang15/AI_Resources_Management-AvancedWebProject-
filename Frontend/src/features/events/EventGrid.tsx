import { tr } from "@/i18n";
import type { CommunityEventItem } from "../../api/communityEvents";
import { EventCard } from "./EventCard";

export interface EventGridProps {
  events: CommunityEventItem[];
  onSelectEvent?: (event: CommunityEventItem) => void;
}

export function EventGrid({ events, onSelectEvent }: EventGridProps) {
  if (events.length === 0) {
    return <div className="mini-empty">{tr("No events yet.")}</div>;
  }
  return (
    <div className="ev-grid">
      {events.map((event) => (
        <EventCard key={event.id} event={event} onClick={onSelectEvent} />
      ))}
    </div>
  );
}
