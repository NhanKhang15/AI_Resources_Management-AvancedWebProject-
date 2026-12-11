import { tr } from "@/i18n";
import { Icon } from "../../components/ui/Icon";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/Button";
import {
  getGoogleDriveConfig,
  startGoogleDriveOAuth,
  updateGoogleDriveConfig,
  type GoogleDriveConfigStatus,
  type GoogleDriveSyncResult,
} from "../../api/integrations";

export interface GoogleDriveSetupModalProps {
  isOpen: boolean;
  companyId: string;
  companyName?: string;
  onClose: () => void;
  onSaved?: (status: GoogleDriveConfigStatus) => void;
}

/** Chấp nhận cả link "https://drive.google.com/drive/folders/<id>..." lẫn ID trần. */
function extractFolderId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : trimmed;
}

function labelStyle(): React.CSSProperties {
  return { display: "block", fontSize: 13, fontWeight: 600, color: "var(--text, #141513)", marginBottom: 6 };
}

function inputStyle(): React.CSSProperties {
  return {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid var(--line, #D3D3CA)",
    background: "var(--panel, #FFFFFF)",
    color: "var(--text, #141513)",
    fontSize: 13.5,
    outline: "none",
    boxSizing: "border-box",
  };
}

export function GoogleDriveSetupModal({ isOpen, companyId, companyName, onClose, onSaved }: GoogleDriveSetupModalProps) {
  const [status, setStatus] = useState<GoogleDriveConfigStatus | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [folderInput, setFolderInput] = useState("");
  const [resetExistingLinks, setResetExistingLinks] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveResult, setSaveResult] = useState<GoogleDriveConfigStatus | null>(null);
  const popupRef = useRef<Window | null>(null);

  function loadStatus() {
    getGoogleDriveConfig(companyId)
      .then((res) => {
        setStatus(res);
        setFolderInput(res.root_folder_url || res.root_folder_id || "");
      })
      .catch(() => {});
  }

  useEffect(() => {
    if (!isOpen) return;
    setResetExistingLinks(false);
    setError(null);
    setSaveResult(null);
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, companyId]);

  useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (!e.data || e.data.type !== "google-drive-oauth-result") return;
      setConnecting(false);
      if (e.data.success) {
        loadStatus();
      } else {
        setError(e.data.message || tr("Google sign-in failed. Please try again."));
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen && !loading) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  async function handleConnectGoogle() {
    setError(null);
    setConnecting(true);
    try {
      const { auth_url } = await startGoogleDriveOAuth(companyId);
      popupRef.current = window.open(auth_url, "google-drive-oauth", "width=520,height=650");
      if (!popupRef.current) {
        setConnecting(false);
        setError(tr("Your browser blocked the sign-in window. Allow pop-ups and try again."));
      }
    } catch (err: any) {
      setConnecting(false);
      setError(err.message || tr("Couldn't open the Google sign-in window."));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    const folderId = extractFolderId(folderInput);
    if (!folderId) {
      setError(tr("Enter the link or ID of the Google Drive folder."));
      return;
    }
    if (!status?.is_connected) {
      setError(tr("Click \"Sign in with Google\" and finish signing in first."));
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await updateGoogleDriveConfig({
        company_id: companyId,
        root_folder_id: folderId,
        root_folder_url: folderInput.trim().startsWith("http") ? folderInput.trim() : undefined,
        reset_existing_links: resetExistingLinks,
      });
      setSaveResult(res);
      setStatus(res);
      onSaved?.(res);
    } catch (err: any) {
      setError(err.message || tr("Couldn't save the Google Drive settings. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  const resync: GoogleDriveSyncResult | null | undefined = saveResult?.resync;

  return (
    <div
      className="modal-back"
      style={{
        display: "grid",
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(20, 21, 19, 0.5)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        placeItems: "center",
        zIndex: 999,
        padding: 20,
        animation: "fadeIn 0.18s ease-out",
      }}
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        className="modal"
        style={{
          width: "100%",
          maxWidth: 520,
          maxHeight: "90vh",
          overflowY: "auto",
          background: "var(--panel, #FFFFFF)",
          borderRadius: 18,
          border: "1px solid var(--line, #E1E1D9)",
          boxShadow: "0 20px 45px -10px rgba(20, 21, 19, 0.18), 0 0 0 1px rgba(20, 21, 19, 0.04)",
          padding: 26,
          position: "relative",
          animation: "slideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "var(--brand-soft)",
                color: "var(--green-800)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                fontSize: 22,
                border: "1px solid rgba(94, 140, 14, 0.15)",
              }}
            >
              <Icon name="cloud" size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "var(--text, #141513)" }}>
                {status?.is_connected ? tr("Change Google Drive account") : tr("Connect Google Drive")}
              </h2>
              <p style={{ margin: "3px 0 0 0", fontSize: 12.5, color: "var(--muted, #676A62)", lineHeight: 1.4 }}>
                {companyName ? tr("For \"{{p0}}\" only", { p0: companyName }) : tr("Sign in with your Gmail account")}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label={tr("Close")}
            style={{
              width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center",
              borderRadius: 8, border: "none", background: "transparent", color: "var(--muted, #676A62)",
              cursor: loading ? "not-allowed" : "pointer", fontSize: 16,
            }}
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* Bước 1: đăng nhập Google */}
        <div style={{ marginBottom: 18 }}>
          <label style={labelStyle()}>{tr("Step 1 · Google account")}</label>
          {status?.is_connected ? (
            <div
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 14px",
                background: "rgba(16, 185, 129, 0.08)", border: "1px solid rgba(16, 185, 129, 0.25)",
                borderRadius: 12, fontSize: 13,
              }}
            >
              <span>{tr("Signed in as")}{" "}<b>{status.connected_email}</b></span>
              <Button type="button" variant="default" size="sm" onClick={handleConnectGoogle} disabled={connecting || loading}>
                {connecting ? tr("Opening…") : tr("Use another account")}
              </Button>
            </div>
          ) : (
            <Button type="button" variant="primary" onClick={handleConnectGoogle} disabled={connecting} style={{ width: "100%" }}>
              {connecting ? tr("Opening sign-in window…") : tr("Sign in with Google")}
            </Button>
          )}
          <p style={{ margin: "8px 0 0 0", fontSize: 12, color: "var(--muted, #676A62)" }}>
            {tr("A Google window opens so you can choose an account and click Allow. This company's data is stored in that account's Drive.")}
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Bước 2: thư mục lưu trữ */}
          <div>
            <label style={labelStyle()}>
              {tr("Step 2 · Drive folder")}{" "}<span style={{ color: "var(--danger, #EF4444)" }}>*</span>
            </label>
            <p style={{ margin: "0 0 8px 0", fontSize: 12, color: "var(--muted, #676A62)" }}>
              {tr("Open that account's Google Drive, create or choose a folder for all company data, and paste its link here.")}
            </p>
            <input
              type="text"
              value={folderInput}
              onChange={(e) => { setFolderInput(e.target.value); if (error) setError(null); }}
              disabled={loading || !status?.is_connected}
              placeholder="https://drive.google.com/drive/folders/..."
              style={inputStyle()}
            />
          </div>

          {status?.is_connected && (
            <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5, color: "var(--text, #141513)" }}>
              <input
                type="checkbox"
                checked={resetExistingLinks}
                onChange={(e) => setResetExistingLinks(e.target.checked)}
                disabled={loading}
                style={{ marginTop: 2 }}
              />
              <span>
                <b>{tr("Remove the old Drive links and recreate everything under this account.")}</b>{" "}
                {tr("Applies to this company only. Use it after switching to a different account; old folders and files stay in the previous Drive, Ledgerly just stops linking to them.")}
              </span>
            </label>
          )}

          {error && (
            <div style={{ padding: "10px 12px", borderRadius: 10, background: "var(--tint-red)", border: "1px solid #FCA5A5", color: "var(--on-tint-red)", fontSize: 13 }}>
              {error}
            </div>
          )}

          {saveResult?.verify_error && (
            <div style={{ padding: "10px 12px", borderRadius: 10, background: "var(--tint-amber)", border: "1px solid #FDE68A", color: "var(--on-tint-amber)", fontSize: 13 }}>
              {tr("Settings saved, but the connection couldn't be verified:")}{" "}{saveResult.verify_error}
            </div>
          )}

          {resync && (
            <div style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(16, 185, 129, 0.08)", border: "1px solid rgba(16, 185, 129, 0.25)", color: "var(--on-tint-green)", fontSize: 13 }}>
              {resync.message}
              {resync.errors.length > 0 && (
                <div style={{ marginTop: 4, color: "var(--on-tint-amber)" }}>
                  {resync.errors.length} {tr("items failed to sync (see the server log for details).")}
                </div>
              )}
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 10, marginTop: 8, paddingTop: 14, borderTop: "1px solid var(--line, #E1E1D9)" }}>
            <Button type="button" variant="default" onClick={onClose} disabled={loading}>
              {saveResult ? tr("Close") : tr("Cancel")}
            </Button>
            <Button type="submit" variant="primary" disabled={loading || !status?.is_connected} style={{ minWidth: 160 }}>
              {loading ? tr("Saving and syncing…") : tr("Save and sync now")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
