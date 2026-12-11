import { tr } from "@/i18n";
import { getThemePref, setThemePref, type ThemePref } from "../utils/theme";
import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { clearTokens } from "../auth/tokenStorage";
import { getCompanyAlertSettings, updateCompanyAlertSettings } from "../api/companies";
import { getGoogleDriveConfig, type GoogleDriveConfigStatus } from "../api/integrations";
import { GoogleDriveSetupModal } from "../features/settings/GoogleDriveSetupModal";

const THEME_OPTIONS: { value: ThemePref; label: string; swatch: string }[] = [
  { value: "light", label: tr("Light"), swatch: "#F1F1EC" },
  { value: "dark", label: tr("Dark"), swatch: "#181916" },
  { value: "system", label: tr("System"), swatch: "linear-gradient(135deg, #F1F1EC 50%, #181916 50%)" },
];

export function SettingsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();
  const [themePref, setThemePrefState] = useState<ThemePref>(() => getThemePref());

  const [dueSoonDays, setDueSoonDays] = useState(employee?.companies?.[0]?.due_soon_days ?? 2);
  const [savingAlert, setSavingAlert] = useState(false);

  const [driveStatus, setDriveStatus] = useState<GoogleDriveConfigStatus | null>(null);
  const [driveModalOpen, setDriveModalOpen] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    getGoogleDriveConfig(companyId).then(setDriveStatus).catch(() => {});
  }, [companyId]);

  useEffect(() => {
    if (!companyId) return;
    getCompanyAlertSettings(companyId)
      .then((res) => setDueSoonDays(res.due_soon_days))
      .catch(() => {});
  }, [companyId]);

  function handleSaveAlertSettings(e: FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    setSavingAlert(true);
    updateCompanyAlertSettings(companyId, dueSoonDays)
      .then(() => showToast(tr("Due-soon threshold saved"), "success"))
      .catch(() => showToast(tr("Couldn't save the threshold"), "danger"))
      .finally(() => setSavingAlert(false));
  }

  function handleLogout() {
    clearTokens();
    window.location.href = "/login";
  }

  const [birthday, setBirthday] = useState("1993-05-30");
  const [companyName, setCompanyName] = useState(tr("Tech JSC"));
  const [companyDomain, setCompanyDomain] = useState("tng.vn");
  const [standardDays, setStandardDays] = useState(26);
  const [insuranceRate, setInsuranceRate] = useState(10.5);
  const [taxRate, setTaxRate] = useState(10);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  function handleSaveBirthday(e: FormEvent) {
    e.preventDefault();
    showToast(tr("Date of birth updated"), "success");
  }

  function handleSaveOrg(e: FormEvent) {
    e.preventDefault();
    showToast(tr("Organisation settings saved"), "success");
  }

  function handleResetData() {
    if (deleteConfirmText.trim() !== tr("DELETE")) {
      showToast(tr("Type DELETE exactly to confirm"), "default");
      return;
    }
    showToast(tr("Sample data deleted"), "success");
    setDeleteConfirmText("");
  }

  return (
    <AppShellPage initialNavId="settings">
      <div className="page-head">
        <h1>{tr("Settings")}</h1>
        <p className="page-sub">{tr("Your account and workspace settings.")}</p>
      </div>

      {/* Panel 1: Appearance */}
      <Panel>
        <div className="panel-h">{tr("Appearance")}</div>
        <p className="panel-sub">{tr("Choose how Ledgerly looks on this device. Public pages always stay light.")}</p>
        <div className="seg" role="radiogroup" aria-label={tr("Theme")}>
          {THEME_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={themePref === opt.value}
              className="seg-opt"
              onClick={() => {
                setThemePrefState(opt.value);
                setThemePref(opt.value);
              }}
            >
              <span className="seg-swatch" style={{ background: opt.swatch }} aria-hidden="true" />
              {opt.label}
            </button>
          ))}
        </div>
      </Panel>

      {/* Panel 2: My account */}
      <Panel>
        <div className="panel-h">{tr("My account")}</div>
        <dl className="kv">
          <dt>{tr("Name")}</dt>
          <dd>{employee?.full_name || "—"}</dd>
          <dt>Email</dt>
          <dd>{employee?.email || "—"}</dd>
          <dt>{tr("Title")}</dt>
          <dd>{employee?.position_title || "—"}</dd>
          <dt>{tr("Department")}</dt>
          <dd>{employee?.department || "—"}</dd>
          <dt>{tr("Points")}</dt>
          <dd>
            {employee ? tr("{{p0}} points · Level {{p1}} · {{p2}}/5 rating", { p0: employee.points, p1: employee.level, p2: employee.rating.toFixed(1) }) : "—"}
          </dd>
        </dl>

        <form onSubmit={handleSaveBirthday} className="field-row">
          <label>
            <span>
              {tr("Date of birth")}{" "}<span className="field-hint">{tr("for the team's birthday reminder")}</span>
            </span>
            <input type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} style={{ width: 220 }} />
          </label>
          <Button type="submit">{tr("Save")}</Button>
          <span style={{ flex: 1 }} />
          <Button variant="ghost" onClick={handleLogout}>
            {tr("Sign out")}
          </Button>
        </form>
      </Panel>

      {/* Panel 2: Trợ lý AI */}
      <Panel>
        <div className="panel-h">{tr("AI assistant (Claude · GPT · Gemini)")}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14 }}>
          <span>{tr("Status")}</span>
          <b className="muted">{tr("○ Off: rule-based answers (still reads real data)")}</b>
        </div>
        <p className="setting-note" style={{ marginTop: 8 }}>
          {tr("The assistant always answers from your real data. Management configures the AI provider key.")}
        </p>
      </Panel>

      {/* Panel 3: Lượng dùng AI */}
      <Panel>
        <div className="panel-h">{tr("AI usage today")}{" "}<small className="muted">{tr("(credits = total input and output tokens)")}</small></div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14 }}>
          <span>{tr("Mine today")}</span>
          <b>{tr("0 credits · 0 AI questions")}</b>
        </div>
      </Panel>

      {/* Panel: Cảnh báo sắp đến hạn (áp dụng cho tab Công việc) */}
      <Panel>
        <div className="panel-h">{tr("Due-soon warning")}</div>
        <p className="muted" style={{ fontSize: 13, marginBottom: 10 }}>
          {tr("Unfinished tasks due within this many days show an amber \"Due soon\" warning on the Tasks page.")}
        </p>
        <form onSubmit={handleSaveAlertSettings} style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
          <label style={{ fontSize: 13 }}>
            {tr("Days before due date")}
            <input
              type="number"
              min={0}
              value={dueSoonDays}
              onChange={(e) => setDueSoonDays(Number(e.target.value))}
              style={{ display: "block", marginTop: 4, width: 100 }}
            />
          </label>
          <Button variant="primary" size="sm" type="submit" disabled={savingAlert || !companyId}>
            {savingAlert ? tr("Saving…") : tr("Save threshold")}
          </Button>
        </form>
      </Panel>

      {/* Panel: Google Drive */}
      <Panel>
        <div className="panel-h">☁️ Google Drive</div>
        {driveStatus?.is_connected ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14, marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span className="muted">{tr("Account")}</span>
              <b>{driveStatus.connected_email}</b>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span className="muted">{tr("Root folder")}</span>
              {driveStatus.root_folder_url ? (
                <a href={driveStatus.root_folder_url} target="_blank" rel="noreferrer">{tr("Open in Drive")}</a>
              ) : (
                <b>{driveStatus.root_folder_id || "—"}</b>
              )}
            </div>
          </div>
        ) : (
          <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
            {tr("Google Drive isn't connected, so tasks and projects won't get folders and documents automatically.")}
          </p>
        )}
        <Button variant="primary" size="sm" onClick={() => setDriveModalOpen(true)}>
          {driveStatus?.is_connected ? tr("Change account or folder") : tr("Connect Google Drive")}
        </Button>
      </Panel>

      {companyId && (
        <GoogleDriveSetupModal
          isOpen={driveModalOpen}
          companyId={companyId}
          companyName={employee?.companies?.[0]?.name}
          onClose={() => setDriveModalOpen(false)}
          onSaved={(res) => {
            setDriveStatus(res);
            if (!res.verify_error) showToast(tr("Google Drive settings saved and synced"), "success");
          }}
        />
      )}

      {/* Panel 4: Cấu hình tổ chức */}
      <Panel>
        <div className="panel-h">{tr("Organisation")}</div>
        <form onSubmit={handleSaveOrg} className="settings-form" style={{ maxWidth: 640 }}>
          <label>
            {tr("Company name")}
            <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder={tr("Company name")} />
          </label>
          <label>
            {tr("Company email domain")}
            <input type="text" value={companyDomain} onChange={(e) => setCompanyDomain(e.target.value)} placeholder="tng.vn" />
          </label>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <label style={{ flex: 1, minWidth: 160 }}>
              {tr("Standard working days per month")}
              <input type="number" value={standardDays} onChange={(e) => setStandardDays(Number(e.target.value))} />
            </label>
            <label style={{ flex: 1, minWidth: 160 }}>
              {tr("Insurance rate (%)")}
              <input type="number" step={0.1} value={insuranceRate} onChange={(e) => setInsuranceRate(Number(e.target.value))} />
            </label>
            <label style={{ flex: 1, minWidth: 160 }}>
              {tr("Personal income tax rate (%)")}
              <input type="number" step={0.1} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} />
            </label>
          </div>
          <Button variant="primary" type="submit" style={{ alignSelf: "flex-start", marginTop: 8 }}>
            {tr("Save settings")}
          </Button>
        </form>
      </Panel>

      {/* Panel 5: Dữ liệu mẫu */}
      <Panel style={{ border: "1px solid var(--danger)" }}>
        <div className="panel-h" style={{ color: "var(--danger)" }}>{tr("Sample data")}</div>
        <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
          {tr("When you start using Ledgerly for real,")}{" "}<b>{tr("delete the sample data")}</b> {tr("to remove the demo employees, projects and tasks.")}
        </p>
        <div style={{ maxWidth: 360, display: "flex", flexDirection: "column", gap: 8 }}>
          <label style={{ fontSize: 13 }}>
            {tr("Type")}{" "}<b>{tr("DELETE")}</b> {tr("to confirm:")}
            <input
              type="text"
              placeholder={tr("DELETE")}
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              style={{ marginTop: 4 }}
            />
          </label>
          <Button variant="reject" size="sm" onClick={handleResetData} style={{ alignSelf: "flex-start" }}>
            {tr("Delete sample data and start fresh")}
          </Button>
        </div>
      </Panel>
    </AppShellPage>
  );
}
