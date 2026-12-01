"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Building2, ChevronRight, Loader2, LogOut, Plus } from "lucide-react";
import type { CompanyDTO, UserRole } from "@/lib/types";

interface CompanySelectorProps {
  companies: CompanyDTO[];
  user: { name: string; role: UserRole };
  onSelectCompany: (company: CompanyDTO) => void;
  onCompanyCreated: () => void;
}

export function CompanySelector({
  companies,
  user,
  onSelectCompany,
  onCompanyCreated,
}: CompanySelectorProps) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to create company.");
      }
      setName("");
      onCompanyCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create company.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto flex max-w-4xl flex-col gap-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/fintog-logo.png"
              alt="Fintog Issue Tracker"
              className="h-10 w-10 rounded-xl object-contain"
            />
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Select a Company
              </h1>
              <p className="text-xs text-slate-500">
                Signed in as <strong>{user.name}</strong> ({user.role})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        {/* Create Company (Sir / Admin only) */}
        {user.role === "sir" && (
          <form
            onSubmit={handleCreate}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New company name (e.g. Apex, Client App)"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={creating || !name.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Add Company
            </button>
            {error && (
              <p className="w-full text-xs font-medium text-rose-600">
                {error}
              </p>
            )}
          </form>
        )}

        {/* Companies Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((company) => (
            <button
              key={company._id}
              type="button"
              onClick={() => onSelectCompany(company)}
              className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-indigo-300 hover:shadow-md"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {company.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {company.openCount ?? 0} pending issues
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
