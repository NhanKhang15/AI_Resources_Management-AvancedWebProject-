import { tr } from "@/i18n";
import { AppShellPage } from "../layout/AppShellPage";
import { AssistantWrap } from "../features/assistant/AssistantWrap";
import { currentUser } from "../mocks/user";
import { useAuth } from "../auth/AuthContext";
import type { UserProfile } from "../types/assistant";

/**
 * AssistantPage
 * Trang Trợ lý — dùng khung dùng chung `AppShellPage` (Sidebar/Topbar/Footer)
 * và nội dung riêng `AssistantWrap` (panel "việc cần để ý" + chat lấy dữ liệu
 * thật từ backend, không còn phụ thuộc mocks/attention).
 * Thẻ HTML gốc: toàn bộ <body> của trang "Trợ lý · Vela AI".
 */
export function AssistantPage() {
  const { employee } = useAuth();

  const user: UserProfile = employee
    ? {
        employeeId: employee.id,
        name: employee.full_name,
        role: employee.companies?.[0]?.role_in_company || employee.position_title || tr("Employee"),
        avatarUrl: employee.avatar_url || "/avatar-placeholder.svg",
        email: employee.email,
        rating: employee.rating,
        level: employee.level,
        managedStaff: employee.direct_reports_count,
        achievementPoints: employee.points,
      }
    : currentUser;

  return (
    <AppShellPage initialNavId="assistant">
      <AssistantWrap threadId="0" user={user} quote={tr("Discipline is the bridge between goals and results.")} />
    </AppShellPage>
  );
}
