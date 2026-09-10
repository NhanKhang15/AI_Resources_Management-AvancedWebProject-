const GRADIENTS = [
  "linear-gradient(135deg,#6366f1,#8b5cf6,#ec4899)",
  "linear-gradient(135deg,#0ea5e9,#22c7e8,#10b981)",
  "linear-gradient(135deg,#f59e0b,#ef4444)",
];

/** Banner chỉ mang tính trang trí (không lưu ở backend) — chọn cố định theo id để không đổi màu mỗi lần tải lại. */
export function gradientForId(id: string): string {
  const sum = [...id].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return GRADIENTS[sum % GRADIENTS.length];
}

export function formatEventDateTime(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  return `${hh}:${mm} · ${dd}/${mo}/${d.getFullYear()}`;
}

/** input[type=datetime-local] cần "YYYY-MM-DDTHH:mm" theo giờ địa phương (không phải ISO UTC). */
export function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
