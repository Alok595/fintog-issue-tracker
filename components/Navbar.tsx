"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Copy,
  HelpCircle,
  Inbox,
  Layers,
  LogOut,
  MonitorPlay,
  UserCheck,
  X,
} from "lucide-react";
import type { SectionTab } from "@/lib/types";

interface NavbarProps {
  activeSection: SectionTab;
  onSelectSection: (section: SectionTab) => void;
  counts: Record<SectionTab, number>;
}

export function Navbar({
  activeSection,
  onSelectSection,
  counts,
}: NavbarProps) {
  const { data: session } = useSession();
  const [showEmbed, setShowEmbed] = useState(false);
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3000";
  const scriptSnippet = `<script src="${origin}/widget.js" defer></script>`;

  const tabs: {
    id: SectionTab;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: "feed", label: "Feed", icon: <Layers className="h-4 w-4" /> },
    { id: "mine", label: "Mine", icon: <UserCheck className="h-4 w-4" /> },
    { id: "requests", label: "Requests", icon: <Inbox className="h-4 w-4" /> },
    { id: "queries", label: "Queries", icon: <HelpCircle className="h-4 w-4" /> },
    {
      id: "review",
      label: "For Review",
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    { id: "done", label: "Done", icon: <CheckCircle2 className="h-4 w-4" /> },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm">
              M
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900">ManageTWP</h1>
              <p className="text-[11px] text-slate-500">
                Visual Reel Bug Tracker
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
            {tabs.map((tab) => {
              const active = activeSection === tab.id;
              const count = counts[tab.id] ?? 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectSection(tab.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        active
                          ? "bg-indigo-50 text-indigo-700"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowEmbed(true)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
              title="Enable Floating Widget on any external website"
            >
              <Code2 className="h-3.5 w-3.5 text-emerald-600" />
              <span className="hidden md:inline">Embed Widget</span>
            </button>

            <Link
              href="/demo"
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
              title="Open Demo Page to test Screenshot Capture"
            >
              <MonitorPlay className="h-3.5 w-3.5 text-indigo-600" />
              <span className="hidden md:inline">Demo Page</span>
            </Link>

            {session?.user && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1">
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-900">
                    {session.user.name}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                    {session.user.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {showEmbed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="flex w-full max-w-lg flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Enable Floating Widget on Any Website
              </h2>
              <button
                type="button"
                onClick={() => setShowEmbed(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Paste this single script tag before <code>&lt;/body&gt;</code> on
              any page or external website to enable the floating camera button:
            </p>
            <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-indigo-700">
              {scriptSnippet}
            </pre>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(scriptSnippet);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="flex items-center justify-center gap-1.5 self-end rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Script Tag
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
