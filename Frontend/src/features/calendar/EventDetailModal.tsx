import { tr } from "@/i18n";
import { useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import { Icon } from "../../components/ui/Icon";
import { deleteEvent } from "../../api/events";
import { useToast } from "../../components/ui/Toast";
import { eventTimeRange, attendeesLabel } from "./eventDisplay";
import type { CalendarEventItem } from "../../types/calendar";

export interface EventDetailModalProps {
  event: CalendarEventItem | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (event: CalendarEventItem) => void;
  onDeleted: () => void;
}

export function EventDetailModal({ event, isOpen, onClose, onEdit, onDeleted }: EventDetailModalProps) {
  const [deleting, setDeleting] = useState(false);
  const { showToast } = useToast();

  if (!isOpen || !event) return null;

  async function handleDelete() {
    if (!event) return;
    if (!window.confirm(tr("Delete \"{{p0}}\"? This can't be undone.", { p0: event.title }))) return;

    setDeleting(true);
    try {
      await deleteEvent(event.id);
      showToast(tr("Event deleted"), "success");
      onDeleted();
    } catch (err: any) {
      showToast(err.message || tr("Couldn't delete the event"), "danger");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} title={event.title} onClose={onClose}>
      <div className="ev-detail">
        <div className="ev-detail-row">
          <Icon name="clock" size={16} />
          <span>{eventTimeRange(event)}</span>
        </div>
        <div className="ev-detail-row">
          <Icon name="map-pin" size={16} />
          <span>{event.location || tr("No location")}</span>
        </div>
        {event.type === "meeting" && (
          <>
            <div className="ev-detail-row">
              <Icon name="user" size={16} />
              <span>{tr("Host:")}{" "}{event.hostName || event.creatorName || "—"}</span>
            </div>
            <div className="ev-detail-row">
              <Icon name="people" size={16} />
              <span>{tr("Attendees:")}{" "}{attendeesLabel(event)}</span>
            </div>
          </>
        )}
        {event.onlineMeetingLink && (
          <div className="ev-detail-row">
            <Icon name="link" size={16} />
            <a href={event.onlineMeetingLink} target="_blank" rel="noreferrer" style={{ color: "var(--brand)", wordBreak: "break-all" }}>
              {event.onlineMeetingLink}
            </a>
          </div>
        )}
        {event.needPickupCar && (
          <div className="ev-detail-row">
            <span>🚗</span>
            <span>{tr("Driver:")}{" "}<b>{event.driverName || tr("Transport booked")}</b></span>
          </div>
        )}
        {event.hasGift && (
          <div className="ev-detail-row">
            <span>🎁</span>
            <span>{tr("Gifts:")}{" "}{event.giftNote || tr("Yes")}</span>
          </div>
        )}

        {event.content && <div className="ev-detail-content">{event.content}</div>}

        {event.attachments && event.attachments.length > 0 && (
          <div style={{ marginTop: 10, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{tr("Attachments:")}</div>
            <ul style={{ paddingLeft: 18, fontSize: 12.5, margin: 0 }}>
              {event.attachments.map((att, idx) => (
                <li key={idx} style={{ marginBottom: 2 }}>
                  <a href={att.url} target="_blank" rel="noreferrer" style={{ color: "var(--brand)" }}>
                    {att.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="ev-detail-actions">
          <Button variant="ghost" onClick={() => onEdit(event)}>
            <Icon name="edit" size={16} /> {tr("Edit")}
          </Button>
          <Button variant="reject" disabled={deleting} onClick={handleDelete}>
            <Icon name="trash" size={16} /> {deleting ? tr("Deleting…") : tr("Delete")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
