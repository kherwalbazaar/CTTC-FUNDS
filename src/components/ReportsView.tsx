"use client";

import {
  CYCLE_MONTHS,
  downloadMembersCSV,
  formatINR,
  formatReportMonthLabel,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import { FundLoanSummaryStrip } from "./FundLoanSummaryStrip";

interface ReportsViewProps {
  members?: Member[];
  activeMonthIndex: number;
  transactions: Transaction[];
  loans: Loan[];
}

export function ReportsView({
  members = [],
  activeMonthIndex,
  transactions,
  loans,
}: ReportsViewProps) {
  const monthlySharePool = members.reduce((sum, m) => sum + m.amount, 0);

  const collectedMonthsCount = CYCLE_MONTHS.filter((cm) =>
    transactions.some(
      (t) => t.monthIndex === cm.index && t.shareAmount > 0
    )
  ).length;
  const collectedMonthsLabel = String(collectedMonthsCount).padStart(2, "0");

  const tierMap = new Map<number, number>();
  for (const m of members) {
    tierMap.set(m.amount, (tierMap.get(m.amount) ?? 0) + 1);
  }
  const tiers = Array.from(tierMap.entries()).sort((a, b) => b[0] - a[0]);

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-5xl mx-auto p-3 sm:p-5 space-y-4">
        <FundLoanSummaryStrip transactions={transactions} loans={loans} />

        {/* Collected Months Summary Table */}
        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white px-4 py-2.5 flex items-center justify-between">
            <h2 className="text-sm font-extrabold">
              {collectedMonthsLabel}-Month Summary
            </h2>
            <button
              type="button"
              onClick={() => downloadMembersCSV(members, loans, activeMonthIndex)}
              className="bg-white hover:bg-blue-50 text-[#0b3c9c] text-[11px] font-black px-3 py-1 rounded-full transition cursor-pointer"
            >
              Export CSV
            </button>
          </div>

          <div className="bg-[#f3f8ff] border-b border-blue-100 grid grid-cols-5 gap-1.5 sm:gap-2 items-center px-2.5 sm:px-4 py-2 text-[11px] font-bold text-[#0a2c7a]">
            <div className="min-w-0 text-left truncate">Month</div>
            <div className="min-w-0 text-right truncate">Shares</div>
            <div className="min-w-0 text-right truncate">Interest</div>
            <div className="min-w-0 text-right truncate">Total</div>
            <div className="min-w-0 text-center truncate">Status</div>
          </div>

          <div className="divide-y divide-slate-200/90">
            {CYCLE_MONTHS.map((cm) => {
              const mTx = transactions.filter((t) => t.monthIndex === cm.index);
              const shares = mTx.reduce((s, t) => s + t.shareAmount, 0);
              const interest = mTx.reduce((s, t) => s + t.interestAmount, 0);
              const total = shares + interest;
              const isPaid = monthlySharePool > 0 && shares >= monthlySharePool;
              const isPartial = !isPaid && shares > 0;
              const rowBgClass = isPaid
                ? "bg-emerald-50/80"
                : isPartial
                  ? "bg-yellow-50/90"
                  : "bg-red-50/75";

              return (
                <div
                  key={cm.code}
                  className={`grid grid-cols-5 gap-1.5 sm:gap-2 items-center px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs ${rowBgClass}`}
                >
                  <div className="min-w-0 font-bold text-[#0a2c7a] text-left">
                    <span className="truncate block sm:inline">
                      {formatReportMonthLabel(cm.short)}
                    </span>
                    {cm.index === 12 && (
                      <span className="block sm:inline sm:ml-1.5 text-[9.5px] sm:text-[10px] font-semibold text-red-600 truncate">
                        (Final Clearance)
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 text-right font-bold text-slate-800 tabular-nums truncate">
                    {formatINR(shares)}
                  </div>
                  <div className="min-w-0 text-right font-bold text-amber-700 tabular-nums truncate">
                    {formatINR(interest)}
                  </div>
                  <div className="min-w-0 text-right font-black text-[#127a2a] tabular-nums truncate">
                    {formatINR(total)}
                  </div>
                  <div className="min-w-0 flex justify-center">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        isPaid
                          ? "bg-[#dcfce7] text-[#15803d] border-emerald-300"
                          : isPartial
                            ? "bg-yellow-100 text-amber-800 border-amber-300"
                            : "bg-red-100 text-red-700 border-red-300"
                      }`}
                    >
                      {isPaid ? "✓ Paid" : isPartial ? "Partial" : "Upcoming"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Contribution Tier Breakdown */}
        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white px-4 py-2.5">
            <h2 className="text-sm font-extrabold">
              Contribution Tier Breakdown
            </h2>
          </div>

          <div className="p-4 space-y-3">
            {tiers.map(([tierAmount, count]) => {
              const subtotal = tierAmount * count;
              const pct =
                monthlySharePool > 0
                  ? Math.round((subtotal / monthlySharePool) * 100)
                  : 0;
              return (
                <div key={tierAmount} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                    <span>
                      <strong className="font-extrabold">
                        {formatINR(tierAmount)}
                      </strong>{" "}
                      Share &times; {count}{" "}
                      {count === 1 ? "member" : "members"}
                    </span>
                    <span className="text-[#127a2a] tabular-nums">
                      <strong className="font-extrabold">
                        {formatINR(subtotal)}
                      </strong>{" "}
                      ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-blue-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#1e73f0] to-[#22c55e]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
