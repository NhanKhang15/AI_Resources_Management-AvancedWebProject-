import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { useToast } from "../components/ui/Toast";
import { getPublicCommunityEvent, registerPublicly, type PublicCommunityEvent } from "../api/communityEvents";
import { formatEventDateTime } from "../features/events/eventFormat";
import { colorFromName } from "../utils/color";

const MONTH_LABELS = ["Thg 1", "Thg 2", "Thg 3", "Thg 4", "Thg 5", "Thg 6", "Thg 7", "Thg 8", "Thg 9", "Thg 10", "Thg 11", "Thg 12"];
const WEEKDAY_LABELS = ["CN", "Th 2", "Th 3", "Th 4", "Th 5", "Th 6", "Th 7"];

function formatVnd(n: number): string {
  return n.toLocaleString("vi-VN") + "đ";
}

/** YYYYMMDDTHHmmssZ cho link "Thêm vào lịch Google" — theo đúng định dạng Google Calendar yêu cầu. */
function toGCalStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
}

function googleCalendarUrl(event: PublicCommunityEvent): string {
  const start = toGCalStamp(event.start_at);
  const end = toGCalStamp(event.end_at || event.start_at);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${start}/${end}`,
    location: event.location,
    details: event.description,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Avatar viết tắt cho người tham dự — màu đặc theo tên, khớp .pe-ava trong trang mẫu. */
function AttendeeAvatar({ initials }: { initials: string }) {
  return (
    <span className="pe-ava" style={{ background: colorFromName(initials) }} title={initials}>
      {initials}
    </span>
  );
}

/**
 * PublicEventPage — trang đăng ký tham gia sự kiện công khai (/e/:slug),
 * không đăng nhập, không dùng Sidebar/Topbar. Link được host copy từ trang
 * Quản lý sự kiện. Layout khớp đúng trang mẫu thiết kế gốc (xem
 * raw-html/event/*.html): hero full-bleed → strip đăng ký nổi đè lên đáy hero
 * → lưới 2 cột, mỗi phần nằm trong 1 card riêng → footer đứng riêng cuối trang.
 */
export function PublicEventPage() {
  const { slug } = useParams<{ slug: string }>();
  const { showToast } = useToast();
  const [event, setEvent] = useState<PublicCommunityEvent | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [ticketTypeId, setTicketTypeId] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<{ ticket_code: string; status: string } | null>(null);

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
      ticket_type_id: ticketTypeId || undefined,
    })
      .then((res) => setResult({ ticket_code: res.ticket_code, status: res.status }))
      .catch((err) => setSubmitError(err instanceof Error ? err.message : "Đăng ký thất bại"))
      .finally(() => setSubmitting(false));
  }

  function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title: event?.title, url }).catch(() => {});
      return;
    }
    navigator.clipboard
      .writeText(url)
      .then(() => showToast("Đã copy link sự kiện", "success"))
      .catch(() => showToast("Không copy được link", "danger"));
  }

  if (loading) {
    return (
      <div className="pub-event">
        <p className="muted" style={{ textAlign: "center", padding: 60 }}>Đang tải thông tin sự kiện...</p>
      </div>
    );
  }
  if (loadError || !event) {
    return (
      <div className="pub-event">
        <p style={{ textAlign: "center", padding: 60, color: "#EF4444" }}>{loadError || "Sự kiện không tồn tại"}</p>
      </div>
    );
  }

  const isFull = event.spots_left !== null && event.spots_left <= 0;
  const selectedTicket = event.ticket_types.find((t) => t.id === ticketTypeId) || null;
  const startDate = new Date(event.start_at);

  return (
    <div className="pub-event">
      <div className="pe-topbar">
        <b>Sự kiện</b>
        <span className="pe-sp">{event.company_name}</span>
      </div>

      <div className="pe-hero">
        <div className={`pe-hero-bg${event.cover_image_url ? "" : " pe-ph"}`} style={event.cover_image_url ? { backgroundImage: `url(${event.cover_image_url})` } : undefined} />
        <div className="pe-hero-in">
          <div className="pe-chips">
            <span className={`pe-chip${event.status !== "cancelled" ? " pe-live" : ""}`}>
              {event.status === "cancelled" ? "⛔ Đã huỷ" : "🔴 Đang diễn ra"}
            </span>
            {event.location && <span className="pe-chip">📍 {event.location}</span>}
            <span className="pe-chip">{event.is_paid ? "🎟️ Có phí" : "🆓 Miễn phí"}</span>
          </div>
          <h1 className="pe-title">{event.title}</h1>
          <div className="pe-hmeta">
            <div className="pe-hm">
              <div className="pe-cal">
                <div className="pe-m">{MONTH_LABELS[startDate.getMonth()]}</div>
                <div className="pe-d">{String(startDate.getDate()).padStart(2, "0")}</div>
                <div className="pe-w">{WEEKDAY_LABELS[startDate.getDay()]}</div>
              </div>
              <div>
                {formatEventDateTime(event.start_at)}
                {event.end_at && (
                  <>
                    <br />
                    <span style={{ opacity: 0.8, fontSize: 13 }}>đến {formatEventDateTime(event.end_at)}</span>
                  </>
                )}
              </div>
            </div>
            <div className="pe-hm">
              👥 <b>{event.registration_count}</b>&nbsp;người tham dự
            </div>
          </div>
        </div>
      </div>

      <div className="pe-container">
        <div className="pe-strip">
          <div className="pe-who">
            <div className="pe-stack" style={{ marginBottom: 6 }}>
              {event.attendee_initials.length === 0 ? (
                <span className="muted" style={{ fontSize: 13 }}>Chưa có ai đăng ký</span>
              ) : (
                event.attendee_initials.map((init, i) => <AttendeeAvatar key={i} initials={init} />)
              )}
            </div>
            <div style={{ fontSize: 13.5, color: "var(--pe-mut)" }}>
              <b style={{ color: "var(--pe-ink)" }}>{event.registration_count}</b> người đã đăng ký
            </div>
          </div>
          {event.status !== "cancelled" && !isFull && <a className="pe-cta" href="#dangky">Đăng ký tham gia →</a>}
        </div>

        {event.status === "cancelled" ? (
          <div className="pe-card" style={{ textAlign: "center", color: "#EF4444", marginBottom: 20 }}>Sự kiện này đã bị huỷ.</div>
        ) : (
          <div className="pe-grid">
            <div className="pe-col-main">
              <div className="pe-card">
                <div className="pe-sec-h"><span className="pe-dot" />Thời gian & Địa điểm</div>
                <div className="pe-info2">
                  <div className="pe-ibox">
                    <div className="pe-ic">🕒</div>
                    <div>
                      <div className="pe-t">Thời gian</div>
                      <div className="pe-v">{formatEventDateTime(event.start_at)}</div>
                      {event.end_at && <div className="pe-t" style={{ marginTop: 3 }}>đến {formatEventDateTime(event.end_at)}</div>}
                    </div>
                  </div>
                  {event.location && (
                    <div className="pe-ibox">
                      <div className="pe-ic">📍</div>
                      <div>
                        <div className="pe-t">Địa điểm</div>
                        <div className="pe-v">{event.location}</div>
                      </div>
                    </div>
                  )}
                </div>
                {event.map_url && (
                  <div className="pe-mapwrap">
                    <iframe src={event.map_url} title="Bản đồ sự kiện" loading="lazy" />
                  </div>
                )}
              </div>

              <div className="pe-card">
                <div className="pe-sec-h"><span className="pe-dot" />Người tham dự ({event.registration_count})</div>
                {event.attendee_initials.length === 0 ? (
                  <p className="muted" style={{ fontSize: 13, margin: 0 }}>Chưa có ai đăng ký.</p>
                ) : (
                  <div className="pe-attn">
                    <div className="pe-stack">
                      {event.attendee_initials.map((init, i) => <AttendeeAvatar key={i} initials={init} />)}
                    </div>
                    <div style={{ fontSize: 14, color: "var(--pe-mut)" }}>{event.registration_count} người sẽ tham gia.</div>
                  </div>
                )}
              </div>
            </div>

            <div className="pe-col-side">
              <div className="pe-card" id="dangky">
                <div className="pe-sec-h"><span className="pe-dot" />Đăng ký tham gia</div>
                {result ? (
                  <div style={{ textAlign: "center", padding: "16px 0" }}>
                    <div style={{ fontSize: 36 }}>{result.status === "pending" ? "⏳" : "✅"}</div>
                    <h2 style={{ margin: "10px 0 6px", fontSize: 18 }}>
                      {result.status === "pending" ? "Đã gửi đăng ký!" : "Đăng ký thành công!"}
                    </h2>
                    <p className="muted" style={{ fontSize: 13 }}>
                      {result.status === "pending" ? "Đăng ký của bạn đang chờ ban tổ chức duyệt." : `Bạn đã đăng ký tham gia ${event.title}.`}
                      {" "}Mã vé: <code>{result.ticket_code}</code>
                    </p>
                  </div>
                ) : isFull ? (
                  <p className="muted" style={{ fontSize: 13, margin: 0 }}>Sự kiện đã hết chỗ đăng ký.</p>
                ) : (
                  <form onSubmit={handleSubmit}>
                    {event.is_paid && event.ticket_types.length > 0 && (
                      <label>
                        Loại vé
                        <select value={ticketTypeId} onChange={(e) => setTicketTypeId(e.target.value)}>
                          <option value="">— Chọn loại vé —</option>
                          {event.ticket_types.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} — {t.price > 0 ? formatVnd(t.price) : "Miễn phí"}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {event.is_paid && selectedTicket && selectedTicket.price > 0 && event.bank_transfer_info && (
                      <p className="pe-note" style={{ background: "#fafbff", border: "1px solid var(--pe-line)", borderRadius: 10, padding: 10 }}>
                        💳 {event.bank_transfer_info}
                      </p>
                    )}
                    <label>
                      Họ và tên <span style={{ color: "#EF4444" }}>*</span>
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

                    <button className="pe-submit" type="submit" disabled={submitting}>
                      {submitting ? "Đang gửi..." : "Xác nhận đăng ký"}
                    </button>
                    <p className="pe-note">🔒 Thông tin của bạn chỉ dùng cho việc tổ chức sự kiện này.</p>
                  </form>
                )}
              </div>

              {event.host_name && (
                <div className="pe-card">
                  <div className="pe-sec-h"><span className="pe-dot" />Ban tổ chức</div>
                  <div className="pe-host">
                    <div className="pe-hava">{event.host_name.slice(0, 1).toUpperCase()}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{event.host_name}</div>
                      <div style={{ fontSize: 13, color: "var(--pe-mut)" }}>Tổ chức bởi {event.company_name}</div>
                    </div>
                  </div>
                  <div className="pe-btns">
                    <a className="pe-btn2" href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer">🗓️ Thêm vào lịch</a>
                    <button className="pe-btn2" type="button" onClick={handleShare}>🔗 Chia sẻ</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {event.description && (
          <div className="pe-card" style={{ marginBottom: 20, whiteSpace: "pre-wrap", fontSize: 13 }}>{event.description}</div>
        )}
      </div>

      <div className="pe-foot">© 2026 Sự kiện · Trang sự kiện tạo bằng Sự kiện</div>
    </div>
  );
}
