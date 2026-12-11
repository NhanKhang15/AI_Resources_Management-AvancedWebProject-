import { tr } from "@/i18n";
/**
 * Display labels for enum values the backend stores in Vietnamese
 * (task status, project stages, roles). The stored values stay unchanged
 * because backend logic compares against them; only the UI shows English.
 */
const LABELS: Record<string, string> = {
  // Task status
  "Ý tưởng": tr("Idea"),
  "Cần làm": tr("To do"),
  "Đang làm": tr("In progress"),
  "Hoàn thành": tr("Done"),
  // Project stages
  "Đề xuất & Chọn": tr("Proposal"),
  "Định nghĩa": tr("Definition"),
  "R&D": "R&D",
  "Triển khai": tr("Delivery"),
  "Tạm dừng": tr("On hold"),
  "Đang thực hiện": tr("In progress"),
  "Lên kế hoạch": tr("Planning"),
  // Performance grades
  "Tốt": tr("Good"),
  "Khá": tr("Fair"),
  "Cần cải thiện": tr("Needs improvement"),
  "Thấp": tr("Low"),
  // Common roles
  "Giám đốc": tr("Director"),
  "Quản lý": tr("Manager"),
  "Nhân viên": tr("Employee"),
  "Kế toán": tr("Accountant"),
  "Trưởng phòng": tr("Head of department"),
  "Trưởng nhóm": tr("Team lead"),
};

export function label(value: string | null | undefined): string {
  if (!value) return "";
  return LABELS[value] ?? value;
}
