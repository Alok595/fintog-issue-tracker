"use client";

import { useState } from "react";
import { signOut, useSession } from "next-auth/react";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  HelpCircle,
  Inbox,
  Layers,
  LogOut,
  Menu,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { CompanyDTO, SectionTab } from "@/lib/types";

interface SidebarProps {
  company: CompanyDTO;
  onChangeCompany: () => void;
  activeSection: SectionTab;
  onSelectSection: (section: SectionTab) => void;
  counts: Record<SectionTab, number>;
}

export function Sidebar({
  company,
  onChangeCompany,
  activeSection,
  onSelectSection,
  counts,
}: SidebarProps) {
  const { data: session } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = session?.user?.role ?? "developer";

  const allTabs: {
    id: SectionTab;
    label: string;
    icon: React.ReactNode;
    roles: ("developer" | "sir" | "tester")[];
  }[] = [
    {
      id: "feed",
      label: "Feed (24h)",
      icon: <Layers className="h-4 w-4" />,
      roles: ["developer", "sir", "tester"],
    },
    {
      id: "pending",
      label: role === "sir" ? "Given Work" : "Pending Work",
      icon: <Clock className="h-4 w-4" />,
      roles: ["developer", "sir", "tester"],
    },
    {
      id: "mine",
      label: "Mine",
      icon: <UserCheck className="h-4 w-4" />,
      roles: ["developer"],
    },
    {
      id: "requests",
      label: "Requests",
      icon: <Inbox className="h-4 w-4" />,
      roles: ["developer"],
    },
    {
      id: "review",
      label: role === "tester" ? "Pending to Test" : "Pending Reviews",
      icon: <ClipboardCheck className="h-4 w-4" />,
      roles: ["sir", "tester"],
    },
    {
      id: "queries",
      label: "Queries",
      icon: <HelpCircle className="h-4 w-4" />,
      roles: ["developer", "sir", "tester"],
    },
    {
      id: "done",
      label: "Completed",
      icon: <CheckCircle2 className="h-4 w-4" />,
      roles: ["developer", "sir", "tester"],
    },
    {
      id: "team",
      label: "Team & Roles",
      icon: <Users className="h-4 w-4" />,
      roles: ["sir"],
    },
  ];

  const tabs = allTabs.filter((t) => t.roles.includes(role));

  const userInitial = (session?.user?.name?.[0] || "U").toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3.5 py-4">
      <div className="flex flex-col gap-6">
        {/* Brand */}
        <div className="flex items-center justify-between px-1.5">
          <div className="flex items-center gap-2.5">
            <img
              src="/fintog-logo.png"
              alt="Fintog Issue Tracker"
              className="h-9 w-9 rounded-xl object-contain"
            />
            <div>
              <h1 className="text-sm font-bold text-slate-900">
                Fintog Issue Tracker
              </h1>
              <p className="text-[11px] text-slate-500">Visual Reel Tracker</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Company Switcher */}
        <button
          type="button"
          onClick={onChangeCompany}
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-indigo-300 hover:bg-indigo-50/50"
          title="Switch Company"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Company
            </p>
            <p className="truncate text-xs font-bold text-slate-900">
              {company.name}
            </p>
          </div>
          <span className="flex items-center gap-1 text-[11px] font-medium text-indigo-600">
            <ArrowLeft className="h-3 w-3" />
            All
          </span>
        </button>

        {/* Workspace Navigation */}
        <div className="flex flex-col gap-1">
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          {tabs.map((tab) => {
            const active = activeSection === tab.id;
            const count = counts[tab.id] ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onSelectSection(tab.id);
                  setMobileOpen(false);
                }}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={active ? "text-indigo-600" : "text-slate-400"}>
                    {tab.icon}
                  </span>
                  {tab.label}
                </span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      active
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Shortcuts */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-500">
          <p className="font-semibold text-slate-700">Shortcuts</p>
          <p className="mt-1">
            <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[10px] font-semibold text-slate-700">
              Alt+S
            </kbd>{" "}
            Full Screen
          </p>
          <p className="mt-1">
            <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[10px] font-semibold text-slate-700">
              Alt+A
            </kbd>{" "}
            Select Area
          </p>
        </div>
      </div>

      {/* User Footer */}
      {session?.user && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
              {userInitial}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {session.user.name}
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                {session.user.role}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          <img
            src="/fintog-logo.png"
            alt="Fintog Issue Tracker"
            className="h-8 w-8 rounded-lg object-contain"
          />
          <span className="text-sm font-bold text-slate-900">
            Fintog Issue Tracker
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white md:sticky md:top-0 md:block md:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
