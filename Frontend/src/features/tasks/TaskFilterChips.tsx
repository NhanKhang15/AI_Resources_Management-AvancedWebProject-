import { tr } from "@/i18n";
export type TaskFlagFilter = "all" | "flag" | "problem" | "overdue" | "auto";

export interface TaskFilterChipsProps {
  active: TaskFlagFilter;
  onSelect: (chip: TaskFlagFilter) => void;
}

const CHIPS: { id: TaskFlagFilter; label: string; auto?: boolean }[] = [
  { id: "all", label: tr("All") },
  { id: "flag", label: tr("Flagged") },
  { id: "problem", label: tr("Has an issue") },
  { id: "overdue", label: tr("Overdue") },
  { id: "auto", label: tr("AI can automate"), auto: true },
];

export function TaskFilterChips({ active, onSelect }: TaskFilterChipsProps) {
  return (
    <div className="task-filter-chips">
      {CHIPS.map((c) => (
        <button
          key={c.id}
          type="button"
          className={`tfchip${active === c.id ? " on" : ""}${c.auto ? " tf-auto" : ""}`}
          onClick={() => onSelect(c.id)}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
