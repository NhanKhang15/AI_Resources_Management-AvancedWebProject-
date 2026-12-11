import { tr } from "@/i18n";
import { KpiCard } from "../../components/ui/KpiCard";

export interface ProjectKpiGridProps {
  runningCount: number;
  completedCount: number;
  delayedCount: number;
}

export function ProjectKpiGrid({ runningCount, completedCount, delayedCount }: ProjectKpiGridProps) {
  return (
    <div className="kpi-grid" style={{ marginBottom: 20 }}>
      <KpiCard
        metric={{
          id: "kpi-running",
          title: tr("Active projects"),
          value: String(runningCount),
          unit: "projects",
          icon: "projects",
        }}
      />
      <KpiCard
        metric={{
          id: "kpi-completed",
          title: tr("Completed"),
          value: String(completedCount),
          unit: "projects",
          icon: "okr",
        }}
      />
      <KpiCard
        metric={{
          id: "kpi-delayed",
          title: tr("Behind schedule"),
          value: String(delayedCount),
          unit: "projects",
          icon: "time",
        }}
      />
    </div>
  );
}
