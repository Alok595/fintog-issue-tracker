"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Forward,
  HelpCircle,
  History,
  LayoutGrid,
  List,
  Loader2,
  MessageSquare,
  MonitorPlay,
  Pencil,
  RotateCcw,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import type { SectionTab, TaskDTO, TeamMemberDTO, UserRole } from "@/lib/types";

interface ReelViewerProps {
  tasks: TaskDTO[];
  currentUser: { id: string; name: string; role: UserRole };
  developers: TeamMemberDTO[];
  section: SectionTab;
  mineTab?: "pending" | "completed";
  onMineTabChange?: (tab: "pending" | "completed") => void;
  feedTab?: "left" | "completed";
  onFeedTabChange?: (tab: "left" | "completed") => void;
  onActionComplete: () => void;
}

export function ReelViewer({
  tasks,
  currentUser,
  developers,
  section,
  mineTab = "pending",
  onMineTabChange,
  feedTab = "left",
  onFeedTabChange,
  onActionComplete,
}: ReelViewerProps) {
  const [viewMode, setViewMode] = useState<"grid" | "row" | "reel">("grid");
  const [pendingFilter, setPendingFilter] = useState<
    "all" | "left" | "completed"
  >("all");
  const [collapsedDates, setCollapsedDates] = useState<Record<string, boolean>>(
    {}
  );
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Inline action drawers
  const [activeModal, setActiveModal] = useState<
    "transfer" | "ask_sir" | "sir_reply" | "sir_resend" | "edit_desc" | null
  >(null);
  const [selectedDevId, setSelectedDevId] = useState("");
  const [inputText, setInputText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const safeIndex =
    tasks.length === 0 ? 0 : Math.min(index, tasks.length - 1);

  // Keyboard Left / Right navigation
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setIndex((i) => Math.min(tasks.length - 1, i + 1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tasks.length]);

  const mineSwitcher =
    section === "mine" && onMineTabChange ? (
      <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => onMineTabChange("pending")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            mineTab === "pending"
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Pending
        </button>
        <button
          type="button"
          onClick={() => onMineTabChange("completed")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            mineTab === "completed"
              ? "bg-emerald-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Completed
        </button>
      </div>
    ) : null;

  const feedSwitcher =
    section === "feed" && onFeedTabChange ? (
      <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => onFeedTabChange("left")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            feedTab === "left"
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Left
        </button>
        <button
          type="button"
          onClick={() => onFeedTabChange("completed")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            feedTab === "completed"
              ? "bg-emerald-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Completed
        </button>
      </div>
    ) : null;

  if (tasks.length === 0) {
    const emptyHeader = mineSwitcher || feedSwitcher;
    return (
      <div className="flex w-full flex-col items-center gap-4 px-6 py-10">
        {emptyHeader && (
          <div className="flex w-full items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {section === "feed" ? "Feed (Last 24 Hours) (0)" : "Mine (0)"}
            </h2>
            {emptyHeader}
          </div>
        )}
        <div className="mt-4 flex w-full max-w-xl flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <p className="text-base font-semibold text-slate-800">
            No{" "}
            {section === "mine"
              ? mineTab
              : section === "feed"
                ? feedTab
                : ""}{" "}
            tasks in this section yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click the floating camera button in the bottom-right to capture a
            screenshot and report an issue.
          </p>
        </div>
      </div>
    );
  }

  const task = tasks[safeIndex];
  const isClaimedByOther =
    Boolean(task.assignedTo) && task.assignedTo?.userId !== currentUser.id;
  const isClaimedByMe = task.assignedTo?.userId === currentUser.id;
  const hasPendingRequestForMe =
    task.transferRequest?.status === "pending" &&
    task.transferRequest.toUserId === currentUser.id;

  const otherDevs = developers.filter((d) => d._id !== currentUser.id);

  async function runAction(
    action: string,
    payload: Record<string, string> = {}
  ) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tasks/${task._id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Action failed.");
      }
      setActiveModal(null);
      setInputText("");
      setSelectedDevId("");
      onActionComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit() {
    if (!inputText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tasks/${task._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: inputText.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to update.");
      setActiveModal(null);
      setInputText("");
      onActionComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTask() {
    if (!window.confirm("Delete this issue permanently?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tasks/${task._id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to delete.");
      onActionComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete.");
    } finally {
      setBusy(false);
    }
  }

  const statusBadge: Record<string, { label: string; cls: string }> = {
    open: {
      label: "Open",
      cls: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    },
    in_progress: {
      label: `${task.assignedTo?.name ?? "Someone"} is working`,
      cls: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    },
    query: {
      label: "Query for Sir",
      cls: "bg-purple-50 text-purple-700 ring-1 ring-purple-200",
    },
    for_review: {
      label: "Pending Review / Test",
      cls: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
    },
    done: {
      label: "Completed",
      cls: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    },
  };

  const badge = statusBadge[task.status] ?? statusBadge.open;

  if (viewMode === "grid" || viewMode === "row") {
    const heading =
      section === "review"
        ? currentUser.role === "tester"
          ? "Pending to Test"
          : "Pending Reviews"
        : section === "pending"
          ? currentUser.role === "sir"
            ? "Given Work (All Dates)"
            : "Pending Work (All Dates)"
          : section === "feed"
            ? "Feed (Last 24 Hours)"
            : section;

    const viewSwitcher = (
      <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setViewMode("grid")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            viewMode === "grid"
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          Grid
        </button>
        <button
          type="button"
          onClick={() => setViewMode("row")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            viewMode === "row"
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <List className="h-3.5 w-3.5" />
          Row
        </button>
        <button
          type="button"
          onClick={() => {
            setIndex(0);
            setViewMode("reel");
          }}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
        >
          <MonitorPlay className="h-3.5 w-3.5" />
          Reel
        </button>
      </div>
    );

    function renderGridCard(item: TaskDTO, idx: number) {
      const itemBadge = statusBadge[item.status] ?? statusBadge.open;
      const itemClaimedByOther =
        Boolean(item.assignedTo) &&
        item.assignedTo?.userId !== currentUser.id;

      return (
        <button
          key={item._id}
          type="button"
          onClick={() => {
            setIndex(idx);
            setViewMode("reel");
          }}
          className={`group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-xs transition hover:border-indigo-300 hover:shadow-md ${
            itemClaimedByOther && (section === "feed" || section === "pending")
              ? "opacity-55 grayscale-[35%]"
              : "opacity-100"
          }`}
        >
          <div className="relative h-44 w-full overflow-hidden bg-slate-100">
            <img
              src={item.screenshotUrl}
              alt="Issue screenshot"
              className="h-full w-full object-cover"
            />
            <span
              className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs ${itemBadge.cls}`}
            >
              {item.status === "in_progress"
                ? `${item.assignedTo?.name ?? "Someone"} is working`
                : itemBadge.label}
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-3 p-4">
            <p className="line-clamp-2 text-xs font-medium leading-relaxed text-slate-800">
              {item.description}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
              <div className="flex flex-wrap items-center gap-1.5">
                <span>
                  By <strong className="text-slate-700">{item.reportedBy.name}</strong>
                </span>
                {item.assignedTo?.name && (
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700">
                    Dev: {item.assignedTo.name}
                  </span>
                )}
              </div>
              <span>
                {new Date(item.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          </div>
        </button>
      );
    }

    function renderRowItem(item: TaskDTO, idx: number) {
      const itemBadge = statusBadge[item.status] ?? statusBadge.open;
      const itemClaimedByOther =
        Boolean(item.assignedTo) &&
        item.assignedTo?.userId !== currentUser.id;

      return (
        <button
          key={item._id}
          type="button"
          onClick={() => {
            setIndex(idx);
            setViewMode("reel");
          }}
          className={`group flex w-full flex-col gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition hover:border-indigo-300 hover:shadow-md sm:flex-row sm:items-center ${
            itemClaimedByOther && (section === "feed" || section === "pending")
              ? "opacity-55 grayscale-[35%]"
              : "opacity-100"
          }`}
        >
          <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:w-48">
            <img
              src={item.screenshotUrl}
              alt="Issue screenshot"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${itemBadge.cls}`}
              >
                {item.status === "in_progress"
                  ? `${item.assignedTo?.name ?? "Someone"} is working`
                  : itemBadge.label}
              </span>
              {item.pageUrl && (
                <span className="truncate rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-500">
                  {item.pageUrl}
                </span>
              )}
            </div>

            <p className="line-clamp-2 text-sm font-medium text-slate-900">
              {item.description}
            </p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span>
                Reported by{" "}
                <strong className="text-slate-700">
                  {item.reportedBy.name}
                </strong>
              </span>
              {item.assignedTo?.name && (
                <span>
                  Assigned to{" "}
                  <strong className="text-indigo-700">
                    {item.assignedTo.name}
                  </strong>
                </span>
              )}
              <span>{new Date(item.createdAt).toLocaleString()}</span>
            </div>
          </div>
        </button>
      );
    }

    function renderItems(entries: { item: TaskDTO; idx: number }[]) {
      if (viewMode === "row") {
        return (
          <div className="flex flex-col gap-3">
            {entries.map(({ item, idx }) => renderRowItem(item, idx))}
          </div>
        );
      }
      return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {entries.map(({ item, idx }) => renderGridCard(item, idx))}
        </div>
      );
    }

    if (section === "pending") {
      const pendingSwitcher = (
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {(
            [
              ["all", "All"],
              ["left", "Left"],
              ["completed", "Completed"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPendingFilter(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                pendingFilter === id
                  ? id === "completed"
                    ? "bg-emerald-600 text-white"
                    : "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      );

      const filteredEntries = tasks
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => {
          if (pendingFilter === "left") return item.status !== "done";
          if (pendingFilter === "completed") return item.status === "done";
          return true;
        });

      const grouped = new Map<string, { item: TaskDTO; idx: number }[]>();
      filteredEntries.forEach(({ item, idx }) => {
        const key = new Date(item.createdAt).toLocaleDateString(undefined, {
          weekday: "short",
          year: "numeric",
          month: "short",
          day: "numeric",
        });
        const list = grouped.get(key) ?? [];
        list.push({ item, idx });
        grouped.set(key, list);
      });

      return (
        <div className="flex w-full flex-col gap-6 px-6 py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {heading} ({filteredEntries.length})
              </h2>
              <p className="text-xs text-slate-500">
                Grouped by date. Click any date header to expand or collapse.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {pendingSwitcher}
              {viewSwitcher}
            </div>
          </div>

          {Array.from(grouped.entries()).map(([dateLabel, entries]) => {
            const leftCount = entries.filter(
              ({ item }) => item.status !== "done"
            ).length;
            const allCompleted = leftCount === 0;
            const isCollapsed =
              collapsedDates[dateLabel] !== undefined
                ? collapsedDates[dateLabel]
                : pendingFilter === "all" && allCompleted;

            return (
              <section key={dateLabel} className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedDates((prev) => ({
                      ...prev,
                      [dateLabel]: !isCollapsed,
                    }))
                  }
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-left shadow-xs transition hover:border-indigo-300"
                >
                  <div className="flex items-center gap-2">
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-600" />
                    )}
                    <Calendar className="h-4 w-4 text-indigo-600" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      {dateLabel}
                    </h3>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {entries.length} total
                    </span>
                  </div>

                  {allCompleted ? (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                      ✓ All Completed
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                      Left {leftCount}
                    </span>
                  )}
                </button>

                {!isCollapsed && renderItems(entries)}
              </section>
            );
          })}
        </div>
      );
    }

    return (
      <div className="flex w-full flex-col gap-5 px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold capitalize text-slate-900">
              {heading} ({tasks.length})
            </h2>
            <p className="text-xs text-slate-500">
              Click any item to open it in Reel View and take action.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {feedSwitcher}
            {mineSwitcher}
            {viewSwitcher}
          </div>
        </div>

        {renderItems(tasks.map((item, idx) => ({ item, idx })))}
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 px-6 py-6">
      {/* Reel Counter & Left/Right Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setIndex((i) => Math.max(0, Math.min(i, tasks.length - 1) - 1))
            }
            disabled={safeIndex === 0}
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>

          <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-xs">
            {safeIndex + 1} / {tasks.length}
          </span>

          <button
            type="button"
            onClick={() => setIndex((i) => Math.min(tasks.length - 1, i + 1))}
            disabled={safeIndex >= tasks.length - 1}
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>

          <span className="hidden pl-1 text-xs text-slate-400 lg:inline">
            Use ← / → arrow keys
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode("row")}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <List className="h-3.5 w-3.5" />
            Row
          </button>
          <span className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">
            <MonitorPlay className="h-3.5 w-3.5" />
            Reel
          </span>
        </div>
      </div>

      {/* Main Reel Card — Greyed out & view-only if another developer is working on it */}
      <div
        className={`relative flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-md shadow-slate-200/50 transition-opacity ${
          isClaimedByOther && (section === "feed" || section === "pending")
            ? "opacity-60 grayscale-[35%]"
            : "opacity-100"
        }`}
      >
        {/* Top Meta Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${badge.cls}`}
            >
              {badge.label}
            </span>
            <span className="text-xs text-slate-500">
              Reported by{" "}
              <strong className="text-slate-800">{task.reportedBy.name}</strong>
            </span>
            {task.assignedTo?.name && (
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200">
                Assigned: {task.assignedTo.name}
              </span>
            )}
            {task.pageUrl && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                {task.pageUrl}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            <span>{new Date(task.createdAt).toLocaleString()}</span>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="ml-2 flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <History className="h-3.5 w-3.5" />
              History ({task.history.length})
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setActiveModal("edit_desc");
                setInputText(task.description);
              }}
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              title="Edit description"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            {(currentUser.role === "sir" || currentUser.role === "tester") && (
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteTask}
                className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                title="Delete issue"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>

        {/* Screenshot Preview */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <img
            src={task.screenshotUrl}
            alt="Annotated issue screenshot"
            className="max-h-[55vh] w-full object-contain"
          />
        </div>

        {/* Description & Context Notes */}
        <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <p className="text-sm leading-relaxed text-slate-800">
            {task.description}
          </p>

          {task.transferRequest?.status === "pending" && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
              <strong>{task.transferRequest.fromUserName}</strong> asked{" "}
              <strong>{task.transferRequest.toUserName}</strong>:{" "}
              {task.transferRequest.note}
            </div>
          )}

          {task.sirQuery?.question && (
            <div className="rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs text-purple-900">
              <p>
                <strong>{task.sirQuery.fromUserName} asked Sir:</strong>{" "}
                {task.sirQuery.question}
              </p>
              {task.sirQuery.answer && (
                <p className="mt-1 text-emerald-700">
                  <strong>Sir replied:</strong> {task.sirQuery.answer}
                </p>
              )}
            </div>
          )}

          {task.reviewFeedback?.message && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <strong>
                Returned by {task.reviewFeedback.sentBackBy} for more changes:
              </strong>{" "}
              {task.reviewFeedback.message}
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs font-medium text-rose-600">{error}</p>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {/* Pending transfer request actions for the target developer */}
          {hasPendingRequestForMe && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("accept_transfer")}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                Accept & Work on This
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("decline_transfer")}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
                Decline
              </button>
            </>
          )}

          {/* Unclaimed task: any developer can claim it */}
          {task.status === "open" && !task.assignedTo && (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction("claim")}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserCheck className="h-4 w-4" />
              )}
              I am working
            </button>
          )}

          {/* Claimed by another developer: view-only notice */}
          {isClaimedByOther &&
            !hasPendingRequestForMe &&
            task.status === "in_progress" && (
              <span className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
                View only — {task.assignedTo?.name} is currently working on this
                task.
              </span>
            )}

          {/* Only the developer who selected/claimed the work can forward, ask Sir, or mark as done */}
          {isClaimedByMe &&
            task.status !== "done" &&
            task.status !== "for_review" && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setActiveModal("transfer");
                    setInputText("Can you do this?");
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
                >
                  <Forward className="h-4 w-4 text-indigo-600" />
                  Ask Dev 2
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setActiveModal("ask_sir");
                    setInputText("");
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
                >
                  <HelpCircle className="h-4 w-4 text-purple-600" />
                  Ask Sir (Explain More)
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("mark_for_review")}
                  className="ml-auto flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  Mark as Done (Send to Test / Review)
                </button>
              </>
            )}

          {/* Sir Query Reply */}
          {task.status === "query" && currentUser.role === "sir" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setActiveModal("sir_reply");
                setInputText("");
              }}
              className="flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500 disabled:opacity-50"
            >
              <MessageSquare className="h-4 w-4" />
              Reply with Explanation
            </button>
          )}

          {/* Sir / Tester Verification Actions */}
          {task.status === "for_review" &&
            (currentUser.role === "sir" || currentUser.role === "tester") && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("sir_approve_done")}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  Mark Completed (All Correct)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setActiveModal("sir_resend");
                    setInputText("");
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Resend with Explanation
                </button>
              </>
            )}

          {task.status === "for_review" &&
            currentUser.role === "developer" && (
              <span className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-medium text-sky-800">
                Waiting for Sir or Tester verification.
              </span>
            )}
        </div>

        {/* Inline Action Modal / Drawer */}
        {activeModal && (
          <div className="mt-2 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            {activeModal === "transfer" && (
              <>
                <label className="text-xs font-semibold text-slate-700">
                  Select Developer to ask:
                </label>
                <select
                  value={selectedDevId}
                  onChange={(e) => setSelectedDevId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="">-- Choose a developer --</option>
                  {otherDevs.map((dev) => (
                    <option key={dev._id} value={dev._id}>
                      {dev.name} ({dev.role})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Optional message (e.g. Can you handle this?)"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="rounded-lg px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-200/70"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!selectedDevId || busy}
                    onClick={() =>
                      runAction("request_transfer", {
                        toUserId: selectedDevId,
                        note: inputText,
                      })
                    }
                    className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Send Request
                  </button>
                </div>
              </>
            )}

            {(activeModal === "ask_sir" ||
              activeModal === "sir_reply" ||
              activeModal === "sir_resend" ||
              activeModal === "edit_desc") && (
              <>
                <label className="text-xs font-semibold text-slate-700">
                  {activeModal === "ask_sir"
                    ? "What doubt should Sir explain?"
                    : activeModal === "sir_reply"
                      ? "Sir's Explanation:"
                      : activeModal === "edit_desc"
                        ? "Edit Issue Description:"
                        : "Explain what still needs to be changed:"}
                </label>
                <textarea
                  rows={2}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Write clear details..."
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="rounded-lg px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-200/70"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!inputText.trim() || busy}
                    onClick={() => {
                      if (activeModal === "ask_sir") {
                        runAction("ask_sir", { question: inputText });
                      } else if (activeModal === "sir_reply") {
                        runAction("sir_reply", { answer: inputText });
                      } else if (activeModal === "edit_desc") {
                        handleSaveEdit();
                      } else {
                        runAction("sir_resend", { message: inputText });
                      }
                    }}
                    className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {activeModal === "edit_desc" ? "Save Changes" : "Submit"}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Collapsible Task History */}
        {showHistory && (
          <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Task History
            </h3>
            <ul className="flex flex-col gap-2">
              {task.history.map((h, i) => (
                <li
                  key={i}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-l-2 border-indigo-400 pl-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {h.action}
                    </span>{" "}
                    <span className="text-slate-500">by {h.actorName}</span>
                    {h.note && (
                      <p className="mt-0.5 text-slate-700">{h.note}</p>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(h.timestamp).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
