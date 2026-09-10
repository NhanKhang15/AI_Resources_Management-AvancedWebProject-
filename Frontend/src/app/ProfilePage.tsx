import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { updateMyProfile } from "../api/auth";

export function ProfilePage() {
  const { employee, refetch } = useAuth();
  const { showToast } = useToast();

  const [phone, setPhone] = useState("");
  const [zalo, setZalo] = useState("");
  const [address, setAddress] = useState("");
  const [dependents, setDependents] = useState("");
  const [hobbies, setHobbies] = useState("");
  const [dreams, setDreams] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!employee) return;
    setPhone(employee.phone || "");
    setZalo(employee.zalo || "");
    setAddress(employee.address || "");
    setDependents(employee.dependents || "");
    setHobbies(employee.hobbies || "");
    setDreams(employee.dreams || "");
  }, [employee]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateMyProfile({ phone, zalo, address, dependents, hobbies, dreams });
      await refetch();
      showToast("Đã lưu hồ sơ cá nhân thành công", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Lưu hồ sơ thất bại", "danger");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShellPage initialNavId="profile">
      <div className="page-head">
        <h1>👤 Hồ sơ của tôi</h1>
        <p className="page-sub">Thông tin cá nhân của bạn. Mục công ty (chức danh, phòng ban, cấp bậc) do tổ chức quản lý.</p>
      </div>

      <Panel>
        <div className="panel-h">🏢 Thông tin công ty</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 14, padding: "4px 2px" }}>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Họ tên</div>
            <b style={{ fontSize: 15 }}>{employee?.full_name || "—"}</b>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Email</div>
            <span style={{ fontSize: 14 }}>{employee?.email || "—"}</span>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Chức danh</div>
            <span style={{ fontSize: 14 }}>{employee?.position_title || "—"}</span>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Phòng ban</div>
            <span style={{ fontSize: 14 }}>{employee?.department || "—"}</span>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Vai trò</div>
            <span style={{ fontSize: 14 }}>{employee?.companies?.[0]?.role_in_company || "—"}</span>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Cấp bậc</div>
            <span style={{ fontSize: 14 }}>Level {employee?.level ?? "—"} · {employee?.points ?? 0} điểm</span>
          </div>
        </div>
      </Panel>

      <Panel>
        <div className="panel-h">📝 Thông tin cá nhân (bạn tự cập nhật)</div>
        <form onSubmit={handleSaveProfile} className="settings-form" style={{ maxWidth: 720 }}>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <label style={{ flex: 1, minWidth: 200 }}>
              📞 Số điện thoại
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" />
            </label>
            <label style={{ flex: 1, minWidth: 200 }}>
              💬 Zalo
              <input type="text" value={zalo} onChange={(e) => setZalo(e.target.value)} placeholder="Số Zalo" />
            </label>
          </div>

          <label>
            🏠 Địa chỉ
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành" />
          </label>

          <label>
            👨‍👩‍👧 Người phụ thuộc
            <textarea
              rows={3}
              value={dependents}
              onChange={(e) => setDependents(e.target.value)}
              placeholder={`Mỗi người 1 dòng — VD: Con: Nguyễn An (2018); Mẹ: Trần Hoa (1960)…`}
            />
          </label>

          <label>
            🎯 Sở thích
            <input type="text" value={hobbies} onChange={(e) => setHobbies(e.target.value)} placeholder="VD: Bóng đá, đọc sách, du lịch, nhiếp ảnh…" />
          </label>

          <label>
            ✨ Mơ ước / mục tiêu cá nhân
            <textarea
              rows={2}
              value={dreams}
              onChange={(e) => setDreams(e.target.value)}
              placeholder="Điều bạn mong muốn đạt được trong công việc & cuộc sống…"
            />
          </label>

          <Button variant="primary" type="submit" disabled={saving} style={{ alignSelf: "flex-start", marginTop: 8 }}>
            {saving ? "Đang lưu..." : "Lưu hồ sơ"}
          </Button>
        </form>
      </Panel>
    </AppShellPage>
  );
}
