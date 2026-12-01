"use client";

import { useState } from "react";
import { Calendar, CheckCircle2, Pencil, Trash2, X } from "lucide-react";
import type { TaskDTO } from "@/lib/types";

interface DoneDateGroupsProps {
  tasks: TaskDTO[];
  canDelete?: boolean;
  onRefresh?: () => void;
}

function formatDateHeading(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function DoneDateGroups({
  tasks,
  canDelete = false,
  onRefresh,
}: DoneDateGroupsProps) {
  const [selectedTask, setSelectedTask] = useState<TaskDTO | null>(null);
  const [editingDesc, setEditingDesc] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSaveEdit() {
    if (!selectedTask || !editingDesc?.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${selectedTask._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: editingDesc.trim() }),
      });
      if (res.ok) {
        setSelectedTask({ ...selectedTask, description: editingDesc.trim() });
        setEditingDesc(null);
        onRefresh?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!selectedTask || !window.confirm("Delete this completed issue?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${selectedTask._id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setSelectedTask(null);
        setEditingDesc(null);
        onRefresh?.();
      }
    } finally {
      setBusy(false);
    }
  }

  if (tasks.length === 0) {
    return (
      <div className="mx-auto mt-12 flex max-w-xl flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
        <p className="text-base font-semibold text-slate-800">
          No completed tasks yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Tasks verified and marked Completed by Sir or Tester will appear here
          grouped by date.
        </p>
      </div>
    );
  }

  const grouped = new Map<string, TaskDTO[]>();
  for (const task of tasks) {
    const key = formatDateHeading(task.completedAt || task.updatedAt);
    const list = grouped.get(key) ?? [];
    list.push(task);
    grouped.set(key, list);
  }

  return (
    <div className="flex w-full flex-col gap-6 px-6 py-6">
      <div>
        <h2 className="text-base font-bold text-slate-900">
          Completed ({tasks.length})
        </h2>
        <p className="text-xs text-slate-500">
          All team completed work grouped date-wise. Click any card to view full
          history.
        </p>
      </div>
      {Array.from(grouped.entries()).map(([dateLabel, items]) => (
        <section key={dateLabel} className="flex flex-col gap-3">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <Calendar className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-slate-900">{dateLabel}</h2>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
              {items.length}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((task) => (
              <button
                key={task._id}
                type="button"
                onClick={() => {
                  setSelectedTask(task);
                  setEditingDesc(null);
                }}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xs transition hover:border-emerald-400 hover:shadow-md"
              >
                <div className="h-40 w-full overflow-hidden bg-slate-100">
                  <img
                    src={task.screenshotUrl}
                    alt="Completed issue"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-col gap-1.5 p-3.5">
                  <p className="line-clamp-2 text-xs font-medium text-slate-800">
                    {task.description}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 font-medium text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {task.assignedTo?.name ?? task.reportedBy.name}
                    </span>
                    <span>
                      {new Date(
                        task.completedAt || task.updatedAt
                      ).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      ))}

      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                Completed •{" "}
                {selectedTask.assignedTo?.name ?? selectedTask.reportedBy.name}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEditingDesc(selectedTask.description)}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                {canDelete && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDelete}
                    className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTask(null);
                    setEditingDesc(null);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <img
              src={selectedTask.screenshotUrl}
              alt="Completed issue"
              className="max-h-[45vh] w-full rounded-xl border border-slate-200 bg-slate-100 object-contain"
            />

            {editingDesc !== null ? (
              <div className="flex flex-col gap-2">
                <textarea
                  rows={2}
                  value={editingDesc}
                  onChange={(e) => setEditingDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDesc(null)}
                    className="rounded-lg px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy || !editingDesc.trim()}
                    onClick={handleSaveEdit}
                    className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-800">
                {selectedTask.description}
              </p>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Full History
              </h3>
              <ul className="flex flex-col gap-2">
                {selectedTask.history.map((h, i) => (
                  <li
                    key={i}
                    className="border-l-2 border-emerald-500 pl-3 text-xs"
                  >
                    <span className="font-semibold text-slate-900">
                      {h.action}
                    </span>{" "}
                    <span className="text-slate-500">by {h.actorName}</span>
                    {h.note && <p className="text-slate-700">{h.note}</p>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
