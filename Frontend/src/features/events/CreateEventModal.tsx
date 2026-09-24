import { useEffect, useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import type { EventVisibility } from "../../api/communityEvents";
import { toDatetimeLocalValue } from "./eventFormat";

export interface CreateEventData {
  title: string;
  location: string;
  start_at: string;
  end_at: string | null;
  visibility: EventVisibility;
  description: string;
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

export function CreateEventModal({ isOpen, onClose, onCreate, initial, modalTitle, submitLabel }: CreateEventModalProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [startAt, setStartAt] = useState(initial ? toDatetimeLocalValue(initial.start_at) : "");
  const [endAt, setEndAt] = useState(initial ? toDatetimeLocalValue(initial.end_at) : "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [visibility, setVisibility] = useState<EventVisibility>(initial?.visibility ?? "public");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(initial?.title ?? "");
    setStartAt(initial ? toDatetimeLocalValue(initial.start_at) : "");
    setEndAt(initial ? toDatetimeLocalValue(initial.end_at) : "");
    setLocation(initial?.location ?? "");
    setDescription(initial?.description ?? "");
    setVisibility(initial?.visibility ?? "public");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  function reset() {
    setTitle("");
    setStartAt("");
    setEndAt("");
    setLocation("");
    setDescription("");
    setVisibility("public");
    setError(null);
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
        start_at: new Date(startAt).toISOString(),
        end_at: endAt ? new Date(endAt).toISOString() : null,
        visibility,
        description: description.trim(),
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
        <label>
          Địa điểm
          <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="VD: Khách sạn Rex" />
        </label>
        <label>
          Mô tả (tuỳ chọn)
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Nội dung, chương trình sự kiện..." />
        </label>
        <label>
          Phạm vi
          <select value={visibility} onChange={(e) => setVisibility(e.target.value as EventVisibility)}>
            <option value="public">🌐 Công khai (có trang đăng ký ngoài)</option>
            <option value="private">🔒 Nội bộ</option>
          </select>
        </label>

        {error && <div className="text-sm text-red-600 font-medium">{error}</div>}

        <Button variant="primary" type="submit" disabled={submitting}>
          {submitting ? "Đang lưu..." : submitLabel ?? "✨ Tạo sự kiện"}
        </Button>
      </form>
    </Modal>
  );
}
