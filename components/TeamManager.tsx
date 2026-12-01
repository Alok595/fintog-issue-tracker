"use client";

import { useState } from "react";
import { Loader2, Pencil, Shield, Trash2, UserPlus, X } from "lucide-react";
import type { TeamMemberDTO, UserRole } from "@/lib/types";

interface TeamManagerProps {
  members: TeamMemberDTO[];
  onRefresh: () => void;
}

export function TeamManager({ members, onRefresh }: TeamManagerProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("developer");
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [editingMember, setEditingMember] = useState<TeamMemberDTO | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to create user.");
      }
      setName("");
      setEmail("");
      setPassword("");
      setRole("developer");
      setSuccess("Team member created and role assigned.");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(userId: string, newRole: UserRole) {
    setUpdatingId(userId);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to update role.");
      }
      setSuccess("Role updated.");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleSaveMemberEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMember) return;
    setUpdatingId(editingMember._id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/users/${editingMember._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          email: editEmail.trim(),
          password: editPassword.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to update member.");
      }
      setEditingMember(null);
      setEditPassword("");
      setSuccess("Team member updated.");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update member.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDeleteMember(member: TeamMemberDTO) {
    if (!window.confirm(`Delete ${member.name} (${member.email})?`)) return;
    setUpdatingId(member._id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/users/${member._id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete member.");
      }
      setSuccess("Team member deleted.");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete member.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="flex w-full flex-col gap-6 px-6 py-6">
      <div>
        <h2 className="text-base font-bold text-slate-900">
          Team & Role Management
        </h2>
        <p className="text-xs text-slate-500">
          Create, edit, or delete team accounts with email, password, and role.
        </p>
      </div>

      {/* Add New Team Member */}
      <form
        onSubmit={handleCreateMember}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-2 lg:grid-cols-5"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name (e.g. Alok)"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email (e.g. alok@fintog.com)"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
        />
        <input
          type="password"
          required
          minLength={4}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (min 4 chars)"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="developer">Developer</option>
          <option value="tester">Tester</option>
          <option value="sir">Sir (Admin / Reviewer)</option>
        </select>
        <button
          type="submit"
          disabled={submitting}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          Add Member
        </button>
      </form>

      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
      {success && (
        <p className="text-xs font-medium text-emerald-600">{success}</p>
      )}

      {/* Existing Team Members */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-600">
          Team Members ({members.length})
        </div>
        <div className="divide-y divide-slate-100">
          {members.map((m) => (
            <div
              key={m._id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                  {m.name[0]?.toUpperCase() || "U"}
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    {m.name}
                  </p>
                  <p className="text-[11px] text-slate-500">{m.email}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Shield className="h-3.5 w-3.5 text-slate-400" />
                <select
                  value={m.role}
                  disabled={updatingId === m._id}
                  onChange={(e) =>
                    handleRoleChange(m._id, e.target.value as UserRole)
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="developer">Developer</option>
                  <option value="tester">Tester</option>
                  <option value="sir">Sir (Admin)</option>
                </select>

                <button
                  type="button"
                  disabled={updatingId === m._id}
                  onClick={() => {
                    setEditingMember(m);
                    setEditName(m.name);
                    setEditEmail(m.email);
                    setEditPassword("");
                  }}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Edit member"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>

                {m.email !== "fintog@gmail.com" && (
                  <button
                    type="button"
                    disabled={updatingId === m._id}
                    onClick={() => handleDeleteMember(m)}
                    className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                    title="Delete member"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveMemberEdit}
            className="flex w-full max-w-md flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Edit Team Member
              </h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Name"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder="Email"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="password"
              minLength={4}
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder="New Password (leave blank to keep current)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="rounded-xl px-3 py-2 text-xs text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingId === editingMember._id}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
