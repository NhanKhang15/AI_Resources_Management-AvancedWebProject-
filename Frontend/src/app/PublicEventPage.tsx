import { tr } from "@/i18n";
import { SmoothScroll } from "../features/landing/SmoothScroll";
import BlurText from "../components/bits/BlurText";
import { Icon } from "../components/ui/Icon";
import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { useToast } from "../components/ui/Toast";
import { getPublicCommunityEvent, registerPublicly, type PublicCommunityEvent } from "../api/communityEvents";
import { formatEventDateTime } from "../features/events/eventFormat";
import { colorFromName } from "../utils/color";

const MONTH_LABELS = [tr("Jan"), tr("Feb"), tr("Mar"), tr("Apr"), tr("May"), tr("Jun"), tr("Jul"), tr("Aug"), tr("Sep"), tr("Oct"), tr("Nov"), tr("Dec")];
const WEEKDAY_LABELS = [tr("Sun"), tr("Mon"), tr("Tue"), tr("Wed"), tr("Thu"), tr("Fri"), tr("Sat")];

function formatVnd(n: number): string {
  return n.toLocaleString("en-US") + tr(" VND");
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
/** Ask Google Maps embeds for English chrome. */
function withEnglishMap(url: string): string {
  if (!/google\.[a-z.]+\/maps/.test(url)) return url;
  // Embed URLs carry their language inside the pb parameter (!1s<lang>), which overrides hl.
  let out = url.replace(/!1s[a-z]{2}(-[A-Za-z]{2})?!2s/g, "!1sen!2s");
  out = out.includes("hl=") ? out.replace(/hl=[a-zA-Z-]+/, "hl=en") : out + (out.includes("?") ? "&" : "?") + "hl=en";
  return out;
}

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
      .catch((err) => setLoadError(err instanceof Error ? err.message : tr("Couldn't load this event")))
      .finally(() => setLoading(false));
  }, [slug]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!slug) return;
    if (!fullName.trim()) {
      setSubmitError(tr("Enter your full name."));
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
      .catch((err) => setSubmitError(err instanceof Error ? err.message : tr("Registration failed. Please try again.")))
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
      .then(() => showToast(tr("Event link copied"), "success"))
      .catch(() => showToast(tr("Couldn't copy the link"), "danger"));
  }

  if (loading) {
    return (
      <div className="pub-event">
        <p className="muted" style={{ textAlign: "center", padding: 60 }}>{tr("Loading event…")}</p>
      </div>
    );
  }
  if (loadError || !event) {
    return (
      <div className="pub-event">
        <p style={{ textAlign: "center", padding: 60, color: "#EF4444" }}>{loadError || tr("This event doesn't exist")}</p>
      </div>
    );
  }

  const isFull = event.spots_left !== null && event.spots_left <= 0;
  const selectedTicket = event.ticket_types.find((t) => t.id === ticketTypeId) || null;
  const startDate = new Date(event.start_at);

  return (
    <div className="pub-event">
      <SmoothScroll />
      <div className="pe-topbar">
        <b>{tr("Events")}</b>
        <span className="pe-sp">{event.company_name}</span>
      </div>

      <div className="pe-hero">
        <div className={`pe-hero-bg${event.cover_image_url ? "" : " pe-ph"}`} style={event.cover_image_url ? { backgroundImage: `url(${event.cover_image_url})` } : undefined} />
        <div className="pe-hero-in">
          <div className="pe-chips">
            <span className={`pe-chip${event.status !== "cancelled" ? " pe-live" : ""}`}>
              {event.status === "cancelled" ? tr("Cancelled") : tr("Open for registration")}
            </span>
            {event.location && <span className="pe-chip"><Icon name="map-pin" size={14} /> {event.location}</span>}
            <span className="pe-chip">{event.is_paid ? tr("Paid") : tr("Free")}</span>
          </div>
          <h1 className="pe-title"><BlurText text={event.title} animateBy="words" delay={50} direction="bottom" trigger="load" /></h1>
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
                    <span style={{ opacity: 0.8, fontSize: 13 }}>to {formatEventDateTime(event.end_at)}</span>
                  </>
                )}
              </div>
            </div>
            <div className="pe-hm">
              <b>{event.registration_count}</b>{tr(" attending")}
            </div>
          </div>
        </div>
      </div>

      <div className="pe-container">
        <div className="pe-strip">
          <div className="pe-who">
            <div className="pe-stack" style={{ marginBottom: 6 }}>
              {event.attendee_initials.length === 0 ? (
                <span className="muted" style={{ fontSize: 13 }}>{tr("No one has registered yet")}</span>
              ) : (
                event.attendee_initials.map((init, i) => <AttendeeAvatar key={i} initials={init} />)
              )}
            </div>
            <div style={{ fontSize: 13.5, color: "var(--pe-mut)" }}>
              <b style={{ color: "var(--pe-ink)" }}>{event.registration_count}</b> registered
            </div>
          </div>
          {event.status !== "cancelled" && !isFull && <a className="pe-cta" href="#dangky">{tr("Register")}<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: "-2px", marginLeft: 6 }}><path d="M5 12h14M13 6l6 6-6 6" /></svg></a>}
        </div>

        {event.status === "cancelled" ? (
          <div className="pe-card" style={{ textAlign: "center", color: "#EF4444", marginBottom: 20 }}>{tr("This event has been cancelled.")}</div>
        ) : (
          <div className="pe-grid">
            <div className="pe-col-main">
              <div className="pe-card">
                <div className="pe-sec-h"><span className="pe-dot" />{tr("Time & place")}</div>
                <div className="pe-info2">
                  <div className="pe-ibox">
                    <div className="pe-ic"><Icon name="clock" size={18} /></div>
                    <div>
                      <div className="pe-t">{tr("When")}</div>
                      <div className="pe-v">{formatEventDateTime(event.start_at)}</div>
                      {event.end_at && <div className="pe-t" style={{ marginTop: 3 }}>to {formatEventDateTime(event.end_at)}</div>}
                    </div>
                  </div>
                  {event.location && (
                    <div className="pe-ibox">
                      <div className="pe-ic"><Icon name="map-pin" size={18} /></div>
                      <div>
                        <div className="pe-t">{tr("Where")}</div>
                        <div className="pe-v">{event.location}</div>
                      </div>
                    </div>
                  )}
                </div>
                {event.map_url && (
                  <div className="pe-mapwrap">
                    <iframe src={withEnglishMap(event.map_url)} title={tr("Event map")} loading="lazy" />
                  </div>
                )}
              </div>

              <div className="pe-card">
                <div className="pe-sec-h"><span className="pe-dot" />{tr("Attendees (")}{event.registration_count})</div>
                {event.attendee_initials.length === 0 ? (
                  <p className="muted" style={{ fontSize: 13, margin: 0 }}>{tr("No one has registered yet.")}</p>
                ) : (
                  <div className="pe-attn">
                    <div className="pe-stack">
                      {event.attendee_initials.map((init, i) => <AttendeeAvatar key={i} initials={init} />)}
                    </div>
                    <div style={{ fontSize: 14, color: "var(--pe-mut)" }}>{event.registration_count} {tr("people are going.")}</div>
                  </div>
                )}
              </div>
            </div>

            <div className="pe-col-side">
              <div className="pe-card" id="dangky">
                <div className="pe-sec-h"><span className="pe-dot" />{tr("Register")}</div>
                {result ? (
                  <div style={{ textAlign: "center", padding: "16px 0" }}>
                    <div style={{ fontSize: 36 }}>{result.status === "pending" ? "⏳" : "✅"}</div>
                    <h2 style={{ margin: "10px 0 6px", fontSize: 18 }}>
                      {result.status === "pending" ? tr("Registration sent") : tr("You're registered")}
                    </h2>
                    <p className="muted" style={{ fontSize: 13 }}>
                      {result.status === "pending" ? tr("The organiser will review your registration.") : tr("You're registered for {{p0}}.", { p0: event.title })}
                      {" "}{tr("Ticket code:")}{" "}<code>{result.ticket_code}</code>
                    </p>
                  </div>
                ) : isFull ? (
                  <p className="muted" style={{ fontSize: 13, margin: 0 }}>{tr("This event is full.")}</p>
                ) : (
                  <form onSubmit={handleSubmit}>
                    {event.is_paid && event.ticket_types.length > 0 && (
                      <label>
                        {tr("Ticket type")}
                        <select value={ticketTypeId} onChange={(e) => setTicketTypeId(e.target.value)}>
                          <option value="">{tr("— Choose a ticket —")}</option>
                          {event.ticket_types.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} — {t.price > 0 ? formatVnd(t.price) : tr("Free")}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {event.is_paid && selectedTicket && selectedTicket.price > 0 && event.bank_transfer_info && (
                      <p className="pe-note" style={{ background: "#F7F7F3", border: "1px solid var(--pe-line)", borderRadius: 10, padding: 10 }}>
                        💳 {event.bank_transfer_info}
                      </p>
                    )}
                    <label>
                      {tr("Full name")}{" "}<span style={{ color: "#EF4444" }}>*</span>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (submitError) setSubmitError(null);
                        }}
                        placeholder={tr("Your name")}
                        style={{ borderColor: submitError && !fullName.trim() ? "#EF4444" : undefined }}
                      />
                    </label>
                    <label>
                      Email
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@email.com" />
                    </label>
                    <label>
                      {tr("Phone number")}
                      <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" />
                    </label>
                    <label>
                      {tr("Note (optional)")}
                      <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("Questions for the organiser, dietary needs…")} />
                    </label>

                    {submitError && <p style={{ color: "#EF4444", fontSize: 13 }}>{submitError}</p>}

                    <button className="pe-submit" type="submit" disabled={submitting}>
                      {submitting ? tr("Sending…") : tr("Confirm registration")}
                    </button>
                    <p className="pe-note">{tr("Your details are only used to run this event.")}</p>
                  </form>
                )}
              </div>

              {event.host_name && (
                <div className="pe-card">
                  <div className="pe-sec-h"><span className="pe-dot" />{tr("Organiser")}</div>
                  <div className="pe-host">
                    <div className="pe-hava">{event.host_name.slice(0, 1).toUpperCase()}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{event.host_name}</div>
                      <div style={{ fontSize: 13, color: "var(--pe-mut)" }}>{tr("Organised by")}{" "}{event.company_name}</div>
                    </div>
                  </div>
                  <div className="pe-btns">
                    <a className="pe-btn2" href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer">{tr("Add to calendar")}</a>
                    <button className="pe-btn2" type="button" onClick={handleShare}>{tr("Share")}</button>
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

      <div className="pe-foot">{tr("Event page made with Ledgerly")}</div>
    </div>
  );
}
