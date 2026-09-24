import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { getPublicCommunityEvent, registerPublicly, type PublicCommunityEvent } from "../api/communityEvents";
import { formatEventDateTime } from "../features/events/eventFormat";

/**
 * PublicEventPage — trang đăng ký tham gia sự kiện công khai (/e/:slug),
 * không đăng nhập, không dùng Sidebar/Topbar. Link được host copy từ trang
 * Quản lý sự kiện.
 */
export function PublicEventPage() {
  const { slug } = useParams<{ slug: string }>();
  const [event, setEvent] = useState<PublicCommunityEvent | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [ticketCode, setTicketCode] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    getPublicCommunityEvent(slug)
      .then(setEvent)
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Không tải được sự kiện"))
      .finally(() => setLoading(false));
  }, [slug]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!slug) return;
    if (!fullName.trim()) {
      setSubmitError("Vui lòng nhập họ và tên.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    registerPublicly(slug, {
      full_name: fullName.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      note: note.trim() || undefined,
    })
      .then((res) => setTicketCode(res.ticket_code))
      .catch((err) => setSubmitError(err instanceof Error ? err.message : "Đăng ký thất bại"))
      .finally(() => setSubmitting(false));
  }

  return (
    <div className="login-body">
      <div className="login-card" style={{ maxWidth: 560, width: "100%" }}>
        {loading ? (
          <p className="muted" style={{ textAlign: "center", padding: 24 }}>
            Đang tải thông tin sự kiện...
          </p>
        ) : loadError || !event ? (
          <p style={{ textAlign: "center", padding: 24, color: "#EF4444" }}>{loadError || "Sự kiện không tồn tại"}</p>
        ) : ticketCode ? (
          <div style={{ textAlign: "center", padding: 24 }}>
            <div style={{ fontSize: 40 }}>✅</div>
            <h2 style={{ margin: "12px 0 6px" }}>Đăng ký thành công!</h2>
            <p className="muted">
              Bạn đã đăng ký tham gia <b>{event.title}</b>. Mã vé của bạn: <code style={{ fontSize: 16 }}>{ticketCode}</code>
            </p>
          </div>
        ) : event.status === "cancelled" ? (
          <p style={{ textAlign: "center", padding: 24, color: "#EF4444" }}>Sự kiện này đã bị huỷ.</p>
        ) : (
          <>
            <p className="muted" style={{ fontSize: 13, marginBottom: 4 }}>
              {event.company_name} tổ chức
            </p>
            <h1 style={{ margin: "0 0 4px", fontSize: 22 }}>{event.title}</h1>
            <p className="muted" style={{ fontSize: 13, marginBottom: 4 }}>
              🕒 {formatEventDateTime(event.start_at)}
              {event.end_at ? ` → ${formatEventDateTime(event.end_at)}` : ""}
            </p>
            {event.location && (
              <p className="muted" style={{ fontSize: 13, marginBottom: 4 }}>
                📍 {event.location}
              </p>
            )}
            <p className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
              {event.registration_count} người đã đăng ký{event.host_name ? ` · Host: ${event.host_name}` : ""}
            </p>

            {event.description && (
              <p style={{ whiteSpace: "pre-wrap", fontSize: 13, marginBottom: 20 }}>{event.description}</p>
            )}

            <form onSubmit={handleSubmit} className="settings-form">
              <label>
                <span>Họ và tên <span className="text-red-500">*</span></span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="Nguyễn Văn A"
                  style={{ borderColor: submitError && !fullName.trim() ? "#EF4444" : undefined }}
                />
              </label>
              <label>
                Email
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@email.com" />
              </label>
              <label>
                Số điện thoại
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" />
              </label>
              <label>
                Ghi chú (tuỳ chọn)
                <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Câu hỏi cho ban tổ chức, yêu cầu ăn uống..." />
              </label>

              {submitError && <p style={{ color: "#EF4444", fontSize: 13 }}>{submitError}</p>}

              <Button variant="primary" type="submit" disabled={submitting} style={{ alignSelf: "flex-start", marginTop: 8 }}>
                {submitting ? "Đang gửi..." : "🎫 Xác nhận đăng ký"}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
