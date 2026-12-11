import { tr } from "@/i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * ModulePlates
 * The modules as numbered plates. On desktop the plate is pinned with
 * position: sticky and re-prints as each module scrolls into the reading
 * line; on small screens each plate sits inline under its module.
 */

type Row = { a: string; b: string; c?: string; tone?: "ok" | "warn" | "danger" | "tape" | "muted" };

interface Plate {
  code: string;
  name: string;
  line: string;
  head: string;
  rows: Row[];
}

const PLATES: Plate[] = [
  {
    code: "TSK",
    name: tr("Tasks & projects"),
    line: tr("Boards, Gantt timelines, mind maps and flow diagrams over the same tasks, with subtasks and comments."),
    head: tr("Website relaunch · board"),
    rows: [
      { a: tr("Wireframes for pricing page"), b: "Thu Lan", c: tr("Done"), tone: "ok" },
      { a: tr("Copy review with client"), b: "Joseph", c: tr("In review"), tone: "tape" },
      { a: tr("Migrate blog posts"), b: "Son H.", c: tr("Overdue"), tone: "danger" },
      { a: tr("Analytics events"), b: tr("Unassigned"), c: tr("To do"), tone: "muted" },
    ],
  },
  {
    code: "PPL",
    name: tr("People & HR"),
    line: tr("Employee profiles, departments, levels, recruitment pipelines, onboarding and offboarding checklists."),
    head: tr("Recruitment · Frontend developer"),
    rows: [
      { a: tr("Applied"), b: tr("12 candidates") },
      { a: tr("Screening"), b: tr("5 candidates") },
      { a: tr("Interview"), b: "2 scheduled", c: tr("This week"), tone: "tape" },
      { a: tr("Offer"), b: tr("1 pending"), c: tr("Awaiting reply"), tone: "warn" },
    ],
  },
  {
    code: "TIM",
    name: tr("Time, attendance & leave"),
    line: tr("Clock in and out, timesheets per project, leave balances and approvals in one queue."),
    head: tr("Attendance · Today"),
    rows: [
      { a: tr("Huy Le"), b: tr("08:02 in"), c: tr("On time"), tone: "ok" },
      { a: "Thanh Tran", b: tr("08:47 in"), c: tr("Late"), tone: "warn" },
      { a: "Lan Nguyen", b: tr("Annual leave"), c: tr("Approved"), tone: "tape" },
      { a: "Son Hoang", b: tr("Not clocked in"), c: tr("Absent"), tone: "danger" },
    ],
  },
  {
    code: "PAY",
    name: tr("Payroll"),
    line: tr("Monthly payroll runs from attendance and overtime, with payslips every employee can open."),
    head: tr("Payroll run · November 2026"),
    rows: [
      { a: tr("Employees"), b: "24" },
      { a: tr("Gross"), b: "486,200,000 VND" },
      { a: tr("Deductions"), b: "−61,930,000 VND" },
      { a: tr("Status"), b: tr("Ready to close"), c: tr("Review"), tone: "tape" },
    ],
  },
  {
    code: "CLI",
    name: tr("Clients & proposals"),
    line: tr("Leads, clients, follow-ups and proposals that move from draft to approved."),
    head: tr("Clients · Follow-ups due"),
    rows: [
      { a: "Minh Phat Logistics", b: tr("Proposal sent"), c: tr("Call Fri"), tone: "tape" },
      { a: "An Khang Pharma", b: tr("Lead"), c: tr("New"), tone: "muted" },
      { a: "Dat Viet Retail", b: tr("Active client"), c: tr("Renewal"), tone: "ok" },
    ],
  },
  {
    code: "CAL",
    name: tr("Calendar, meetings & events"),
    line: tr("One calendar for meetings, deadlines and company events, with public event pages for guests."),
    head: tr("This week"),
    rows: [
      { a: tr("Mon 09:00"), b: tr("Weekly stand-up") },
      { a: tr("Wed 14:00"), b: tr("Client review · Minh Phat"), c: tr("External"), tone: "tape" },
      { a: tr("Fri 17:30"), b: tr("Year-end party RSVP closes"), c: tr("Event"), tone: "warn" },
    ],
  },
  {
    code: "OKR",
    name: tr("Goals, performance & recognition"),
    line: tr("Company and team OKRs, performance reviews, levels, a leaderboard and an honour board."),
    head: tr("Q4 objectives"),
    rows: [
      { a: tr("Grow retained revenue"), b: tr("3 key results"), c: tr("On track"), tone: "ok" },
      { a: tr("Ship the new client portal"), b: tr("4 key results"), c: tr("At risk"), tone: "warn" },
      { a: tr("Hire two senior engineers"), b: tr("2 key results"), c: tr("On track"), tone: "ok" },
    ],
  },
  {
    code: "DOC",
    name: tr("Wiki & documents"),
    line: tr("A company wiki and shared documents, with Google Drive connected for files."),
    head: tr("Wiki · Handbook"),
    rows: [
      { a: tr("Leave policy"), b: tr("Updated Nov 28") },
      { a: tr("Expense claims"), b: tr("Updated Nov 12") },
      { a: tr("Onboarding week one"), b: tr("Updated Oct 30") },
    ],
  },
];

function PlateCard({ plate, index }: { plate: Plate; index: number }) {
  return (
    <div className="mp-plate">
      <div className="mp-plate-top">
        <span className="mp-plate-no">{tr("No.")}{" "}{String(index + 1).padStart(2, "0")}</span>
        <span className="mp-plate-code">{plate.code}</span>
      </div>
      <div className="mp-plate-head">{plate.head}</div>
      <ul className="mp-rows">
        {plate.rows.map((r) => (
          <li key={r.a}>
            <span className="mp-a">{r.a}</span>
            <span className="mp-b">{r.b}</span>
            {r.c ? <span className={`mp-c mp-${r.tone ?? "muted"}`}>{r.c}</span> : <span />}
          </li>
        ))}
      </ul>
      <div className="mp-plate-foot">
        <span>{tr("Sample data")}</span>
        <span className="mp-plate-stock">{plate.code}-{String(index + 1).padStart(4, "0")}</span>
      </div>
    </div>
  );
}

function Step({ plate, index, onActive, children }: { plate: Plate; index: number; onActive: (i: number) => void; children: ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) onActive(index);
      },
      { rootMargin: "-48% 0px -48% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [index, onActive]);
  return (
    <li ref={ref} className="mp-step" data-index={index}>
      <div className="mp-step-mark">
        <span className="mp-step-code">{plate.code}</span>
      </div>
      <div className="mp-step-body">
        <h3>{plate.name}</h3>
        <p>{plate.line}</p>
        {children}
      </div>
    </li>
  );
}

export function ModulePlates() {
  const [active, setActive] = useState(0);

  return (
    <section id="modules" className="mp" aria-labelledby="mp-title">
      <div className="lp-wrap">
        <h2 id="mp-title" className="lp-h2 mp-title">{tr("Eight modules. One set of records.")}</h2>
        <div className="mp-grid">
          <ol className="mp-steps">
            {PLATES.map((p, i) => (
              <Step key={p.code} plate={p} index={i} onActive={setActive}>
                <div className="mp-inline">
                  <PlateCard plate={p} index={i} />
                </div>
              </Step>
            ))}
          </ol>
          <div className="mp-stage" aria-hidden="true">
            <div className="mp-sticky">
              <div className="mp-index">
                {PLATES.map((p, i) => (
                  <span key={p.code} className={i === active ? "on" : ""}>{p.code}</span>
                ))}
              </div>
              <div key={active} className="mp-print">
                <PlateCard plate={PLATES[active]} index={active} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
