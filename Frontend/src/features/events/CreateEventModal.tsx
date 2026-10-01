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

const EMPTY_TICKET: TicketTypeDraft = { name: "Vé tham dự", price: 0, quantity: 0 };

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
      setError(err instanceof Error ? err.message : "Tải ảnh bìa thất bại");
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
      setError("Vui lòng nhập tên sự kiện (bắt buộc).");
      return;
    }
    if (!startAt) {
      setError("Vui lòng chọn ngày giờ bắt đầu.");
      return;
    }
    if (endAt && endAt <= startAt) {
      setError("Ngày giờ kết thúc phải sau ngày giờ bắt đầu.");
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
      setError(err instanceof Error ? err.message : "Tạo sự kiện thất bại");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} title={modalTitle ?? "✨ Tạo sự kiện"} onClose={onClose}>
      <form className="settings-form" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <label>
          <span>Tên sự kiện <span className="text-red-500" title="Bắt buộc">*</span></span>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (e.target.value.trim()) setError(null);
            }}
            placeholder="VD: Ra mắt sản phẩm mới"
            style={{ borderColor: error && !title.trim() ? "var(--red, #ef4444)" : undefined }}
          />
        </label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ flex: 1, minWidth: 180 }}>
            <span>Bắt đầu <span className="text-red-500">*</span></span>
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
            <span>Kết thúc (tuỳ chọn)</span>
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
            Địa điểm
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="VD: Khách sạn Rex, 141 Nguyễn Huệ, Q1" />
          </label>
          <label style={{ flex: 1, minWidth: 180 }}>
            Link bản đồ/online
            <input type="text" value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} placeholder="Google Maps / Zoom..." />
          </label>
        </div>
        <label>
          Mô tả
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Nội dung, chương trình, khách mời..." />
        </label>
        <div>
          <div style={{ fontWeight: 600, fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>Ảnh bìa</div>
          <input type="file" accept="image/*" onChange={handleCoverUpload} disabled={uploadingCover} style={{ fontSize: 13 }} />
          {uploadingCover && <small className="muted"> Đang tải ảnh lên...</small>}
          {coverImageUrl && !uploadingCover && (
            <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 8 }}>
              <img src={coverImageUrl} alt="Ảnh bìa" style={{ height: 48, borderRadius: 6, objectFit: "cover" }} />
              <button type="button" className="btn btn-ghost" onClick={() => setCoverImageUrl(null)}>Gỡ ảnh</button>
            </div>
          )}
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: 8, flexDirection: "row" }}>
          <input type="checkbox" checked={visibility === "public"} onChange={(e) => setVisibility(e.target.checked ? "public" : "private")} />
          Công khai (khách ngoài đăng ký, có link công khai)
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, flexDirection: "row" }}>
          <input type="checkbox" checked={requiresApproval} onChange={(e) => setRequiresApproval(e.target.checked)} />
          Duyệt đăng ký thủ công
        </label>
        <label>
          Giới hạn số lượng (0 = không giới hạn)
          <input type="number" min={0} value={capacity} onChange={(e) => setCapacity(Math.max(0, Number(e.target.value) || 0))} />
        </label>

        <label style={{ display: "flex", alignItems: "center", gap: 8, flexDirection: "row" }}>
          <input type="checkbox" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />
          💵 Sự kiện có thu phí (bán vé)
        </label>
        {isPaid && (
          <div style={{ padding: 10, background: "var(--bg, #F8FAFC)", borderRadius: 8, display: "flex", flexDirection: "column", gap: 8 }}>
            <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>Các loại vé (giá 0 = miễn phí). Để trống nếu chỉ RSVP.</p>
            {ticketTypes.map((t, idx) => (
              <div key={idx} style={{ display: "flex", gap: 6 }}>
                <input type="text" value={t.name} onChange={(e) => updateTicket(idx, { name: e.target.value })} placeholder="Tên vé" style={{ flex: 2 }} />
                <input type="number" min={0} value={t.price} onChange={(e) => updateTicket(idx, { price: Math.max(0, Number(e.target.value) || 0) })} placeholder="Giá (đ)" style={{ flex: 1 }} />
                <input type="number" min={0} value={t.quantity} onChange={(e) => updateTicket(idx, { quantity: Math.max(0, Number(e.target.value) || 0) })} placeholder="SL (0=∞)" style={{ flex: 1 }} />
                <button type="button" className="btn btn-ghost" onClick={() => removeTicket(idx)}>✕</button>
              </div>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={() => setTicketTypes((prev) => [...prev, { name: "", price: 0, quantity: 0 }])} style={{ alignSelf: "flex-start" }}>
              + Thêm loại vé
            </Button>
            <label>
              Thông tin chuyển khoản (hiện cho khách khi có phí)
              <input
                type="text"
                value={bankTransferInfo}
                onChange={(e) => setBankTransferInfo(e.target.value)}
                placeholder="VD: Vietcombank - 0123456789 - CONG TY TNG - Nội dung: [Tên] [Sự kiện]"
              />
            </label>
          </div>
        )}

        {error && <div className="text-sm text-red-600 font-medium">{error}</div>}

        <Button variant="primary" type="submit" disabled={submitting}>
          {submitting ? "Đang lưu..." : submitLabel ?? "✨ Tạo sự kiện"}
        </Button>
      </form>
    </Modal>
  );
}
