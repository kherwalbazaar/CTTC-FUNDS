"use client";

import { useState } from "react";
import { formatINR, type Transaction } from "@/data/members";

interface TransactionsViewProps {
  transactions: Transaction[];
  onNewPayment: () => void;
}

export function TransactionsView({
  transactions,
  onNewPayment,
}: TransactionsViewProps) {
  const [query, setQuery] = useState("");

  const filtered = transactions.filter((t) => {
    const q = query.trim().toLowerCase();
    return (
      t.memberName.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q) ||
      t.month.toLowerCase().includes(q) ||
      t.method.toLowerCase().includes(q)
    );
  });

  const totalInflow = filtered.reduce(
    (sum, t) => sum + (t.kind === "loan_issue" ? 0 : t.amount),
    0
  );

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-5xl mx-auto p-3 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <svg
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by member, TXN ID, month, or mode..."
              className="w-full bg-white text-slate-800 placeholder-slate-400 text-xs font-semibold pl-9 pr-3 py-2.5 rounded-full border border-blue-200 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>

          <button
            type="button"
            onClick={onNewPayment}
            className="bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold px-4 py-2.5 rounded-full shadow-sm transition cursor-pointer"
          >
            + New Payment
          </button>
        </div>

        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white grid grid-cols-[96px_1fr_76px_80px_74px] sm:grid-cols-[130px_1fr_110px_110px_96px] items-center px-3 sm:px-4 py-2.5 text-[10.5px] sm:text-xs font-extrabold">
            <div>TXN ID</div>
            <div>Member &amp; Month</div>
            <div className="text-center">Mode</div>
            <div className="text-right pr-2">Amount</div>
            <div className="text-center">Status</div>
          </div>

          <div className="divide-y divide-slate-200/90">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs font-bold text-slate-500">
                No matching transactions found.
              </div>
            ) : (
              filtered.map((t) => (
                <div
                  key={t.id}
                  className="grid grid-cols-[96px_1fr_76px_80px_74px] sm:grid-cols-[130px_1fr_110px_110px_96px] items-center px-3 sm:px-4 py-2 text-[11px] sm:text-xs odd:bg-white even:bg-[#f4f8ff]"
                >
                  <div className="font-bold text-[#0a2c7a] truncate tabular-nums">
                    {t.id}
                  </div>
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-slate-900 truncate">
                      {t.memberName}
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 truncate">
                      {t.month} &bull; {t.date}
                      {t.interestAmount > 0 &&
                        ` • incl. ${formatINR(t.interestAmount)} int`}
                    </div>
                  </div>
                  <div className="text-center font-semibold text-slate-700">
                    {t.method}
                  </div>
                  <div
                    className={`text-right pr-2 font-black tabular-nums ${
                      t.kind === "loan_issue"
                        ? "text-[#b45309]"
                        : "text-[#127a2a]"
                    }`}
                  >
                    {t.kind === "loan_issue" ? "-" : ""}
                    {formatINR(t.amount)}
                  </div>
                  <div className="flex justify-center">
                    <span
                      className={`inline-flex items-center gap-1 border text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        t.status === "Disbursed"
                          ? "bg-amber-100 text-amber-800 border-amber-300"
                          : "bg-[#dcfce7] text-[#15803d] border-emerald-300"
                      }`}
                    >
                      <span>{t.status === "Disbursed" ? "•" : "✓"}</span>
                      <span>{t.status}</span>
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-[#dff7e7] border-t border-emerald-200 px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs sm:text-sm font-black text-[#0a2c7a]">
              Total Receipts ({filtered.length} Transactions)
            </span>
            <span className="text-base sm:text-xl font-black text-[#127a2a] tabular-nums">
              {formatINR(totalInflow)}
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
