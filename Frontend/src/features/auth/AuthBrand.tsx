import { LedgerlyLogo } from "../../layout/Sidebar/LedgerlyLogo";

/**
 * AuthBrand
 * Brand mark shown on top of the sign-in / sign-up card.
 */
export function AuthBrand() {
  return (
    <div className="brand login-brand">
      <LedgerlyLogo iconHeight={28} fontSize={22} />
    </div>
  );
}
