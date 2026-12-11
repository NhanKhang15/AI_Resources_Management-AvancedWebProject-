import { tr } from "@/i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AppShellPage } from "../layout/AppShellPage";
import { Panel } from "../components/ui/Panel";
import { TaskHeader, type TaskTopTab } from "../features/tasks/TaskHeader";
import { TaskGroupTabs, type TaskGroup } from "../features/tasks/TaskGroupTabs";
import { TaskChecklist } from "../features/tasks/TaskChecklist";
import { QuickAddTask } from "../features/tasks/QuickAddTask";
import { TaskFiltersBar } from "../features/tasks/TaskFiltersBar";
import { TaskFilterChips, type TaskFlagFilter } from "../features/tasks/TaskFilterChips";
import { TaskTable } from "../features/tasks/TaskTable";
import { ProposalApprovalList } from "../features/proposals/ProposalApprovalList";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { useDebounce } from "../hooks/useDebounce";
import { getDepartments, type DepartmentOption } from "../api/companies";
import { getProjectOptions } from "../api/projects";
import { createTask, updateTask, getTasksList } from "../api/tasks";
import { listProposals, decideProposal, type Proposal } from "../api/proposals";
import { CreateTaskModal } from "../features/tasks/CreateTaskModal";
import { TaskDetailDrawer } from "../features/tasks/TaskDetailDrawer";
import {
  fromFlatTask,
  type TaskItem,
  type ProjectOption,
  type TaskSortKey,
  type TaskSortDir,
} from "../features/tasks/types";

export function TasksPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const canApproveProposals = employee?.companies?.[0]?.can_approve_proposals ?? false;
  const dueSoonDays = employee?.companies?.[0]?.due_soon_days ?? 2;
  const { showToast } = useToast();

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [totalTasks, setTotalTasks] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const LIMIT = 10;

  const [checklistTasks, setChecklistTasks] = useState<TaskItem[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const observerTargetRef = useRef<HTMLDivElement | null>(null);

  const [searchParams] = useSearchParams();
  const [topTab, setTopTab] = useState<TaskTopTab>(searchParams.get("tab") === "approvals" ? "approvals" : "tasks");
  const [group, setGroup] = useState<TaskGroup>("all");
  const [flagFilter, setFlagFilter] = useState<TaskFlagFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [sortKey, setSortKey] = useState<TaskSortKey>("due_date");
  const [sortDir, setSortDir] = useState<TaskSortDir>("asc");
  const ordering = `${sortKey}_${sortDir}`;
  const [projectFilter, setProjectFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");

  const [pendingProposals, setPendingProposals] = useState<Proposal[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(searchParams.get("task_id"));

  // Nạp lại riêng "Checklist của tôi" — tách khỏi effect tải ban đầu bên dưới
  // để có thể gọi lại sau khi tạo/sửa công việc (tránh phải reload trang mới thấy việc mới).
  const refetchChecklist = useCallback(() => {
    if (!companyId) return;
    getTasksList("mine", { company_id: companyId, limit: 6, status: "Cần làm" })
      .then((res) => setChecklistTasks(res.results.map(fromFlatTask)))
      .catch(() => {});
  }, [companyId]);

  // Tải danh sách dự án, phòng ban & đề xuất chờ duyệt 1 lần ban đầu
  useEffect(() => {
    if (!companyId) return;
    Promise.all([
      getProjectOptions(companyId),
      getDepartments(companyId),
      listProposals(companyId, "pending"),
      getTasksList("mine", { company_id: companyId, limit: 6, status: "Cần làm" }),
    ])
      .then(([projList, depts, proposals, mineRes]) => {
        setProjects(projList.map((p) => ({ id: p.id, name: p.name, status: p.status ?? undefined })));
        setDepartments(depts);
        setPendingProposals(proposals);
        setChecklistTasks(mineRes.results.map(fromFlatTask));
      })
      .catch(() => showToast(tr("Couldn't load project details"), "danger"));
  }, [companyId, showToast]);

  // Hàm fetch danh sách công việc chính với Phân trang (Limit & Offset)
  const fetchTasks = useCallback(
    async (targetOffset: number, isAppend: boolean) => {
      if (!companyId) return;
      if (isAppend) setLoadingMore(true);
      else setLoading(true);

      const endpoint = group === "all" ? "all" : group === "mine" ? "mine" : "department";
      try {
        const res = await getTasksList(endpoint, {
          company_id: companyId,
          search: debouncedSearch,
          ordering: ordering,
          project_id: projectFilter || undefined,
          department_id: departmentFilter || undefined,
          flag_filter: flagFilter !== "all" ? flagFilter : undefined,
          limit: LIMIT,
          offset: targetOffset,
        });

        const newItems = res.results.map(fromFlatTask);
        if (isAppend) {
          setTasks((prev) => [...prev, ...newItems]);
        } else {
          setTasks(newItems);
        }

        setTotalTasks(res.total);
        setHasMore(res.has_more);
        setOffset(targetOffset);
      } catch {
        showToast(tr("Couldn't load tasks"), "danger");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [companyId, group, debouncedSearch, ordering, projectFilter, departmentFilter, flagFilter, showToast]
  );

  // Khi thay đổi bất kỳ bộ lọc nào (Group, Status, Sắp xếp, Search, Dự án, Cờ/Vấn đề/Trễ hạn) -> Reset offset về 0 và load mới 10 cái
  useEffect(() => {
    fetchTasks(0, false);
  }, [fetchTasks]);

  // Load thêm 10 task tiếp theo khi cuộn/bấm Load More
  const handleLoadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    fetchTasks(offset + LIMIT, true);
  }, [fetchTasks, loadingMore, hasMore, offset]);

  // Tự động kích hoạt tải thêm khi cuộn xuống gần cuối trang (IntersectionObserver)
  useEffect(() => {
    const target = observerTargetRef.current;
    if (!target || !hasMore || loadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          handleLoadMore();
        }
      },
      { threshold: 0.1, rootMargin: "150px" }
    );

    observer.observe(target);
    return () => {
      observer.unobserve(target);
    };
  }, [hasMore, loadingMore, handleLoadMore]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (flagFilter === "flag") return t.isFlagged;
      if (flagFilter === "problem") return t.isProblem;
      if (flagFilter === "overdue") return !!t.overdueDays;
      if (flagFilter === "auto") return t.canAutomate;
      return true;
    });
  }, [tasks, flagFilter]);

  function handleSort(key: TaskSortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function handleSelectChip(chip: TaskFlagFilter) {
    setFlagFilter(chip);
  }

  function handleToggleChecklist(task: TaskItem) {
    setChecklistTasks((prev) => prev.filter((t) => t.id !== task.id));
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: true } : t)));
    updateTask(task.id, { is_completed: true, status: "Hoàn thành" }).catch(() => {
      showToast(tr("Couldn't update the task"), "danger");
    });
  }

  function handleToggleFlag(task: TaskItem) {
    const nextVal = !task.isFlagged;
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isFlagged: nextVal } : t)));
    setChecklistTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isFlagged: nextVal } : t)));
    updateTask(task.id, { is_flagged: nextVal })
      .then(() => {
        showToast(nextVal ? tr("Flagged \"{{p0}}\"", { p0: task.title }) : tr("Unflagged \"{{p0}}\"", { p0: task.title }), "success");
      })
      .catch(() => {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isFlagged: !nextVal } : t)));
        setChecklistTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isFlagged: !nextVal } : t)));
        showToast(tr("Couldn't update the flag"), "danger");
      });
  }

  function handleToggleProblem(task: TaskItem) {
    const nextVal = !task.isProblem;
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isProblem: nextVal } : t)));
    setChecklistTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isProblem: nextVal } : t)));
    updateTask(task.id, { is_problem: nextVal })
      .then(() => {
        showToast(nextVal ? tr("Marked \"{{p0}}\" as having an issue", { p0: task.title }) : tr("Cleared the issue on \"{{p0}}\"", { p0: task.title }), "default");
      })
      .catch(() => {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isProblem: !nextVal } : t)));
        setChecklistTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, isProblem: !nextVal } : t)));
        showToast(tr("Couldn't update the issue flag"), "danger");
      });
  }

  function handleToggleAutomate(task: TaskItem) {
    const nextVal = !task.canAutomate;
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, canAutomate: nextVal } : t)));
    updateTask(task.id, { can_automate: nextVal })
      .then(() => {
        showToast(nextVal ? tr("AI automation on for \"{{p0}}\"", { p0: task.title }) : tr("AI automation off for \"{{p0}}\"", { p0: task.title }), "success");
      })
      .catch(() => {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, canAutomate: !nextVal } : t)));
        showToast(tr("Couldn't update automation"), "danger");
      });
  }

  async function handleCreateTask(name: string, projectId: string) {
    try {
      await createTask({ project_id: projectId, name });
      fetchTasks(0, false);
      refetchChecklist();
      showToast(tr("Task created"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr("Couldn't create the task"), "danger");
    }
  }

  async function handleDecideProposal(proposal: Proposal, decision: "approved" | "rejected") {
    const snapshot = pendingProposals;
    setPendingProposals((prev) => prev.filter((p) => p.id !== proposal.id));
    try {
      await decideProposal(proposal.id, decision);
      showToast(
        decision === "approved" ? tr("Approved \"{{p0}}\"", { p0: proposal.title }) : tr("Rejected \"{{p0}}\"", { p0: proposal.title }),
        decision === "approved" ? "success" : "default"
      );
    } catch (err) {
      setPendingProposals(snapshot);
      showToast(err instanceof Error ? err.message : tr("Couldn't process the proposal"), "danger");
    }
  }

  if (!companyId) {
    return (
      <AppShellPage initialNavId="tasks">
        <TaskHeader activeTab={topTab} onChangeTab={setTopTab} />
        <Panel>{tr("You're not part of a company yet, so there are no tasks to show.")}</Panel>
      </AppShellPage>
    );
  }

  return (
    <AppShellPage initialNavId="tasks">
      <TaskHeader
        activeTab={topTab}
        onChangeTab={setTopTab}
        pendingApprovalsCount={pendingProposals.length}
        onOpenCreateTask={() => setIsCreateModalOpen(true)}
      />

      {topTab === "approvals" ? (
        <Panel title={tr("Proposals awaiting approval ({{p0}})", { p0: pendingProposals.length })}>
          <ProposalApprovalList
            proposals={pendingProposals}
            onApprove={(p) => handleDecideProposal(p, "approved")}
            onReject={(p) => handleDecideProposal(p, "rejected")}
            canApprove={canApproveProposals}
          />
        </Panel>
      ) : (
        <>
          <TaskGroupTabs active={group} onChange={setGroup} />

          <TaskChecklist
            tasks={checklistTasks}
            onToggle={handleToggleChecklist}
            onFlagProblem={handleToggleProblem}
          />

          <QuickAddTask projects={projects} onCreate={handleCreateTask} />

          <TaskFiltersBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            projects={projects}
            projectFilter={projectFilter}
            onProjectFilterChange={setProjectFilter}
            departments={departments}
            departmentFilter={departmentFilter}
            onDepartmentFilterChange={setDepartmentFilter}
          />

          <TaskFilterChips active={flagFilter} onSelect={handleSelectChip} />

          {loading ? (
            <div style={{ padding: 24, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
              {tr("Loading…")}
            </div>
          ) : (
            <>
              <TaskTable
                tasks={filteredTasks}
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                onSelectTask={(task) => setSelectedTaskId(task.id)}
                onFlag={handleToggleFlag}
                onProblem={handleToggleProblem}
                onAutomate={handleToggleAutomate}
                dueSoonDays={dueSoonDays}
              />

              <div ref={observerTargetRef} style={{ height: 20, margin: "10px 0" }} />

              {hasMore && (
                <div style={{ textAlign: "center", margin: "10px 0 30px 0" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    style={{ padding: "10px 24px", borderRadius: 10, fontWeight: 600, cursor: "pointer" }}
                  >
                    {loadingMore ? tr("Loading more…") : tr("Load 10 more (showing {{p0}} of {{p1}})", { p0: tasks.length, p1: totalTasks })}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Create Task Modal */}
      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {
          showToast(tr("Task created"), "success");
          fetchTasks(0, false);
          refetchChecklist();
        }}
        companyId={companyId}
        availableProjects={projects}
        availableDepartments={departments}
      />

      <TaskDetailDrawer
        taskId={selectedTaskId}
        companyId={companyId}
        onClose={() => setSelectedTaskId(null)}
        onChanged={() => {
          fetchTasks(0, false);
          refetchChecklist();
        }}
      />
    </AppShellPage>
  );
}
