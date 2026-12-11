import { tr } from "@/i18n";
import { useEffect, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getGoogleDriveConfig, getCompanyIntegrationSettings, updateCompanyIntegrationSettings, type GoogleDriveConfigStatus, type CompanyIntegrationSettings } from "../api/integrations";
import { GoogleDriveSetupModal } from "../features/settings/GoogleDriveSetupModal";

function StatusTag({ connected }: { connected: boolean }) {
  return connected ? (
    <span className="alert-tag" style={{ background: "var(--tint-green)", color: "var(--on-tint-green)" }}>{tr("● Connected")}</span>
  ) : (
    <span className="alert-tag" style={{ background: "var(--line)", color: "var(--muted)" }}>{tr("○ Not connected")}</span>
  );
}

export function ConnectionsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [driveStatus, setDriveStatus] = useState<GoogleDriveConfigStatus | null>(null);
  const [driveModalOpen, setDriveModalOpen] = useState(false);

  const [settings, setSettings] = useState<CompanyIntegrationSettings | null>(null);
  const [gcalId, setGcalId] = useState("");
  const [zaloOaId, setZaloOaId] = useState("");
  const [zaloToken, setZaloToken] = useState("");
  const [gsheetId, setGsheetId] = useState("");
  const [gsheetGid, setGsheetGid] = useState("0");
  const [mailFrom, setMailFrom] = useState("");
  const [mailName, setMailName] = useState("Ledgerly");
  const [mailPortalUrl, setMailPortalUrl] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    if (!companyId) return;
    getGoogleDriveConfig(companyId).then(setDriveStatus).catch(() => {});
    getCompanyIntegrationSettings(companyId).then((s) => {
      setSettings(s);
      setGcalId(s.google_calendar_id);
      setZaloOaId(s.zalo_oa_id);
      setGsheetId(s.gsheet_id);
      setGsheetGid(s.gsheet_gid);
      setMailFrom(s.mail_from);
      setMailName(s.mail_display_name || "Ledgerly");
      setMailPortalUrl(s.mail_portal_base_url);
    }).catch(() => {});
  }, [companyId]);

  async function handleSave(name: string, patch: Parameters<typeof updateCompanyIntegrationSettings>[1]) {
    if (!companyId) return;
    setSaving(name);
    try {
      const updated = await updateCompanyIntegrationSettings(companyId, patch);
      setSettings(updated);
      setZaloToken("");
      showToast(tr("{{p0}} settings saved", { p0: name }), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't save the settings"), "danger");
    } finally {
      setSaving(null);
    }
  }

  function submit(e: FormEvent, name: string, patch: Parameters<typeof updateCompanyIntegrationSettings>[1]) {
    e.preventDefault();
    handleSave(name, patch);
  }

  return (
    <AppShellPage initialNavId="connections">
      <div className="page-head">
        <h1>{tr("Integrations")}</h1>
        <p className="page-sub">
          {tr("Connect your company's Google Drive, Calendar and Zalo.")}{" "}<b>{tr("Only admins and the board")}</b> {tr("can see this page.")}
        </p>
      </div>

      <div style={{ padding: "12px 16px", background: "var(--brand-soft)", color: "var(--brand)", borderRadius: 12, fontSize: 13, marginBottom: 18 }}>
        {tr("Integrations need your")}{" "}<b>{tr("company's API or OAuth keys")}</b>{tr(". Google: create a project in the")}{" "}<b>Google Cloud Console</b> {tr("(OAuth client ID and secret). Zalo: create an")}{" "}<b>Official Account</b> {tr("and an app to get the OA token.")}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        <Panel style={{ gridColumn: "1 / -1" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 24, padding: 8, background: "rgba(31,164,100,0.12)", borderRadius: 10 }}>📁</span>
              <div>
                <b>{tr("Company Google Drive")}</b>
                <small className="muted" style={{ display: "block" }}>
                  {driveStatus?.is_connected ? tr("Connected: {{p0}}", { p0: driveStatus.connected_email }) : tr("Find files and get links from the company Drive")}
                </small>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <StatusTag connected={!!driveStatus?.is_connected} />
              <Button variant="primary" size="sm" onClick={() => setDriveModalOpen(true)}>
                {driveStatus?.is_connected ? tr("Change account or folder") : tr("Connect")}
              </Button>
            </div>
          </div>
          <p className="setting-note" style={{ marginTop: 10 }}>{tr("Only")}{" "}<b>{tr("admins and managers")}</b> {tr("can set up the company Google Drive.")}</p>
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

        <Panel>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 20, padding: 6, background: "var(--bg)", borderRadius: 8 }}>📆</span>
              <div>
                <b>Google Calendar</b>
                <small className="muted" style={{ display: "block" }}>{tr("Sync meetings")}</small>
              </div>
            </div>
            <StatusTag connected={!!settings?.is_calendar_connected} />
          </div>
          <form onSubmit={(e) => submit(e, "Google Calendar", { google_calendar_id: gcalId })} className="settings-form">
            <label>
              Calendar ID
              <input type="text" placeholder="company@group.calendar.google.com" value={gcalId} onChange={(e) => setGcalId(e.target.value)} />
            </label>
            <Button variant="primary" size="sm" type="submit" disabled={saving === "Google Calendar"}>
              {saving === "Google Calendar" ? tr("Saving…") : tr("Save")}
            </Button>
          </form>
        </Panel>

        <Panel>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 20, padding: 6, background: "var(--bg)", borderRadius: 8 }}>💬</span>
              <div>
                <b>Zalo OA</b>
                <small className="muted" style={{ display: "block" }}>{tr("Send Official Account messages")}</small>
              </div>
            </div>
            <StatusTag connected={!!settings?.is_zalo_connected} />
          </div>
          <form onSubmit={(e) => submit(e, "Zalo OA", { zalo_oa_id: zaloOaId, zalo_oa_token: zaloToken || undefined })} className="settings-form">
            <label>
              OA ID
              <input type="text" placeholder="OA ID" value={zaloOaId} onChange={(e) => setZaloOaId(e.target.value)} />
            </label>
            <label>
              OA Access Token {settings?.has_zalo_token && <span className="muted">{tr("(saved; leave empty to keep it)")}</span>}
              <input type="text" placeholder="Zalo OA token" value={zaloToken} onChange={(e) => setZaloToken(e.target.value)} />
            </label>
            <Button variant="primary" size="sm" type="submit" disabled={saving === "Zalo OA"}>
              {saving === "Zalo OA" ? tr("Saving…") : tr("Save")}
            </Button>
          </form>
        </Panel>

        <Panel>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 20, padding: 6, background: "rgba(15,157,88,0.12)", borderRadius: 8 }}>📊</span>
              <div>
                <b>{tr("Google Sheet · Clients")}</b>
                <small className="muted" style={{ display: "block" }}>{tr("Sync the client list")}</small>
              </div>
            </div>
            <StatusTag connected={!!settings?.is_gsheet_connected} />
          </div>
          <form onSubmit={(e) => submit(e, "Google Sheet", { gsheet_id: gsheetId, gsheet_gid: gsheetGid })} className="settings-form">
            <label>
              {tr("Sheet ID or link")}
              <input type="text" placeholder={tr("Paste a Google Sheet link or ID")} value={gsheetId} onChange={(e) => setGsheetId(e.target.value)} />
            </label>
            <label>
              {tr("Sheet tab GID (optional)")}
              <input type="text" placeholder={tr("0 (default)")} value={gsheetGid} onChange={(e) => setGsheetGid(e.target.value)} />
            </label>
            <Button variant="primary" size="sm" type="submit" disabled={saving === "Google Sheet"}>
              {saving === "Google Sheet" ? tr("Saving…") : tr("Save")}
            </Button>
            {/* todo: chưa có tác vụ đồng bộ 2 chiều thật với Google Sheet — mới lưu được cấu hình ID/GID. */}
          </form>
        </Panel>

        <Panel>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 20, padding: 6, background: "rgba(234,67,53,0.12)", borderRadius: 8 }}>✉️</span>
              <div>
                <b>{tr("Email & client portal")}</b>
                <small className="muted" style={{ display: "block" }}>{tr("Send verification invites")}</small>
              </div>
            </div>
            <StatusTag connected={!!settings?.is_mail_connected} />
          </div>
          <form onSubmit={(e) => submit(e, "Email", { mail_from: mailFrom, mail_display_name: mailName, mail_portal_base_url: mailPortalUrl })} className="settings-form">
            <label>
              {tr("Sender email (From)")}
              <input type="email" placeholder="no-reply@company.vn" value={mailFrom} onChange={(e) => setMailFrom(e.target.value)} />
            </label>
            <label>
              {tr("Sender name")}
              <input type="text" placeholder="Ledgerly" value={mailName} onChange={(e) => setMailName(e.target.value)} />
            </label>
            <label>
              {tr("Portal base URL (optional)")}
              <input type="text" placeholder={tr("detected automatically if empty")} value={mailPortalUrl} onChange={(e) => setMailPortalUrl(e.target.value)} />
            </label>
            <Button variant="primary" size="sm" type="submit" disabled={saving === "Email"}>
              {saving === "Email" ? tr("Saving…") : tr("Save")}
            </Button>
            {/* todo: chưa gửi email thật (chưa cấu hình SMTP) — mới lưu được cấu hình người gửi. */}
          </form>
        </Panel>
      </div>
    </AppShellPage>
  );
}
