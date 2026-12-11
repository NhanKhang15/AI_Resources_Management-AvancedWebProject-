import { tr } from "@/i18n";
import type { RefObject } from "react";
import { Dropdown } from "../../components/ui/Dropdown";
import { useAuth } from "../../auth/AuthContext";
import { clearTokens } from "../../auth/tokenStorage";

export interface RoleMenuProps {
  isOpen: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  roleLabel?: string;
  userEmail?: string;
  onLogout?: () => void;
}

export function RoleMenu({ isOpen, onClose, anchorRef, userEmail, onLogout }: RoleMenuProps) {
  const { employee } = useAuth();
  const displayEmail = userEmail || employee?.email || "";

  const handleLogoutClick = () => {
    onClose();
    if (onLogout) {
      onLogout();
    } else {
      clearTokens();
      window.location.href = "/login";
    }
  };

  return (
    <Dropdown isOpen={isOpen} onClose={onClose} anchorRef={anchorRef} className="role-menu">
      {displayEmail && (
        <div style={{ padding: "6px 10px 8px", fontSize: 13, color: "var(--muted, #676A62)", wordBreak: "break-all" }}>
          {displayEmail}
        </div>
      )}

      <div
        className="role-opt"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "8px 10px",
          cursor: "pointer",
          fontSize: 13.5,
          borderRadius: 8,
          color: "var(--text, #141513)",
        }}
        onClick={() => {
          onClose();
        }}
      >
        <span style={{ fontSize: 16 }}>⚙️</span>
        <span>{tr("Account settings")}</span>
      </div>

      <div style={{ height: 1, background: "var(--line, #E1E1D9)", margin: "6px 0" }} />

      <div
        className="role-opt"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "8px 10px",
          cursor: "pointer",
          fontSize: 13.5,
          color: "#ef4444",
          fontWeight: 600,
          borderRadius: 8,
        }}
        onClick={handleLogoutClick}
      >
        <span style={{ fontSize: 16, color: "#ef4444" }}>↩️</span>
        <span>{tr("Sign out")}</span>
      </div>
    </Dropdown>
  );
}

