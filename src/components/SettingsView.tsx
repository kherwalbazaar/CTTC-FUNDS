"use client";

import { useState } from "react";

export function SettingsView() {
  const [dueReminders, setDueReminders] = useState(true);
  const [autoReceipts, setAutoReceipts] = useState(true);

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-3xl mx-auto p-3 sm:p-6 space-y-4">
        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white px-4 py-2.5">
            <h2 className="text-sm font-normal">Group Configuration</h2>
          </div>

          <div className="divide-y divide-slate-200/80 text-sm">
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <div className="font-normal text-slate-900">Group Name</div>
                <div className="text-xs font-light text-slate-500">
                  Displayed across dashboard &amp; exports
                </div>
              </div>
              <span className="font-light italic text-[#0a2c7a]">Our Group</span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-slate-900">
                  12-Month Fund Cycle
                </div>
                <div className="text-xs font-medium text-slate-500">
                  All active loans settle on or before Month 12 (Sep 2027)
                </div>
              </div>
              <span className="bg-[#d9e9ff] text-[#0c3582] text-xs font-bold px-3 py-1 rounded-full">
                Oct 2026 &ndash; Sep 2027
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-slate-900">Loan Interest Rate</div>
                <div className="text-xs font-medium text-slate-500">
                  Flat monthly interest starting M + 1 until settled
                </div>
              </div>
              <span className="bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold px-3 py-1 rounded-full">
                1% / month
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <div className="font-normal text-slate-900">Currency</div>
                <div className="text-xs font-light text-slate-500">
                  Default share &amp; transaction formatting
                </div>
              </div>
              <span className="font-light text-[#127a2a]">INR (₹)</span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#22d3ee] to-[#0891b2] text-white px-4 py-2.5">
            <h2 className="text-sm font-normal">Notifications &amp; Alerts</h2>
          </div>

          <div className="divide-y divide-slate-200/80">
            <label className="px-4 py-3 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-normal text-slate-900">
                  Due Date Reminders
                </div>
                <div className="text-xs font-light text-slate-500">
                  Show countdown alerts before monthly due date
                </div>
              </div>
              <input
                type="checkbox"
                checked={dueReminders}
                onChange={(e) => setDueReminders(e.target.checked)}
                className="w-5 h-5 accent-[#1e73f0] cursor-pointer"
              />
            </label>

            <label className="px-4 py-3 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-normal text-slate-900">
                  Auto Receipt Confirmation
                </div>
                <div className="text-xs font-light text-slate-500">
                  Mark member payments as verified immediately upon entry
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoReceipts}
                onChange={(e) => setAutoReceipts(e.target.checked)}
                className="w-5 h-5 accent-[#1e73f0] cursor-pointer"
              />
            </label>
          </div>
        </section>
      </main>
    </div>
  );
}
