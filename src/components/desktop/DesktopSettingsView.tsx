"use client";

import { useState } from "react";
import { usePermissions } from "@/lib/permissions";

export function DesktopSettingsView() {
  const { role, isAdmin, openAdminAuthorization, lockAdminMode } =
    usePermissions();
  const [dueReminders, setDueReminders] = useState(true);
  const [autoReceipts, setAutoReceipts] = useState(true);

  return (
    <div className="p-5 lg:p-6 space-y-5 max-w-5xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
            <h2 className="text-sm font-bold text-slate-900">
              Group Configuration
            </h2>
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-slate-900">Group Name</div>
                <div className="text-xs text-slate-500">
                  Displayed across reports and ledgers
                </div>
              </div>
              <span className="font-semibold text-blue-700">CTTC FUNDS</span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-slate-900">
                  12-Month Fund Cycle
                </div>
                <div className="text-xs text-slate-500">
                  All active loans settle by Month 12 (Sep 2027)
                </div>
              </div>
              <span className="rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-semibold text-blue-700">
                Oct 2026 &ndash; Sep 2027
              </span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-slate-900">
                  Loan Interest Rate
                </div>
                <div className="text-xs text-slate-500">
                  Flat monthly interest starting M + 1 until settled
                </div>
              </div>
              <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                1% / month
              </span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-slate-900">Currency</div>
                <div className="text-xs text-slate-500">
                  Default share &amp; transaction formatting
                </div>
              </div>
              <span className="font-semibold text-slate-700">INR (₹)</span>
            </div>
          </div>
        </section>

        <div className="space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
              <h2 className="text-sm font-bold text-slate-900">
                Access &amp; Security
              </h2>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Current Session Role: {role}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {isAdmin
                      ? "Administrator write access is active for this session."
                      : "Public read-only access. PIN required for write actions."}
                  </div>
                </div>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={lockAdminMode}
                    className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Lock Admin Mode
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={openAdminAuthorization}
                    className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Unlock Admin Access
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
              <h2 className="text-sm font-bold text-slate-900">
                Notifications &amp; Alerts
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              <label className="px-5 py-3.5 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Due Date Reminders
                  </div>
                  <div className="text-xs text-slate-500">
                    Show alerts for pending monthly collections
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={dueReminders}
                  onChange={(e) => setDueReminders(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>
              <label className="px-5 py-3.5 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Auto Receipt Confirmation
                  </div>
                  <div className="text-xs text-slate-500">
                    Mark verified member contributions immediately upon save
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoReceipts}
                  onChange={(e) => setAutoReceipts(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
