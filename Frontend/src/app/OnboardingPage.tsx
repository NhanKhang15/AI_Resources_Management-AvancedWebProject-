import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getEmployees, type EmployeeListItem } from "../api/employees";
import { OnboardingChecklist, type OnboardingSteps } from "../features/onboarding/OnboardingChecklist";
import { CompanyCulturePanel } from "../features/onboarding/CompanyCulturePanel";
import { TeamIntroPanel } from "../features/onboarding/TeamIntroPanel";
import { IdentityDocsForm } from "../features/onboarding/IdentityDocsForm";
import { OnboardingTrackingTable } from "../features/onboarding/OnboardingTrackingTable";

export function OnboardingPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const { showToast } = useToast();

  const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [steps, setSteps] = useState<OnboardingSteps>({ hdld: false, nda: false, culture: false, team: false });

  useEffect(() => {
    if (!companyId) return;
    getEmployees(companyId)
      .then(setEmployees)
      .catch(() => showToast(tr("Couldn't load people"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  const manager = employees.find((e) => /giám đốc|trưởng|chủ tịch/i.test(e.position_title ?? "")) ?? employees[0] ?? null;
  const colleagues = employees.filter((e) => e.id !== manager?.id && e.id !== employee?.id).slice(0, 4);

  function handleSign(step: "hdld" | "nda") {
    setSteps((prev) => ({ ...prev, [step]: true }));
    showToast(step === "hdld" ? tr("Employment contract signed") : tr("NDA signed"), "success");
  }

  return (
    <AppShellPage initialNavId="dashboard">
      <div className="page-head">
        <h1>{tr("Onboarding")}</h1>
        <p className="page-sub">
          {tr("Finish these steps to get started: sign your contract and NDA, read about the company culture, meet your team, and add your insurance, tax and ID details.")}
        </p>
      </div>

      {!companyId ? (
        <Panel>{tr("You're not part of a company yet.")}</Panel>
      ) : (
        <>
          <OnboardingChecklist steps={steps} onSign={handleSign} />
          <CompanyCulturePanel read={steps.culture} onRead={() => setSteps((p) => ({ ...p, culture: true }))} />
          <TeamIntroPanel
            manager={manager}
            colleagues={colleagues}
            greeted={steps.team}
            onGreet={() => {
              setSteps((p) => ({ ...p, team: true }));
              showToast(tr("Said hello to the team"), "success");
            }}
          />
          <IdentityDocsForm />
          {loading ? (
            <div style={{ padding: 24, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
              {tr("Loading…")}
            </div>
          ) : (
            <OnboardingTrackingTable employees={employees} />
          )}
        </>
      )}
    </AppShellPage>
  );
}
