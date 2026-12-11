import { tr } from "@/i18n";
/**
 * HeroLabels
 * Three printed stock labels (a task, a payslip, a leave request) that feed
 * out of the printer one after another, then settle on the sheet.
 * All values are sample data and the stack says so.
 */

function Bars({ code }: { code: string }) {
  // Deterministic bar pattern from the label code (decorative, aria-hidden).
  const bars: number[] = [];
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    bars.push((c % 3) + 1, ((c >> 2) % 2) + 1, ((c >> 1) % 3) + 1, (c % 2) + 1);
  }
  let x = 0;
  return (
    <svg className="hl-bars" viewBox={`0 0 ${bars.reduce((a, b) => a + b + 1, 0)} 24`} preserveAspectRatio="none" aria-hidden="true">
      {bars.map((w, i) => {
        const rect = i % 2 === 0 ? <rect key={i} x={x} y={0} width={w} height={24} fill="currentColor" /> : null;
        x += w + 1;
        return rect;
      })}
    </svg>
  );
}

export function HeroLabels() {
  return (
    <div className="hl" aria-label={tr("Sample Ledgerly records")}>
      <article className="hl-label hl-1">
        <header className="hl-head">
          <span className="hl-code">TSK-0142</span>
          <span className="hl-chip hl-chip-warn">{tr("Due Fri")}</span>
        </header>
        <h3 className="hl-title">{tr("Prepare Q3 proposal for Minh Phat Logistics")}</h3>
        <dl className="hl-fields">
          <div><dt>{tr("Owner")}</dt><dd>Lan Nguyen</dd></div>
          <div><dt>{tr("Project")}</dt><dd>{tr("Client retainers")}</dd></div>
          <div><dt>{tr("Progress")}</dt><dd><span className="hl-meter"><i style={{ width: "64%" }} /></span>64%</dd></div>
        </dl>
        <Bars code="TSK-0142" />
      </article>

      <article className="hl-label hl-2">
        <header className="hl-head">
          <span className="hl-code">PAY-2611-018</span>
          <span className="hl-chip hl-chip-ok">{tr("Paid")}</span>
        </header>
        <h3 className="hl-title">{tr("Payslip · November 2026")}</h3>
        <dl className="hl-fields hl-fields-money">
          <div><dt>{tr("Base")}</dt><dd>18,500,000</dd></div>
          <div><dt>{tr("Overtime")}</dt><dd>1,240,000</dd></div>
          <div><dt>{tr("Deductions")}</dt><dd>−2,075,000</dd></div>
          <div className="hl-total"><dt>{tr("Net (VND)")}</dt><dd>17,665,000</dd></div>
        </dl>
        <Bars code="PAY-2611-018" />
      </article>

      <article className="hl-label hl-3">
        <header className="hl-head">
          <span className="hl-code">LVE-0031</span>
          <span className="hl-chip hl-chip-tape">{tr("Approved")}</span>
        </header>
        <h3 className="hl-title">{tr("Annual leave · 2 days")}</h3>
        <dl className="hl-fields">
          <div><dt>{tr("Dates")}</dt><dd>{tr("Dec 18 – Dec 19")}</dd></div>
          <div><dt>{tr("Approver")}</dt><dd>{tr("Huy Le")}</dd></div>
        </dl>
        <Bars code="LVE-0031" />
      </article>

      <p className="hl-note">{tr("Sample records")}</p>
    </div>
  );
}
