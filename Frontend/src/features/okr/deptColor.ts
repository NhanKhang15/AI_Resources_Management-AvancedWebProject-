const PALETTE = ["#4F6A08", "#1F4D3A", "#2F6B3F", "#3F5507", "#141513", "#3C5A14", "#5E7A1E", "#3C3F39"];

/** Màu chip phòng ban — cố định theo tên để không đổi mỗi lần tải lại. */
export function colorForDept(name: string | null): string {
  if (!name) return "#9A9D94";
  const sum = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return PALETTE[sum % PALETTE.length];
}
