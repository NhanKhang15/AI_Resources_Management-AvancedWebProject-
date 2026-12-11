import { tr } from "@/i18n";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/**
 * AuthLayout
 * Frame for the sign-in / sign-up pages (no sidebar): a ruled ground with one
 * label-stock card and a way back to the public site.
 */
export interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="login-body">
      <Link to="/" className="login-back">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19 12H5M11 18l-6-6 6-6" />
        </svg>
        {tr("Back to Ledgerly")}
      </Link>
      <div className="login-card">{children}</div>
    </div>
  );
}
