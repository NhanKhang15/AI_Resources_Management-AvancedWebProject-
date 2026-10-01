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
      showToast(err instanceof Error ? err.message : "Không tải được sự kiện", "danger");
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
      showToast(err instanceof Error ? err.message : "Check-in thất bại", "danger");
    }
  }

  async function handleDecide(regId: string, decision: "registered" | "cancelled") {
    try {
      const updated = await decideRegistration(regId, decision);
      setRegistrations((prev) => prev.map((r) => (r.id === regId ? updated : r)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Cập nhật thất bại", "danger");
    }
  }

  async function handleCancelEvent() {
    if (!event) return;
    try {
      const updated = await updateCommunityEvent(event.id, { status: "cancelled" });
      setEvent(updated);
      showToast("Đã huỷ sự kiện", "default");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Huỷ sự kiện thất bại", "danger");
    }
  }

  async function handleReactivateEvent() {
    if (!event) return;
    try {
      const updated = await updateCommunityEvent(event.id, { status: "active" });
      setEvent(updated);
      showToast("Đã kích hoạt lại sự kiện", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Kích hoạt lại thất bại", "danger");
    }
  }

  async function handleDeleteEvent() {
    if (!event) return;
    if (!window.confirm(`Xóa vĩnh viễn sự kiện "${event.title}"? Hành động này không thể hoàn tác.`)) return;
    try {
      await deleteCommunityEvent(event.id);
      showToast("Đã xóa sự kiện", "success");
      navigate("/events");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Xóa sự kiện thất bại", "danger");
    }
  }

  async function handleEdit(data: CreateEventData) {
    if (!event) return;
    const updated = await updateCommunityEvent(event.id, data);
    setEvent(updated);
    showToast("Đã lưu thay đổi", "success");
  }

  function handleCopyLink() {
    if (!event) return;
    const url = `${window.location.origin}/e/${event.public_slug}`;
    navigator.clipboard.writeText(url).then(
      () => showToast("Đã copy link đăng ký", "success"),
      () => showToast("Không copy được link", "danger")
    );
  }

  const checkedInCount = registrations.filter((r) => r.checked_in_at).length;

  return (
    <AppShellPage initialNavId="events">
      <div className="page-head">
        <h1>🎫 {event ? `Quản lý: ${event.title}` : "Quản lý sự kiện"}</h1>
      </div>

      {loading ? (
        <p className="muted">Đang tải...</p>
      ) : !event ? (
        <Panel>Không tìm thấy sự kiện.</Panel>
      ) : (
        <>
          <Panel>
            <p className="muted" style={{ margin: "0 0 12px" }}>
              {formatEventDateTime(event.start_at)} · {event.visibility === "public" ? "Công khai" : "Nội bộ"}
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button onClick={() => setEditOpen(true)}>✏️ Sửa</Button>
              <Button variant="reject" onClick={handleDeleteEvent}>🗑️ Xóa</Button>
              {event.visibility === "public" && (
                <>
                  <Button onClick={() => window.open(`/e/${event.public_slug}`, "_blank")}>🔗 Xem trang công khai</Button>
                  <Button onClick={handleCopyLink}>📋 Copy link đăng ký</Button>
                </>
              )}
              {event.status !== "cancelled" ? (
                <Button variant="reject" onClick={handleCancelEvent}>🚫 Huỷ sự kiện</Button>
              ) : (
                <Button variant="primary" onClick={handleReactivateEvent}>▶️ Kích hoạt lại</Button>
              )}
              <Button onClick={() => navigate(`/events/${event.id}`)}>← Về trang sự kiện</Button>
            </div>
          </Panel>

          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", margin: "16px 0" }}>
            <Panel style={{ flex: 1, minWidth: 160 }}>
              <div className="muted" style={{ fontSize: 13 }}>Đăng ký</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{registrations.length}</div>
            </Panel>
            <Panel style={{ flex: 1, minWidth: 160 }}>
              <div className="muted" style={{ fontSize: 13 }}>Đã check-in</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#16A34A" }}>{checkedInCount}</div>
            </Panel>
          </div>

          <Panel>
            <div className="panel-h">👥 Danh sách khách ({registrations.length})</div>
            {registrations.length === 0 ? (
              <p className="muted">Chưa có ai đăng ký.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ textAlign: "left", fontSize: 13 }} className="muted">
                      <th style={{ padding: "6px 8px" }}>Khách</th>
                      <th style={{ padding: "6px 8px" }}>Liên hệ</th>
                      <th style={{ padding: "6px 8px" }}>Trạng thái</th>
                      <th style={{ padding: "6px 8px" }}>Mã</th>
                      <th style={{ padding: "6px 8px" }} />
                    </tr>
                  </thead>
                  <tbody>
                    {registrations.map((r) => (
                      <tr key={r.id} style={{ borderTop: "1px solid var(--line)" }}>
                        <td style={{ padding: "8px" }}>
                          {r.full_name}
                          {r.is_employee && <span className="muted" style={{ fontSize: 12 }}> (nội bộ)</span>}
                        </td>
                        <td style={{ padding: "8px" }}>{r.email || r.phone || "—"}</td>
                        <td style={{ padding: "8px" }}>
                          {r.status === "pending" ? "⏳ Chờ duyệt" : r.checked_in_at ? "✅ Đã check-in" : "🎟️ Sẽ tham gia"}
                          {r.ticket_type_name && <div className="muted" style={{ fontSize: 11 }}>{r.ticket_type_name}</div>}
                        </td>
                        <td style={{ padding: "8px" }}>
                          <code>{r.ticket_code}</code>
                        </td>
                        <td style={{ padding: "8px", display: "flex", gap: 6 }}>
                          {r.status === "pending" ? (
                            <>
                              <Button onClick={() => handleDecide(r.id, "registered")}>Duyệt</Button>
                              <Button variant="reject" onClick={() => handleDecide(r.id, "cancelled")}>Từ chối</Button>
                            </>
                          ) : (
                            !r.checked_in_at && <Button onClick={() => handleCheckIn(r.id)}>Check-in</Button>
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
            modalTitle="✏️ Sửa sự kiện"
            submitLabel="Lưu thay đổi"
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
