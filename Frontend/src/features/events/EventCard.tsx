import { tr } from "@/i18n";
import type { CommunityEventItem } from "../../api/communityEvents";
import { gradientForId, formatEventDateTime } from "./eventFormat";

/**
 * EventCard
 * Thẻ sự kiện — banner gradient + giờ/ngày + địa điểm + số người tham gia.
 * CSS gốc tham chiếu: .ev-card
 */
export interface EventCardProps {
  event: CommunityEventItem;
  onClick?: (event: CommunityEventItem) => void;
}

export function EventCard({ event, onClick }: EventCardProps) {
  return (
    <button type="button" className="ev-card" onClick={() => onClick?.(event)}>
      <div
        className="ev-card-banner"
        style={
          event.cover_image_url
            ? { backgroundImage: `url(${event.cover_image_url})`, backgroundSize: "cover", backgroundPosition: "center" }
            : { background: gradientForId(event.id) }
        }
      />
      <div className="ev-card-body">
        <div className="ev-card-time">{formatEventDateTime(event.start_at)}</div>
        <div className="ev-card-title">
          {event.title}
          {event.status === "cancelled" && <span style={{ color: "#EF4444", fontSize: 12, marginLeft: 8 }}>{tr("(Cancelled)")}</span>}
        </div>
        {event.location && (
          <div className="muted" style={{ fontSize: 13 }}>
            📍 {event.location}
          </div>
        )}
        <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>
          {event.registration_count} {tr("attending ·")}{" "}{event.visibility === "public" ? tr("Public") : tr("Internal")}
        </div>
      </div>
    </button>
  );
}
