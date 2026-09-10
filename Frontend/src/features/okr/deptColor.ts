const PALETTE = ["#4F6EF7", "#0EA5E9", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6", "#0D9488", "#AEB6C4", "#EF4444"];

/** Màu chip phòng ban — cố định theo tên để không đổi mỗi lần tải lại. */
export function colorForDept(name: string | null): string {
  if (!name) return "#AEB6C4";
  const sum = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return PALETTE[sum % PALETTE.length];
}
