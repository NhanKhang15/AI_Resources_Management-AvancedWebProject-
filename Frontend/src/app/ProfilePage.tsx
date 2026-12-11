import { tr } from "@/i18n";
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
      showToast(tr("Profile saved"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't save your profile"), "danger");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShellPage initialNavId="profile">
      <div className="page-head">
        <h1>{tr("My profile")}</h1>
        <p className="page-sub">{tr("Your personal details. Company fields (title, department, level) are managed by your organisation.")}</p>
      </div>

      <Panel>
        <div className="panel-h">{tr("Company details")}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 14, padding: "4px 2px" }}>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>{tr("Name")}</div>
            <b style={{ fontSize: 15 }}>{employee?.full_name || "—"}</b>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Email</div>
            <span style={{ fontSize: 14 }}>{employee?.email || "—"}</span>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>{tr("Title")}</div>
            <span style={{ fontSize: 14 }}>{employee?.position_title || "—"}</span>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>{tr("Department")}</div>
            <span style={{ fontSize: 14 }}>{employee?.department || "—"}</span>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>{tr("Role")}</div>
            <span style={{ fontSize: 14 }}>{employee?.companies?.[0]?.role_in_company || "—"}</span>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>{tr("Level")}</div>
            <span style={{ fontSize: 14 }}>{tr("Level")}{" "}{employee?.level ?? "—"} · {employee?.points ?? 0} {tr("points")}</span>
          </div>
        </div>
      </Panel>

      <Panel>
        <div className="panel-h">{tr("Personal details (you can edit these)")}</div>
        <form onSubmit={handleSaveProfile} className="settings-form" style={{ maxWidth: 720 }}>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <label style={{ flex: 1, minWidth: 200 }}>
              {tr("Phone number")}
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" />
            </label>
            <label style={{ flex: 1, minWidth: 200 }}>
              💬 Zalo
              <input type="text" value={zalo} onChange={(e) => setZalo(e.target.value)} placeholder={tr("Zalo number")} />
            </label>
          </div>

          <label>
            {tr("Address")}
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder={tr("Street, ward, district, city")} />
          </label>

          <label>
            {tr("Dependants")}
            <textarea
              rows={3}
              value={dependents}
              onChange={(e) => setDependents(e.target.value)}
              placeholder={tr("One per line, e.g. Child: An Nguyen (2018); Mother: Hoa Tran (1960)…")}
            />
          </label>

          <label>
            {tr("Hobbies")}
            <input type="text" value={hobbies} onChange={(e) => setHobbies(e.target.value)} placeholder={tr("e.g. Football, reading, travel, photography…")} />
          </label>

          <label>
            {tr("Personal goals")}
            <textarea
              rows={2}
              value={dreams}
              onChange={(e) => setDreams(e.target.value)}
              placeholder={tr("What you want to achieve at work and in life…")}
            />
          </label>

          <Button variant="primary" type="submit" disabled={saving} style={{ alignSelf: "flex-start", marginTop: 8 }}>
            {saving ? tr("Saving…") : tr("Save profile")}
          </Button>
        </form>
      </Panel>
    </AppShellPage>
  );
}
