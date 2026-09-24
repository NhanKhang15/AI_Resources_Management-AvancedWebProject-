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
      .catch(() => showToast("Không tải được sự kiện", "danger"))
      .finally(() => setLoading(false));
  }, [id, showToast]);

  async function handleRegister() {
    if (!id) return;
    setRegistering(true);
    try {
      await registerForEvent(id);
      const fresh = await getCommunityEvent(id);
      setEvent(fresh);
      showToast("Đã đăng ký tham gia sự kiện", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Đăng ký thất bại", "danger");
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
          <Button variant="ghost" onClick={() => navigate("/events")} style={{ marginBottom: 8 }}>← Quay lại danh sách sự kiện</Button>
          <h1>{event ? event.title : "Sự kiện"}</h1>
        </div>
      </div>

      {loading ? (
        <p className="muted">Đang tải...</p>
      ) : !event ? (
        <Panel>Không tìm thấy sự kiện.</Panel>
      ) : (
        <Panel>
          <p style={{ margin: "0 0 6px" }}>
            🕒 {formatEventDateTime(event.start_at)}
            {event.end_at ? ` → ${formatEventDateTime(event.end_at)}` : ""}
          </p>
          {event.location && <p style={{ margin: "0 0 6px" }}>📍 {event.location}</p>}
          {event.description && <p style={{ margin: "0 0 12px", whiteSpace: "pre-wrap" }}>{event.description}</p>}
          <p className="muted" style={{ margin: "0 0 12px" }}>
            {event.registration_count} người đã đăng ký{event.host_name ? ` · Host: ${event.host_name}` : ""}
          </p>

          {event.status === "cancelled" ? (
            <div style={{ background: "#FEE2E2", color: "#B91C1C", padding: "10px 14px", borderRadius: 8, marginBottom: 12 }}>
              🚫 Sự kiện này đã bị huỷ.
            </div>
          ) : event.my_registration ? (
            <div style={{ background: "#DCFCE7", color: "#166534", padding: "10px 14px", borderRadius: 8, marginBottom: 12 }}>
              ✅ Bạn đã đăng ký — mã vé <b>{event.my_registration.ticket_code}</b> (đã xác nhận).
            </div>
          ) : (
            <Button variant="primary" onClick={handleRegister} disabled={registering} style={{ marginBottom: 12 }}>
              {registering ? "Đang đăng ký..." : "🎫 Đăng ký tham gia"}
            </Button>
          )}

          {canManage && (
            <div>
              <Button onClick={() => navigate(`/events/${event.id}/manage`)}>🎫 Quản lý sự kiện</Button>
            </div>
          )}
        </Panel>
      )}
    </AppShellPage>
  );
}
