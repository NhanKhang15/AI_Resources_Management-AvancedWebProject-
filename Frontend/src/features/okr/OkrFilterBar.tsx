import { tr } from "@/i18n";
import type { DepartmentOption } from "../../api/companies";

export interface OkrFilterBarProps {
  period: string;
  onChangePeriod: (period: string) => void;
  departmentId: string;
  onChangeDepartmentId: (departmentId: string) => void;
  departments: DepartmentOption[];
}

export function OkrFilterBar({ period, onChangePeriod, departmentId, onChangeDepartmentId, departments }: OkrFilterBarProps) {
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
      <label style={{ fontSize: 13 }}>
        {tr("Period")}{" "}
        <input
          type="text"
          value={period}
          onChange={(e) => onChangePeriod(e.target.value)}
          style={{ width: 120, padding: "5px 8px", border: "1px solid var(--line)", borderRadius: 8 }}
        />
      </label>
      <select
        value={departmentId}
        onChange={(e) => onChangeDepartmentId(e.target.value)}
        style={{ padding: "5px 8px", border: "1px solid var(--line)", borderRadius: 8 }}
      >
        <option value="">{tr("All departments")}</option>
        {departments.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
    </div>
  );
}
