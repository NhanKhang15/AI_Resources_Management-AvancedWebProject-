import { tr } from "@/i18n";
import { Panel } from "../../components/ui/Panel";
import { PersonChip } from "../../components/ui/PersonChip";
import type { EmployeeListItem } from "../../api/employees";

export interface TeamIntroPanelProps {
  manager: EmployeeListItem | null;
  colleagues: EmployeeListItem[];
  greeted: boolean;
  onGreet: () => void;
}

export function TeamIntroPanel({ manager, colleagues, greeted, onGreet }: TeamIntroPanelProps) {
  return (
    <Panel>
      <div className="panel-h">{tr("Your manager & teammates")}</div>
      <div style={{ padding: "4px 6px 10px" }}>
        {manager && (
          <div className="setting-row">
            <span>
              <b>{tr("Manager:")}</b> <PersonChip name={manager.full_name} avatarUrl={manager.avatar_url} />
            </span>
            <span className="muted">
              {manager.email} {manager.phone ? `· ${manager.phone}` : ""}
            </span>
          </div>
        )}
        <div style={{ marginTop: 6 }}>
          <b>{tr("Teammates:")}</b> <small className="muted">{tr("(click to view a profile)")}</small>
          <br />
          {colleagues.map((c) => (
            <PersonChip key={c.id} name={c.full_name} title={`${c.full_name} — ${c.position_title ?? ""}`} avatarUrl={c.avatar_url} />
          ))}
        </div>
        <form style={{ marginTop: 8 }} onSubmit={(e) => e.preventDefault()}>
          <button type="button" className="btn btn-primary btn-sm" disabled={greeted} onClick={onGreet}>
            {greeted ? tr("Said hello") : tr("Say hello to the team")}
          </button>
        </form>
      </div>
    </Panel>
  );
}
