import { tr } from "@/i18n";
import { Panel } from "../../components/ui/Panel";

export interface OnboardingSteps {
  hdld: boolean;
  nda: boolean;
  culture: boolean;
  team: boolean;
}

export interface OnboardingChecklistProps {
  steps: OnboardingSteps;
  onSign: (step: "hdld" | "nda") => void;
}

const DOC_ROWS: { key: "hdld" | "nda"; label: string; pdfUrl: string }[] = [
  { key: "hdld", label: tr("Sign the employment contract"), pdfUrl: "#" },
  { key: "nda", label: tr("Sign the NDA"), pdfUrl: "#" },
];

export function OnboardingChecklist({ steps, onSign }: OnboardingChecklistProps) {
  const done = Object.values(steps).filter(Boolean).length;

  return (
    <Panel>
      <div className="panel-h">
        {tr("Onboarding progress:")}{" "}<b>{done}/4</b>
      </div>
      {DOC_ROWS.map((row) => (
        <div className="setting-row" key={row.key}>
          <span>{steps[row.key] ? "✅" : "⬜"} {row.label}</span>
          <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <a className="btn btn-ghost btn-sm" href={row.pdfUrl} target="_blank" rel="noreferrer">
              {tr("View document (PDF)")}
            </a>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={steps[row.key]}
              onClick={() => onSign(row.key)}
            >
              {steps[row.key] ? tr("Signed") : tr("Read & sign")}
            </button>
          </span>
        </div>
      ))}
      <div className="setting-row">
        <span>{steps.culture ? "✅" : "⬜"} {tr("Read the company culture")}</span>
        <span className="muted">{tr("Read it below, then click \"I've read it\".")}</span>
      </div>
      <div className="setting-row">
        <span>{steps.team ? "✅" : "⬜"} {tr("Meet your manager & teammates")}</span>
        <span className="muted">{tr("See your team below, then click \"Said hello\".")}</span>
      </div>
    </Panel>
  );
}
