import { tr } from "@/i18n";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import {
  getCommunityEvent,
  updateCommunityEvent,
  deleteCommunityEvent,
  getEventRegistrations,
  checkInRegistration,
  decideRegistration,
  type CommunityEventItem,
  type RegistrationItem,
} from "../api/communityEvents";
import { CreateEventModal, type CreateEventData } from "../features/events/CreateEventModal";
import { formatEventDateTime } from "../features/events/eventFormat";

export function EventManagePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [event, setEvent] = useState<CommunityEventItem | null>(null);
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [ev, regs] = await Promise.all([getCommunityEvent(id), getEventRegistrations(id)]);
      setEvent(ev);
      setRegistrations(regs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't load the event"), "danger");
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCheckIn(regId: string) {
    try {
      const updated = await checkInRegistration(regId);
      setRegistrations((prev) => prev.map((r) => (r.id === regId ? updated : r)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Check-in failed"), "danger");
    }
  }

  async function handleDecide(regId: string, decision: "registered" | "cancelled") {
    try {
      const updated = await decideRegistration(regId, decision);
      setRegistrations((prev) => prev.map((r) => (r.id === regId ? updated : r)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't save the change"), "danger");
    }
  }

  async function handleCancelEvent() {
    if (!event) return;
    try {
      const updated = await updateCommunityEvent(event.id, { status: "cancelled" });
      setEvent(updated);
      showToast(tr("Event cancelled"), "default");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't cancel the event"), "danger");
    }
  }

  async function handleReactivateEvent() {
    if (!event) return;
    try {
      const updated = await updateCommunityEvent(event.id, { status: "active" });
      setEvent(updated);
      showToast(tr("Event reactivated"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't reactivate the event"), "danger");
    }
  }

  async function handleDeleteEvent() {
    if (!event) return;
    if (!window.confirm(tr("Permanently delete \"{{p0}}\"? This can't be undone.", { p0: event.title }))) return;
    try {
      await deleteCommunityEvent(event.id);
      showToast(tr("Event deleted"), "success");
      navigate("/events");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't delete the event"), "danger");
    }
  }

  async function handleEdit(data: CreateEventData) {
    if (!event) return;
    const updated = await updateCommunityEvent(event.id, data);
    setEvent(updated);
    showToast(tr("Changes saved"), "success");
  }

  function handleCopyLink() {
    if (!event) return;
    const url = `${window.location.origin}/e/${event.public_slug}`;
    navigator.clipboard.writeText(url).then(
      () => showToast(tr("Registration link copied"), "success"),
      () => showToast(tr("Couldn't copy the link"), "danger")
    );
  }

  const checkedInCount = registrations.filter((r) => r.checked_in_at).length;

  return (
    <AppShellPage initialNavId="events">
      <div className="page-head">
        <h1>{event ? tr("Manage: {{p0}}", { p0: event.title }) : tr("Manage event")}</h1>
      </div>

      {loading ? (
        <p className="muted">{tr("Loading…")}</p>
      ) : !event ? (
        <Panel>{tr("Event not found.")}</Panel>
      ) : (
        <>
          <Panel>
            <p className="muted" style={{ margin: "0 0 12px" }}>
              {formatEventDateTime(event.start_at)} · {event.visibility === "public" ? tr("Public") : tr("Internal")}
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button onClick={() => setEditOpen(true)}>{tr("Edit")}</Button>
              <Button variant="reject" onClick={handleDeleteEvent}>{tr("Delete")}</Button>
              {event.visibility === "public" && (
                <>
                  <Button onClick={() => window.open(`/e/${event.public_slug}`, "_blank")}>{tr("View public page")}</Button>
                  <Button onClick={handleCopyLink}>{tr("Copy registration link")}</Button>
                </>
              )}
              {event.status !== "cancelled" ? (
                <Button variant="reject" onClick={handleCancelEvent}>{tr("Cancel event")}</Button>
              ) : (
                <Button variant="primary" onClick={handleReactivateEvent}>{tr("Reactivate")}</Button>
              )}
              <Button onClick={() => navigate(`/events/${event.id}`)}>{tr("← Back to event")}</Button>
            </div>
          </Panel>

          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", margin: "16px 0" }}>
            <Panel style={{ flex: 1, minWidth: 160 }}>
              <div className="muted" style={{ fontSize: 13 }}>{tr("Registered")}</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{registrations.length}</div>
            </Panel>
            <Panel style={{ flex: 1, minWidth: 160 }}>
              <div className="muted" style={{ fontSize: 13 }}>{tr("Checked in")}</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#16A34A" }}>{checkedInCount}</div>
            </Panel>
          </div>

          <Panel>
            <div className="panel-h">{tr("Guest list (")}{registrations.length})</div>
            {registrations.length === 0 ? (
              <p className="muted">{tr("No one has registered yet.")}</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ textAlign: "left", fontSize: 13 }} className="muted">
                      <th style={{ padding: "6px 8px" }}>{tr("Guest")}</th>
                      <th style={{ padding: "6px 8px" }}>{tr("Contact")}</th>
                      <th style={{ padding: "6px 8px" }}>{tr("Status")}</th>
                      <th style={{ padding: "6px 8px" }}>{tr("Code")}</th>
                      <th style={{ padding: "6px 8px" }} />
                    </tr>
                  </thead>
                  <tbody>
                    {registrations.map((r) => (
                      <tr key={r.id} style={{ borderTop: "1px solid var(--line)" }}>
                        <td style={{ padding: "8px" }}>
                          {r.full_name}
                          {r.is_employee && <span className="muted" style={{ fontSize: 12 }}> {tr("(internal)")}</span>}
                        </td>
                        <td style={{ padding: "8px" }}>{r.email || r.phone || "—"}</td>
                        <td style={{ padding: "8px" }}>
                          {r.status === "pending" ? tr("Pending") : r.checked_in_at ? tr("Checked in") : tr("Going")}
                          {r.ticket_type_name && <div className="muted" style={{ fontSize: 11 }}>{r.ticket_type_name}</div>}
                        </td>
                        <td style={{ padding: "8px" }}>
                          <code>{r.ticket_code}</code>
                        </td>
                        <td style={{ padding: "8px", display: "flex", gap: 6 }}>
                          {r.status === "pending" ? (
                            <>
                              <Button onClick={() => handleDecide(r.id, "registered")}>{tr("Approve")}</Button>
                              <Button variant="reject" onClick={() => handleDecide(r.id, "cancelled")}>{tr("Reject")}</Button>
                            </>
                          ) : (
                            !r.checked_in_at && <Button onClick={() => handleCheckIn(r.id)}>{tr("Check-in")}</Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <CreateEventModal
            isOpen={editOpen}
            onClose={() => setEditOpen(false)}
            onCreate={handleEdit}
            modalTitle={tr("Edit event")}
            submitLabel={tr("Save changes")}
            initial={{
              title: event.title,
              location: event.location,
              map_url: event.map_url,
              cover_image_url: event.cover_image_url,
              start_at: event.start_at,
              end_at: event.end_at,
              visibility: event.visibility,
              description: event.description,
              requires_approval: event.requires_approval,
              capacity: event.capacity,
              is_paid: event.is_paid,
              bank_transfer_info: event.bank_transfer_info,
              ticket_types: event.ticket_types.map((t) => ({ name: t.name, price: t.price, quantity: t.quantity })),
            }}
          />
        </>
      )}
    </AppShellPage>
  );
}
