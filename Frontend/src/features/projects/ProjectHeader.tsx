import { tr } from "@/i18n";
import { Button } from "../../components/ui/Button";

export interface ProjectHeaderProps {
  onCreateProject?: () => void;
}

export function ProjectHeader({ onCreateProject }: ProjectHeaderProps) {
  return (
    <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div>
        <h1>{tr("Projects")}</h1>
        <p className="page-sub">{tr("Track progress, people and every project in the organisation")}</p>
      </div>
      <Button variant="primary" onClick={onCreateProject}>
        {tr("+ New project")}
      </Button>
    </div>
  );
}
