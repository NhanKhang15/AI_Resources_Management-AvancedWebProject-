import { tr } from "@/i18n";
import { useEffect, useState, type ChangeEvent } from "react";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import type { EventVisibility } from "../../api/communityEvents";
import { toDatetimeLocalValue } from "./eventFormat";
import { uploadFile } from "../../api/events";

export interface TicketTypeDraft {
  name: string;
  price: number;
  quantity: number;
}

export interface CreateEventData {
  title: string;
  location: string;
  map_url: string;
  cover_image_url: string | null;
  start_at: string;
  end_at: string | null;
  visibility: EventVisibility;
  description: string;
  requires_approval: boolean;
  capacity: number;
  is_paid: boolean;
  bank_transfer_info: string;
  ticket_types: TicketTypeDraft[];
}

/**
 * CreateEventModal
 * Form tạo/sửa sự kiện (tên, ngày giờ, địa điểm, công khai/nội bộ) — gọi
 * onCreate với dữ liệu thật để cha gửi lên backend. Truyền `initial` để dùng
 * làm form sửa (EventManagePage).
 */
export interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: CreateEventData) => void | Promise<void>;
  initial?: CreateEventData;
  modalTitle?: string;
  submitLabel?: string;
}

const EMPTY_TICKET: TicketTypeDraft = { name: tr("General admission"), price: 0, quantity: 0 };

export function CreateEventModal({ isOpen, onClose, onCreate, initial, modalTitle, submitLabel }: CreateEventModalProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [startAt, setStartAt] = useState(initial ? toDatetimeLocalValue(initial.start_at) : "");
  const [endAt, setEndAt] = useState(initial ? toDatetimeLocalValue(initial.end_at) : "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [mapUrl, setMapUrl] = useState(initial?.map_url ?? "");
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(initial?.cover_image_url ?? null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [visibility, setVisibility] = useState<EventVisibility>(initial?.visibility ?? "public");
  const [requiresApproval, setRequiresApproval] = useState(initial?.requires_approval ?? false);
  const [capacity, setCapacity] = useState(initial?.capacity ?? 0);
  const [isPaid, setIsPaid] = useState(initial?.is_paid ?? false);
  const [ticketTypes, setTicketTypes] = useState<TicketTypeDraft[]>(initial?.ticket_types?.length ? initial.ticket_types : [EMPTY_TICKET]);
  const [bankTransferInfo, setBankTransferInfo] = useState(initial?.bank_transfer_info ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(initial?.title ?? "");
    setStartAt(initial ? toDatetimeLocalValue(initial.start_at) : "");
    setEndAt(initial ? toDatetimeLocalValue(initial.end_at) : "");
    setLocation(initial?.location ?? "");
    setMapUrl(initial?.map_url ?? "");
    setCoverImageUrl(initial?.cover_image_url ?? null);
    setDescription(initial?.description ?? "");
    setVisibility(initial?.visibility ?? "public");
    setRequiresApproval(initial?.requires_approval ?? false);
    setCapacity(initial?.capacity ?? 0);
    setIsPaid(initial?.is_paid ?? false);
    setTicketTypes(initial?.ticket_types?.length ? initial.ticket_types : [EMPTY_TICKET]);
    setBankTransferInfo(initial?.bank_transfer_info ?? "");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  function reset() {
    setTitle("");
    setStartAt("");
    setEndAt("");
    setLocation("");
    setMapUrl("");
    setCoverImageUrl(null);
    setDescription("");
    setVisibility("public");
    setRequiresApproval(false);
    setCapacity(0);
    setIsPaid(false);
    setTicketTypes([EMPTY_TICKET]);
    setBankTransferInfo("");
    setError(null);
  }

  async function handleCoverUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const res = await uploadFile(file);
      setCoverImageUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Cover upload failed"));
    } finally {
      setUploadingCover(false);
      e.target.value = "";
    }
  }

  function updateTicket(idx: number, patch: Partial<TicketTypeDraft>) {
    setTicketTypes((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  }

  function removeTicket(idx: number) {
    setTicketTypes((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit() {
    if (!title.trim()) {
      setError(tr("Enter an event name."));
      return;
    }
    if (!startAt) {
      setError(tr("Choose a start date and time."));
      return;
    }
    if (endAt && endAt <= startAt) {
      setError(tr("The end must be after the start."));
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        location: location.trim(),
        map_url: mapUrl.trim(),
        cover_image_url: coverImageUrl,
        start_at: new Date(startAt).toISOString(),
        end_at: endAt ? new Date(endAt).toISOString() : null,
        visibility,
        description: description.trim(),
        requires_approval: requiresApproval,
        capacity,
        is_paid: isPaid,
        bank_transfer_info: bankTransferInfo.trim(),
        ticket_types: isPaid ? ticketTypes.filter((t) => t.name.trim()) : [],
      });
      reset();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn't create the event"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} title={modalTitle ?? tr("New event")} onClose={onClose}>
      <form className="settings-form" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <label>
          <span>{tr("Event name")}{" "}<span className="text-red-500" title={tr("Required")}>*</span></span>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (e.target.value.trim()) setError(null);
            }}
            placeholder={tr("e.g. New product launch")}
            style={{ borderColor: error && !title.trim() ? "var(--red, #ef4444)" : undefined }}
          />
        </label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ flex: 1, minWidth: 180 }}>
            <span>{tr("Start")}{" "}<span className="text-red-500">*</span></span>
            <input
              type="datetime-local"
              value={startAt}
              onChange={(e) => {
                setStartAt(e.target.value);
                if (error) setError(null);
              }}
              style={{ borderColor: error && !startAt ? "var(--red, #ef4444)" : undefined }}
            />
          </label>
          <label style={{ flex: 1, minWidth: 180 }}>
            <span>{tr("End (optional)")}</span>
            <input
              type="datetime-local"
              value={endAt}
              onChange={(e) => {
                setEndAt(e.target.value);
                if (error) setError(null);
              }}
              style={{ borderColor: error && endAt && endAt <= startAt ? "var(--red, #ef4444)" : undefined }}
            />
          </label>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ flex: 1, minWidth: 180 }}>
            {tr("Location")}
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder={tr("e.g. Rex Hotel, 141 Nguyen Hue, District 1")} />
          </label>
          <label style={{ flex: 1, minWidth: 180 }}>
            {tr("Map or online link")}
            <input type="text" value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} placeholder="Google Maps / Zoom..." />
          </label>
        </div>
        <label>
          {tr("Description")}
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={tr("Agenda, programme, guests…")} />
        </label>
        <div>
          <div style={{ fontWeight: 600, fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>{tr("Cover image")}</div>
          <input type="file" accept="image/*" onChange={handleCoverUpload} disabled={uploadingCover} style={{ fontSize: 13 }} />
          {uploadingCover && <small className="muted"> {tr("Uploading…")}</small>}
          {coverImageUrl && !uploadingCover && (
            <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 8 }}>
              <img src={coverImageUrl} alt={tr("Cover image")} style={{ height: 48, borderRadius: 6, objectFit: "cover" }} />
              <button type="button" className="btn btn-ghost" onClick={() => setCoverImageUrl(null)}>{tr("Remove image")}</button>
            </div>
          )}
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: 8, flexDirection: "row" }}>
          <input type="checkbox" checked={visibility === "public"} onChange={(e) => setVisibility(e.target.checked ? "public" : "private")} />
          {tr("Public (outside guests can register via a public link)")}
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, flexDirection: "row" }}>
          <input type="checkbox" checked={requiresApproval} onChange={(e) => setRequiresApproval(e.target.checked)} />
          {tr("Approve registrations manually")}
        </label>
        <label>
          {tr("Capacity (0 = unlimited)")}
          <input type="number" min={0} value={capacity} onChange={(e) => setCapacity(Math.max(0, Number(e.target.value) || 0))} />
        </label>

        <label style={{ display: "flex", alignItems: "center", gap: 8, flexDirection: "row" }}>
          <input type="checkbox" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />
          {tr("Paid event (sell tickets)")}
        </label>
        {isPaid && (
          <div style={{ padding: 10, background: "var(--bg, #F7F7F3)", borderRadius: 8, display: "flex", flexDirection: "column", gap: 8 }}>
            <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>{tr("Ticket types (price 0 = free). Leave empty for RSVP only.")}</p>
            {ticketTypes.map((t, idx) => (
              <div key={idx} style={{ display: "flex", gap: 6 }}>
                <input type="text" value={t.name} onChange={(e) => updateTicket(idx, { name: e.target.value })} placeholder={tr("Ticket name")} style={{ flex: 2 }} />
                <input type="number" min={0} value={t.price} onChange={(e) => updateTicket(idx, { price: Math.max(0, Number(e.target.value) || 0) })} placeholder={tr("Price (VND)")} style={{ flex: 1 }} />
                <input type="number" min={0} value={t.quantity} onChange={(e) => updateTicket(idx, { quantity: Math.max(0, Number(e.target.value) || 0) })} placeholder="SL (0=∞)" style={{ flex: 1 }} />
                <button type="button" className="btn btn-ghost" onClick={() => removeTicket(idx)}>✕</button>
              </div>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={() => setTicketTypes((prev) => [...prev, { name: "", price: 0, quantity: 0 }])} style={{ alignSelf: "flex-start" }}>
              {tr("+ Add ticket type")}
            </Button>
            <label>
              {tr("Bank transfer details (shown to guests for paid tickets)")}
              <input
                type="text"
                value={bankTransferInfo}
                onChange={(e) => setBankTransferInfo(e.target.value)}
                placeholder={tr("e.g. Bank, account number, account name, reference: [Name] [Event]")}
              />
            </label>
          </div>
        )}

        {error && <div className="text-sm text-red-600 font-medium">{error}</div>}

        <Button variant="primary" type="submit" disabled={submitting}>
          {submitting ? tr("Saving…") : submitLabel ?? tr("Create event")}
        </Button>
      </form>
    </Modal>
  );
}
