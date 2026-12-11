import { tr } from "@/i18n";
import { useState, type FormEvent } from "react";
import { Panel } from "../../components/ui/Panel";
import { useToast } from "../../components/ui/Toast";

export function IdentityDocsForm() {
  const { showToast } = useToast();
  const [mst, setMst] = useState("");
  const [bhxh, setBhxh] = useState("");
  const [cccd, setCccd] = useState("");
  const [vneid, setVneid] = useState("");
  const [note, setNote] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    showToast(tr("Insurance, tax and ID details saved"), "success");
  }

  return (
    <Panel>
      <div className="panel-h">{tr("Social insurance, tax & ID")}</div>
      <p className="setting-note" style={{ margin: "0 6px 10px" }}>
        {tr("Enter your numbers and upload proof so the company can register your")}{" "}<b>{tr("social insurance")}</b> {tr("and")}{" "}<b>{tr("personal income tax")}</b>{tr(". Government portals:")}
        <a href="https://vneid.gov.vn/" target="_blank" rel="noreferrer">VNeID</a> ·{" "}
        <a href="https://dichvucong.baohiemxahoi.gov.vn/" target="_blank" rel="noreferrer">{tr("Social insurance portal (VssID)")}</a> ·{" "}
        <a href="https://canhan.gdt.gov.vn/" target="_blank" rel="noreferrer">{tr("e-Tax")}</a>.
      </p>
      <form onSubmit={handleSubmit} className="settings-form" style={{ maxWidth: 640 }}>
        <div className="fld-2col">
          <label>{tr("Tax ID")}{" "}<input type="text" value={mst} onChange={(e) => setMst(e.target.value)} placeholder={tr("10 digits")} /></label>
          <label>{tr("Social insurance number")}{" "}<input type="text" value={bhxh} onChange={(e) => setBhxh(e.target.value)} placeholder={tr("If you have one")} /></label>
          <label>{tr("National ID number")}{" "}<input type="text" value={cccd} onChange={(e) => setCccd(e.target.value)} placeholder={tr("12 digits")} /></label>
          <label>{tr("VNeID account (level 2)")}{" "}<input type="text" value={vneid} onChange={(e) => setVneid(e.target.value)} placeholder={tr("ID number or VNeID phone")} /></label>
        </div>
        <label>{tr("Social insurance proof (image or PDF)")}{" "}<input type="file" accept=".pdf,image/*" /></label>
        <label>{tr("Tax or ID proof (image or PDF)")}{" "}<input type="file" accept=".pdf,image/*" /></label>
        <label>{tr("Note (optional)")}{" "}<input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("e.g. already have a social insurance book from my last job…")} /></label>
        <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>{tr("Save details")}</button>
      </form>
    </Panel>
  );
}
