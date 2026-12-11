/**
 * LedgerlyLogo
 * Brand mark: three stacked record cards (a grid, an ID card and a barcode
 * label) in ink and lime, plus the "Ledgerly" wordmark in expanded Archivo.
 * The mark is a transparent PNG cropped from the source logo (public/logo-mark.png).
 */
export interface LedgerlyLogoProps {
  iconHeight?: number;
  fontSize?: number;
  iconOnly?: boolean;
}

/** width / height of public/logo-mark.png (240 × 160) */
const MARK_RATIO = 1.5;

export function LedgerlyLogo({ iconHeight = 26, fontSize = 21, iconOnly = false }: LedgerlyLogoProps) {
  // The mark is wider than tall; scale it up slightly so its visual weight matches the old square icon.
  const h = Math.round(iconHeight * (iconOnly ? 1.1 : 1.4)); // icon-only must fit the 76px collapsed sidebar
  return (
    <span className="lg-logo">
      {/* Two renditions; CSS shows the one matching the theme (dark swaps the ink cards to paper). */}
      <img
        className="lg-mark lg-mark--light"
        src="/logo-mark.png"
        width={Math.round(h * MARK_RATIO)}
        height={h}
        alt={iconOnly ? "Ledgerly" : ""}
        aria-hidden={iconOnly ? undefined : true}
        draggable={false}
      />
      <img
        className="lg-mark lg-mark--dark"
        src="/logo-mark-dark.png"
        width={Math.round(h * MARK_RATIO)}
        height={h}
        alt=""
        aria-hidden="true"
        draggable={false}
      />
      {!iconOnly && (
        <span className="lg-word" style={{ fontSize }}>
          Ledgerly
        </span>
      )}
    </span>
  );
}
