import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getCommunityEvent, registerForEvent, type CommunityEventItem } from "../api/communityEvents";
import { formatEventDateTime } from "../features/events/eventFormat";

const MANAGER_ROLES = ["Giám đốc", "Quản lý"];

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { employee } = useAuth();
  const { showToast } = useToast();

  const [event, setEvent] = useState<CommunityEventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    if (!id) return;
    getCommunityEvent(id)
      .then(setEvent)
      .catch(() => showToast(tr("Couldn't load the event"), "danger"))
      .finally(() => setLoading(false));
  }, [id, showToast]);

  async function handleRegister() {
    if (!id) return;
    setRegistering(true);
    try {
      await registerForEvent(id);
      const fresh = await getCommunityEvent(id);
      setEvent(fresh);
      showToast(tr("You're registered"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Registration failed"), "danger");
    } finally {
      setRegistering(false);
    }
  }

  const companyRole = employee?.companies?.[0]?.role_in_company;
  const canManage = event ? event.host_id === employee?.id || (companyRole && MANAGER_ROLES.includes(companyRole)) : false;

  return (
    <AppShellPage initialNavId="events">
      <div className="page-head">
        <div>
          <Button variant="ghost" onClick={() => navigate("/events")} style={{ marginBottom: 8 }}>{tr("← Back to events")}</Button>
          <h1>{event ? event.title : tr("Event")}</h1>
        </div>
      </div>

      {loading ? (
        <p className="muted">{tr("Loading…")}</p>
      ) : !event ? (
        <Panel>{tr("Event not found.")}</Panel>
      ) : (
        <Panel>
          <p style={{ margin: "0 0 6px" }}>
            🕒 {formatEventDateTime(event.start_at)}
            {event.end_at ? ` → ${formatEventDateTime(event.end_at)}` : ""}
          </p>
          {event.location && <p style={{ margin: "0 0 6px" }}>📍 {event.location}</p>}
          {event.description && <p style={{ margin: "0 0 12px", whiteSpace: "pre-wrap" }}>{event.description}</p>}
          <p className="muted" style={{ margin: "0 0 12px" }}>
            {event.registration_count} registered{event.host_name ? tr(" · Host: {{p0}}", { p0: event.host_name }) : ""}
          </p>

          {event.status === "cancelled" ? (
            <div style={{ background: "var(--tint-red)", color: "var(--on-tint-red)", padding: "10px 14px", borderRadius: 8, marginBottom: 12 }}>
              {tr("This event has been cancelled.")}
            </div>
          ) : event.my_registration ? (
            <div style={{ background: "var(--tint-green)", color: "var(--on-tint-green)", padding: "10px 14px", borderRadius: 8, marginBottom: 12 }}>
              {tr("You're registered. Ticket code")}{" "}<b>{event.my_registration.ticket_code}</b> {tr("(confirmed).")}
            </div>
          ) : (
            <Button variant="primary" onClick={handleRegister} disabled={registering} style={{ marginBottom: 12 }}>
              {registering ? tr("Registering…") : tr("Register")}
            </Button>
          )}

          {canManage && (
            <div>
              <Button onClick={() => navigate(`/events/${event.id}/manage`)}>{tr("Manage event")}</Button>
            </div>
          )}
        </Panel>
      )}
    </AppShellPage>
  );
}
