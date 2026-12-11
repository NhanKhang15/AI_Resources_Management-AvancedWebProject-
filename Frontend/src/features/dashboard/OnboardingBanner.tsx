import { tr } from "@/i18n";
/**
 * OnboardingBanner
 * Banner chào mừng nhân viên mới, có thể ẩn đi. HTML gốc dùng inline style
 * cho banner này (không phải class CSS riêng) nên giữ nguyên cách đó.
 * Thẻ HTML gốc: <div class=panel style="background:linear-gradient(...)">
 */
export interface OnboardingBannerProps {
  onStart: () => void;
}

export function OnboardingBanner({ onStart }: OnboardingBannerProps) {
  return (
    <div
      className="panel"
      style={{ background: "var(--brand-soft)", border: "1px solid var(--accent-600)", marginBottom: 16 }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>{tr("Welcome to the company!")}</div>
          <div className="muted" style={{ fontSize: 13 }}>
            {tr("Finish onboarding: sign your contract & NDA, read about the company culture, meet your team, and add your insurance and tax details.")}
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={onStart}>
          {tr("Start onboarding")}<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: "-2px", marginLeft: 6 }}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </div>
    </div>
  );
}
