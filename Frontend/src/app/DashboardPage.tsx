import { tr } from "@/i18n";
import { normalizeRoleLabel } from "../types/people";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppShellPage } from "../layout/AppShellPage";
import { OnboardingBanner } from "../features/dashboard/OnboardingBanner";
import { AreaChart, type AreaPoint } from "../features/dashboard/charts/AreaChart";
import { BarChart, type BarDatum } from "../features/dashboard/charts/BarChart";
import { Gauge } from "../features/dashboard/charts/Gauge";
import { Icon } from "../components/ui/Icon";
import { BusinessOverviewPanel } from "../features/dashboard/BusinessOverviewPanel";
import { EmptyStatePanel } from "../features/dashboard/EmptyStatePanel";
import { PendingApprovalsPanel } from "../features/dashboard/PendingApprovalsPanel";
import { ActivityTimeline } from "../features/dashboard/ActivityTimeline";
import { currentUser } from "../mocks/user";
import { formatVietnameseDate, getGreeting } from "../utils/date";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../components/ui/Toast";
import { getProjectOptions, type ProjectOptionItem } from "../api/projects";
import { getMyTasks } from "../api/tasks";
import { getEvents } from "../api/events";
import { listProposals, formatAmountVi, type Proposal } from "../api/proposals";
import { getRecentActivity, type ActivityEntry } from "../api/activity";
import { getStatisticsOverview, type StatisticsOverview } from "../api/statistics";
import { fromFlatTask, type TaskItem } from "../features/tasks/types";
import type { ApprovalItem, DashboardKpiItem, ProjectProgressItem, ActivityItem } from "../types/dashboard";

interface MeetingEvent {
  id: string;
  type: string;
  title: string;
  event_date: string;
  start_time: string | null;
}

const RUNNING_STATUSES_EXCLUDED = new Set(["Hoàn thành", "Tạm dừng"]);

function todayIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatActivityTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
}

/**
 * DashboardPage
 * Trang Bảng điều hành tổng quan — dùng khung dùng chung `AppShellPage`.
 * Toàn bộ KPI (cá nhân + kinh doanh CRM) lấy dữ liệu thật từ backend.
 * Thẻ HTML gốc: toàn bộ <body> của trang "Bảng điều hành · Vela AI".
 */
export function DashboardPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const canApproveProposals = employee?.companies?.[0]?.can_approve_proposals ?? false;
  const navigate = useNavigate();
  const { showToast } = useToast();
  const now = useMemo(() => new Date(), []);

  const name = employee?.full_name || currentUser.name;
  const role = employee?.position_title || normalizeRoleLabel(employee?.companies?.[0]?.role_in_company) || "";

  const [loading, setLoading] = useState(true);
  const [myTasks, setMyTasks] = useState<TaskItem[]>([]);
  const [projects, setProjects] = useState<ProjectOptionItem[]>([]);
  const [meetings, setMeetings] = useState<MeetingEvent[]>([]);
  const [pendingProposals, setPendingProposals] = useState<Proposal[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [stats, setStats] = useState<StatisticsOverview | null>(null);

  useEffect(() => {
    if (!companyId) return;
    let isMounted = true;
    // Trước đây tải cả 200 task + toàn bộ danh sách khách hàng (kèm PII) chỉ để
    // đếm vài số liệu tổng hợp ở dưới — rất nặng (audit hiệu năng). Các số đó
    // giờ tính sẵn ở backend qua statistics/overview (aggregate query, không
    // trả record thô).
    Promise.all([
      getMyTasks(companyId),
      getProjectOptions(companyId),
      getEvents(now.getFullYear(), now.getMonth() + 1, companyId),
      listProposals(companyId, "pending"),
      getRecentActivity(companyId, 8),
      getStatisticsOverview(companyId),
    ])
      .then(([mine, projList, events, proposals, acts, overview]) => {
        if (!isMounted) return;
        setMyTasks(mine.map(fromFlatTask));
        setProjects(projList);
        setMeetings(events as MeetingEvent[]);
        setPendingProposals(proposals);
        setActivity(acts);
        setStats(overview);
      })
      .catch(() => showToast(tr("Couldn't load the dashboard"), "danger"))
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [companyId, now, showToast]);

  const todayStr = todayIso(now);

  const overdueMine = myTasks.filter((t) => !!t.overdueDays).length;
  const dueTodayMine = myTasks.filter((t) => !t.completed && t.dueDateIso === todayStr).length;
  const upcomingMeetingsMine = meetings
    .filter((e) => e.type === "meeting" && e.event_date >= todayStr)
    .sort((a, b) => (a.event_date + (a.start_time ?? "")).localeCompare(b.event_date + (b.start_time ?? "")));
  const pendingApprovalsForMe = canApproveProposals ? pendingProposals.length : 0;


  const runningProjects = projects.filter((p) => !RUNNING_STATUSES_EXCLUDED.has(p.status ?? "")).length;
  const doneThisMonth = stats?.task_completed_this_month ?? 0;

  const clientTotal = stats?.client_total ?? 0;
  const newClientsThisMonth = stats?.client_new_this_month ?? 0;
  const leadsCount = stats?.client_leads ?? 0;
  const closedContractsCount = stats?.client_closed ?? 0;

  const businessKpis: DashboardKpiItem[] = [
    { id: "clients", icon: "👥", iconBg: "var(--green-100)", iconColor: "#2F6B3F", value: clientTotal, label: tr("Clients"), href: "/clients" },
    { id: "new-clients", icon: "🌱", iconBg: "#F59E0B18", iconColor: "#F59E0B", value: newClientsThisMonth, label: tr("New clients this month"), href: "/clients" },
    { id: "leads", icon: "📞", iconBg: "var(--line-2)", iconColor: "var(--text)", value: leadsCount, label: tr("Leads to follow up"), href: "/clients" },
    { id: "contracts", icon: "🤝", iconBg: "#10B98118", iconColor: "#10B981", value: closedContractsCount, label: tr("Under contract"), href: "/clients" },
    { id: "running-projects", icon: "🗂️", iconBg: "var(--brand-soft)", iconColor: "var(--text)", value: runningProjects, label: tr("Active projects"), href: "/projects" },
    { id: "tasks-done", icon: "✅", iconBg: "var(--green-100)", iconColor: "#2F6B3F", value: doneThisMonth, label: tr("Tasks done this month"), href: "/tasks" },
  ];

  const approvalItems: ApprovalItem[] = pendingProposals
    .slice(0, 5)
    .map((p) => ({ id: p.id, title: p.title, amount: formatAmountVi(p.amount) }));

  // % lấy thẳng từ progress_percent do backend tính (progress_percent_of_tasks, theo checklist/việc con) —
  // khớp với số hiển thị ở trang Dự án, không tự đếm phẳng theo allTasks (dễ lệch số vì đếm cả việc con lẫn task cha).
  const projectProgress: ProjectProgressItem[] = [...projects]
    .sort((a, b) => b.progress_percent - a.progress_percent)
    .slice(0, 5)
    .map((p) => ({ id: p.id, title: p.name, percent: p.progress_percent, color: "var(--progress)" }));

  const myTaskItems = myTasks
    .filter((t) => !t.completed)
    .sort((a, b) => (a.dueDateIso ?? "9999").localeCompare(b.dueDateIso ?? "9999"))
    .slice(0, 5)
    .map((t) => ({
      id: t.id,
      label: t.title,
      meta: t.overdueDays ? tr("{{p0}} days late", { p0: t.overdueDays }) : t.dueDateLabel ?? undefined,
    }));

  const meetingItems = upcomingMeetingsMine.slice(0, 5).map((e) => ({
    id: e.id,
    label: e.title,
    meta: new Date(e.event_date).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" }) + (e.start_time ? ` ${e.start_time.slice(0, 5)}` : ""),
  }));

  const activityItems: ActivityItem[] = activity.map((a) => ({
    id: a.id,
    name: a.actor_name,
    avatarUrl: a.actor_avatar_url,
    action: a.description,
    time: formatActivityTime(a.created_at),
  }));

  // ---- Chart data (all real: your tasks + company statistics) ----
  const taskTotal = stats?.task_total ?? 0;
  const taskDone = stats?.task_completed ?? 0;
  const taskOverdue = stats?.task_overdue ?? 0;
  const openTotal = Math.max(0, taskTotal - taskDone);
  const completionPct = taskTotal > 0 ? (taskDone / taskTotal) * 100 : 0;
  const onTrackPct = openTotal > 0 ? ((openTotal - Math.min(taskOverdue, openTotal)) / openTotal) * 100 : 100;

  const dayKey = (d: Date) => todayIso(d);
  const shortDay = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

  const completedSeries: AreaPoint[] = Array.from({ length: 30 }, (_, k) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (29 - k));
    const key = dayKey(d);
    return { label: shortDay(d), value: myTasks.filter((t) => t.completedAtIso?.slice(0, 10) === key).length };
  });
  const completed30 = completedSeries.reduce((a, b) => a + b.value, 0);

  const openMine = myTasks.filter((t) => !t.completed);
  const workload: BarDatum[] = [
    { label: tr("Late"), tip: tr("Already overdue"), value: openMine.filter((t) => !!t.overdueDays).length, highlight: true },
    ...Array.from({ length: 14 }, (_, k) => {
      const d = new Date(now);
      d.setDate(now.getDate() + k);
      const key = dayKey(d);
      return {
        label: d.toLocaleDateString("en-US", { day: "numeric" }),
        tip: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
        value: openMine.filter((t) => t.dueDateIso === key).length,
      };
    }),
  ];
  const workload14 = workload.slice(1).reduce((a, b) => a + b.value, 0);

  const departments = [...(stats?.department_distribution ?? [])].sort((a, b) => b.count - a.count).slice(0, 6);
  const deptMax = Math.max(1, ...departments.map((d) => d.count));

  const strip = [
    { id: "late", label: tr("Overdue"), value: overdueMine, icon: "clock" as const, href: "/tasks", tone: overdueMine > 0 ? "alert" : "" },
    { id: "today", label: tr("Due today"), value: dueTodayMine, icon: "calendar" as const, href: "/tasks", tone: "" },
    { id: "meet", label: tr("Upcoming meetings"), value: upcomingMeetingsMine.length, icon: "events" as const, href: "/calendar", tone: "" },
    { id: "appr", label: tr("Awaiting approval"), value: pendingApprovalsForMe, icon: "tasks" as const, href: "/tasks?tab=approvals", tone: "" },
  ];

  return (
    <AppShellPage initialNavId="dashboard">
      <div className="dashx">
        <OnboardingBanner onStart={() => navigate("/onboarding")} />

        {loading ? (
          <div className="dashx-loading">{tr("Loading…")}</div>
        ) : (
          <div className="dashx-grid">
            {/* Hero */}
            <section className="w w-hero span-6" aria-labelledby="dash-hello">
              <p className="w-hero-date">
                {formatVietnameseDate(now)}
                {role ? ` · ${role}` : ""}
              </p>
              <h1 id="dash-hello" className="w-hero-title">
                {getGreeting(now)},<br />
                {name}
              </h1>
              <p className="w-hero-sub">
                {openMine.length === 0 ? (
                  tr("Nothing open on your list. Enjoy the quiet.")
                ) : (
                  <>
                    {tr("You have")}{" "}<b>{openMine.length}</b> {tr("open tasks")}
                    {overdueMine > 0 ? (
                      <>
                        , <b className="w-hero-alert">{overdueMine} {tr("overdue")}</b>
                      </>
                    ) : null}
                    .
                  </>
                )}
              </p>
              <div className="w-hero-actions">
                <button type="button" className="w-hero-btn" onClick={() => navigate("/assistant")}>
                  {tr("Ask the assistant")}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
                <button type="button" className="w-hero-link" onClick={() => navigate("/tasks")}>
                  {tr("Open my tasks")}
                </button>
              </div>
            </section>

            {/* Gauges */}
            <section className="w span-3 w-center" aria-labelledby="g1">
              <header className="w-head">
                <h2 id="g1">{tr("Company completion")}</h2>
                <span className="w-sub">{taskDone} {tr("of")}{" "}{taskTotal} {tr("tasks done")}</span>
              </header>
              <Gauge value={completionPct} caption={tr("complete")} ariaLabel={tr("Company task completion")} />
            </section>
            <section className="w span-3 w-center" aria-labelledby="g2">
              <header className="w-head">
                <h2 id="g2">{tr("On track")}</h2>
                <span className="w-sub">{taskOverdue} {tr("of")}{" "}{openTotal} {tr("open tasks overdue")}</span>
              </header>
              <Gauge value={onTrackPct} caption={tr("of open tasks")} ariaLabel={tr("Open tasks on track")} />
            </section>

            {/* KPI strip */}
            {strip.map((k) => (
              <a key={k.id} href={k.href} className={`w w-stat span-3${k.tone === "alert" ? " is-alert" : ""}`}>
                <span className="w-stat-text">
                  <small>{k.label}</small>
                  <b>{k.value}</b>
                </span>
                <span className="w-stat-ico" aria-hidden="true">
                  <Icon name={k.icon} size={18} />
                </span>
              </a>
            ))}

            {/* Area chart */}
            <section className="w span-8" aria-labelledby="c1">
              <header className="w-head">
                <h2 id="c1">{tr("Tasks I completed")}</h2>
                <span className="w-sub">
                  <b className="w-up">{completed30}</b> {tr("in the last 30 days")}
                </span>
              </header>
              <div className="w-chartbox">
                <AreaChart data={completedSeries} unit={tr("tasks done")} ariaLabel={tr("Tasks I completed per day, last 30 days")} height={230} />
                {completed30 === 0 && (
                  <p className="w-chart-empty">
                    {tr("Nothing completed in the last 30 days yet. Tasks you mark done will show up here day by day.")}
                  </p>
                )}
              </div>
            </section>

            {/* Activity */}
            <div className="span-4 w-wrap">
              <ActivityTimeline items={activityItems} />
            </div>

            {/* Bar chart */}
            <section className="w span-5" aria-labelledby="c2">
              <header className="w-head">
                <h2 id="c2">{tr("Workload ahead")}</h2>
                <span className="w-sub">
                  <b>{workload14}</b> {tr("of my tasks due in the next 14 days")}
                </span>
              </header>
              <BarChart data={workload} unit={tr("tasks due")} ariaLabel={tr("My open tasks by due date, next 14 days")} height={210} />
              <p className="w-foot">
                <span className="w-key is-alert" /> {tr("Late: already overdue")}
              </p>
            </section>

            {/* Projects */}
            <section className="w span-7" aria-labelledby="c3">
              <header className="w-head">
                <h2 id="c3">{tr("Projects")}</h2>
                <a className="w-link" href="/projects">{tr("Open projects")}</a>
              </header>
              {projectProgress.length === 0 ? (
                <p className="w-empty">{tr("No projects yet.")}</p>
              ) : (
                <table className="w-table">
                  <thead>
                    <tr>
                      <th>{tr("Project")}</th>
                      <th style={{ width: "42%" }}>{tr("Completion")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projectProgress.map((p) => (
                      <tr key={p.id}>
                        <td className="w-table-name">{p.title}</td>
                        <td>
                          <span className="w-meter">
                            <span className="w-meter-bar">
                              <i style={{ width: `${Math.min(100, p.percent)}%` }} />
                            </span>
                            <b>{Math.round(p.percent)}%</b>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {/* People by department */}
            <section className="w span-4" aria-labelledby="c4">
              <header className="w-head">
                <h2 id="c4">{tr("People by department")}</h2>
                <span className="w-sub">{stats?.employee_count ?? 0} {tr("people")}</span>
              </header>
              {departments.length === 0 ? (
                <p className="w-empty">{tr("No departments yet.")}</p>
              ) : (
                <ul className="w-hbars">
                  {departments.map((d) => (
                    <li key={d.name} title={tr("{{p0}}: {{p1}} people", { p0: d.name, p1: d.count })}>
                      <span className="w-hbars-name">{d.name}</span>
                      <span className="w-hbars-track">
                        <i style={{ width: `${(d.count / deptMax) * 100}%` }} />
                      </span>
                      <b>{d.count}</b>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="span-4 w-wrap">
              <EmptyStatePanel heading={tr("My tasks")} linkLabel={tr("View all ›")} href="/tasks" emptyText={tr("No open tasks")} items={myTaskItems} />
            </div>
            <div className="span-4 w-wrap">
              <PendingApprovalsPanel items={approvalItems} href="/tasks?tab=approvals" />
            </div>

            <div className="span-8 w-wrap">
              <BusinessOverviewPanel monthLabel={now.toLocaleDateString("en-GB", { month: "2-digit", year: "numeric" })} kpis={businessKpis} />
            </div>
            <div className="span-4 w-wrap">
              <EmptyStatePanel heading={tr("Upcoming meetings")} linkLabel={tr("Open calendar ›")} href="/calendar" emptyText={tr("No meetings coming up.")} items={meetingItems} />
            </div>
          </div>
        )}
      </div>
    </AppShellPage>
  );
}
