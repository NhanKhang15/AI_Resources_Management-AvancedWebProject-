import { useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import type { EmployeeListItem } from "../../api/employees";

export interface PayslipDraft {
  employee_id: string;
  period: string;
  base_salary: number;
  allowance: number;
  bonus: number;
  insurance_deduction: number;
  tax_deduction: number;
  other_deduction: number;
  work_days: number;
}

export interface CreatePayslipModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (draft: PayslipDraft) => void | Promise<void>;
  defaultPeriod: string;
  employees: EmployeeListItem[];
}

export function CreatePayslipModal({ isOpen, onClose, onCreate, defaultPeriod, employees }: CreatePayslipModalProps) {
  const [employeeId, setEmployeeId] = useState("");
  const [period, setPeriod] = useState(defaultPeriod);
  const [baseSalary, setBaseSalary] = useState("");
  const [allowance, setAllowance] = useState("0");
  const [bonus, setBonus] = useState("0");
  const [insurance, setInsurance] = useState("0");
  const [tax, setTax] = useState("0");
  const [otherDeduction, setOtherDeduction] = useState("0");
  const [workDays, setWorkDays] = useState("22");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    if (!employeeId) {
      setError("Vui lòng chọn nhân viên");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onCreate({
        employee_id: employeeId,
        period,
        base_salary: Number(baseSalary) || 0,
        allowance: Number(allowance) || 0,
        bonus: Number(bonus) || 0,
        insurance_deduction: Number(insurance) || 0,
        tax_deduction: Number(tax) || 0,
        other_deduction: Number(otherDeduction) || 0,
        work_days: Number(workDays) || 0,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo phiếu lương thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={isOpen} title="✨ Đề xuất phiếu lương" onClose={onClose}>
      <form className="settings-form" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <label>
          Nhân viên
          <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">— Chọn nhân viên —</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.full_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kỳ lương
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
        </label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ flex: 1, minWidth: 120 }}>
            Lương cơ bản
            <input type="number" min={0} value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} placeholder="VNĐ" />
          </label>
          <label style={{ flex: 1, minWidth: 120 }}>
            Phụ cấp
            <input type="number" min={0} value={allowance} onChange={(e) => setAllowance(e.target.value)} />
          </label>
          <label style={{ flex: 1, minWidth: 120 }}>
            Thưởng
            <input type="number" min={0} value={bonus} onChange={(e) => setBonus(e.target.value)} />
          </label>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ flex: 1, minWidth: 120 }}>
            Bảo hiểm
            <input type="number" min={0} value={insurance} onChange={(e) => setInsurance(e.target.value)} />
          </label>
          <label style={{ flex: 1, minWidth: 120 }}>
            Thuế TNCN
            <input type="number" min={0} value={tax} onChange={(e) => setTax(e.target.value)} />
          </label>
          <label style={{ flex: 1, minWidth: 120 }}>
            Khấu trừ khác
            <input type="number" min={0} value={otherDeduction} onChange={(e) => setOtherDeduction(e.target.value)} />
          </label>
          <label style={{ flex: 1, minWidth: 100 }}>
            Ngày công
            <input type="number" min={0} max={31} value={workDays} onChange={(e) => setWorkDays(e.target.value)} />
          </label>
        </div>

        {error && <div className="text-sm text-red-600 font-medium">{error}</div>}

        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? "Đang lưu..." : "✨ Tạo đề xuất"}
        </Button>
      </form>
    </Modal>
  );
}
