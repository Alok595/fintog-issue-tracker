"use client";

import Link from "next/link";
import { ArrowLeft, Bug, CheckCircle2, AlertTriangle } from "lucide-react";

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-slate-50 px-6 py-10 text-slate-900">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Reel Dashboard
          </Link>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
            Widget Test Playground
          </span>
        </div>

        <h1 className="text-2xl font-bold text-slate-900">
          Sample App Page (Test Screenshot Capture)
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Click the floating <strong>Report Issue</strong> camera button at the
          bottom-right (or press <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-semibold">Alt + S</kbd> / <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-semibold">Alt + A</kbd>), highlight any card below, and submit it to your Reel Dashboard.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">
              Checkout Button
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Sample UI card to test highlighting alignment issues.
            </p>
            <button
              type="button"
              className="mt-4 w-full rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white"
            >
              Pay Now
            </button>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <AlertTriangle className="h-6 w-6 text-amber-600" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">
              Broken Discount Tag
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Example bug: discount shows -150% instead of 15%.
            </p>
            <span className="mt-4 inline-block rounded-lg bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
              -150% OFF
            </span>
          </div>

          <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
            <Bug className="h-6 w-6 text-rose-600" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">
              Form Validation
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Example bug: submit button stays disabled after typing email.
            </p>
            <input
              type="text"
              readOnly
              value="user@example.com"
              className="mt-4 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
