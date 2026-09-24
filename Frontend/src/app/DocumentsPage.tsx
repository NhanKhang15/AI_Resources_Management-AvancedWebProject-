import { useEffect, useRef, useState, type FormEvent } from "react";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getEmployees, type EmployeeListItem } from "../api/employees";
import { uploadFile } from "../api/events";
import { getEmployeeDocuments, createEmployeeDocument, type EmployeeDocumentItem, type DocType } from "../api/documents";

const MANAGER_ROLES = ["Giám đốc", "Quản lý"];

export function DocumentsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const isManager = MANAGER_ROLES.includes(employee?.companies?.[0]?.role_in_company ?? "");
  const { showToast } = useToast();

  const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
  const [selectedEmp, setSelectedEmp] = useState("");
  const [docs, setDocs] = useState<EmployeeDocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [targetEmp, setTargetEmp] = useState("");
  const [docType, setDocType] = useState<DocType>("contract");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!companyId || !employee) return;
    const self = employee.id;
    setSelectedEmp(self);
    setTargetEmp(self);
    if (isManager) {
      getEmployees(companyId, { compact: true }).then(setEmployees).catch(() => {});
    } else {
      setEmployees([{ id: employee.id, full_name: employee.full_name } as EmployeeListItem]);
    }
  }, [companyId, employee, isManager]);

  useEffect(() => {
    if (!companyId || !selectedEmp) return;
    setLoading(true);
    getEmployeeDocuments(companyId, selectedEmp)
      .then(setDocs)
      .catch(() => showToast("Không tải được văn bản", "danger"))
      .finally(() => setLoading(false));
  }, [companyId, selectedEmp, showToast]);

  async function handleAddDocument(e: FormEvent) {
    e.preventDefault();
    if (!companyId || !targetEmp) return;
    if (!title.trim()) {
      showToast("Vui lòng nhập tiêu đề văn bản.", "default");
      return;
    }
    setUploading(true);
    try {
      let fileUrl: string | null = null;
      let fileName: string | null = null;
      const file = fileRef.current?.files?.[0];
      if (file) {
        const res = await uploadFile(file);
        fileUrl = res.url;
        fileName = res.name;
      }
      const doc = await createEmployeeDocument({
        company_id: companyId, employee_id: targetEmp, doc_type: docType,
        title: title.trim(), file_url: fileUrl, file_name: fileName, note,
      });
      if (targetEmp === selectedEmp) setDocs((prev) => [doc, ...prev]);
      setTitle("");
      setNote("");
      if (fileRef.current) fileRef.current.value = "";
      showToast("Đã lưu và đính kèm văn bản thành công", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Lưu văn bản thất bại", "danger");
    } finally {
      setUploading(false);
    }
  }

  return (
    <AppShellPage initialNavId="documents">
      <div className="page-head">
        <h1>📂 Văn bản của tôi</h1>
        <p className="page-sub">
          Tất cả văn bản liên quan đến bạn — hợp đồng, quyết định bổ nhiệm, khen thưởng, kỷ luật…
        </p>
      </div>

      {isManager && (
        <Panel>
          <div className="panel-h">🔎 Xem hồ sơ nhân viên</div>
          <form className="settings-form" style={{ maxWidth: 420 }} onSubmit={(e) => e.preventDefault()}>
            <label>
              Nhân viên
              <select value={selectedEmp} onChange={(e) => setSelectedEmp(e.target.value)}>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                ))}
              </select>
            </label>
          </form>
        </Panel>
      )}

      <Panel>
        <div className="panel-h">📄 Văn bản ({docs.length})</div>
        {loading ? (
          <p className="muted">Đang tải...</p>
        ) : docs.length === 0 ? (
          <p className="muted" style={{ fontSize: 13, padding: "4px 0" }}>Chưa có văn bản nào.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {docs.map((d) => (
              <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 13 }}>
                <div>
                  <b>{d.title}</b> <span className="muted">({d.doc_type_label}{d.note ? ` · ${d.note}` : ""})</span>
                </div>
                {d.file_url ? (
                  <Button size="sm" variant="ghost" onClick={() => window.open(d.file_url!, "_blank")}>
                    📄 Xem tệp
                  </Button>
                ) : (
                  <span className="muted" style={{ fontSize: 12 }}>Không có tệp</span>
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel>
        <div className="panel-h">➕ Thêm văn bản{isManager ? " cho nhân viên" : ""}</div>
        <form onSubmit={handleAddDocument} className="settings-form" style={{ maxWidth: 640 }}>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {isManager && (
              <label style={{ flex: 1, minWidth: 200 }}>
                Nhân viên
                <select value={targetEmp} onChange={(e) => setTargetEmp(e.target.value)}>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                  ))}
                </select>
              </label>
            )}
            <label style={{ flex: 1, minWidth: 200 }}>
              Loại văn bản
              <select value={docType} onChange={(e) => setDocType(e.target.value as DocType)}>
                <option value="contract">Hợp đồng lao động</option>
                <option value="appointment">Quyết định bổ nhiệm</option>
                <option value="reward">Khen thưởng</option>
                <option value="discipline">Kỷ luật</option>
                <option value="other">Khác</option>
              </select>
            </label>
          </div>

          <label>
            Tiêu đề
            <input
              type="text"
              placeholder="VD: HĐLĐ số 123/2026 — Nguyễn Văn A"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <label>
            Tệp (PDF khuyến nghị · doc/docx/ảnh)
            <input type="file" ref={fileRef} accept=".pdf,.doc,.docx,image/*" />
          </label>

          <label>
            Ghi chú (tuỳ chọn)
            <input type="text" placeholder="Ghi chú ngắn" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>

          <Button variant="primary" type="submit" disabled={uploading} style={{ alignSelf: "flex-start", marginTop: 8 }}>
            {uploading ? "Đang lưu..." : "Lưu văn bản"}
          </Button>
        </form>
      </Panel>
    </AppShellPage>
  );
}
