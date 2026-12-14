"use client";

import {
  CYCLE_MONTHS,
  computeFundMetrics,
  downloadMembersCSV,
  formatINR,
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
  const metrics = computeFundMetrics(transactions, loans);
  const memberCount = members.length;
  const monthlySharePool = members.reduce((sum, m) => sum + m.amount, 0);

  const tierMap = new Map<number, number>();
  for (const m of members) {
    tierMap.set(m.amount, (tierMap.get(m.amount) ?? 0) + 1);
  }
  const tiers = Array.from(tierMap.entries()).sort((a, b) => b[0] - a[0]);

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-5xl mx-auto p-3 sm:p-5 space-y-4">
        <FundLoanSummaryStrip transactions={transactions} loans={loans} />

        {/* Top Pool & Interest Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white border border-blue-200 p-4 shadow-sm">
            <div className="text-xs font-bold text-[#0b2e7a]">
              Total Collected Shares
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#082563] mt-1 tabular-nums">
              {formatINR(metrics.totalCollectedShares)}
            </div>
            <div className="text-[11px] font-medium text-slate-500 mt-1">
              {memberCount} members &bull; {formatINR(monthlySharePool)}/mo
            </div>
          </div>

          <div className="rounded-2xl bg-[#f3e8ff] border border-purple-300 p-4 shadow-sm">
            <div className="text-xs font-bold text-[#5b21b6]">
              Interest Pool (1%/mo)
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#6d28d9] mt-1 tabular-nums">
              {formatINR(metrics.totalInterestEarned)}
            </div>
            <div className="text-[11px] font-medium text-[#5b21b6] mt-1">
              Cumulative loan interest earned
            </div>
          </div>

          <div className="rounded-2xl bg-[#fff7dc] border border-amber-300 p-4 shadow-sm">
            <div className="text-xs font-bold text-[#78350f]">
              Active Loans Out
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#b45309] mt-1 tabular-nums">
              {formatINR(metrics.activeUnpaidLoansTotal)}
            </div>
            <div className="text-[11px] font-medium text-[#78350f] mt-1">
              {metrics.activeBorrowersCount} active borrower(s)
            </div>
          </div>

          <div className="rounded-2xl bg-[#e7faed] border border-emerald-300 p-4 shadow-sm">
            <div className="text-xs font-bold text-[#146c2e]">
              Available Fund Cash
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#127a2a] mt-1 tabular-nums">
              {formatINR(metrics.availableCashBalance)}
            </div>
            <div className="text-[11px] font-medium text-[#15803d] mt-1">
              Ready for new loans or payout
            </div>
          </div>
        </div>

        {/* 12-Month Summary Table (Oct 2026 - Sep 2027) */}
        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white px-4 py-2.5 flex items-center justify-between">
            <h2 className="text-sm font-extrabold">
              12-Month Summary (Oct 2026 &ndash; Sep 2027)
            </h2>
            <button
              type="button"
              onClick={() => downloadMembersCSV(undefined, loans, activeMonthIndex)}
              className="bg-white hover:bg-blue-50 text-[#0b3c9c] text-[11px] font-black px-3 py-1 rounded-full transition cursor-pointer"
            >
              Export CSV
            </button>
          </div>

          <div className="bg-[#f3f8ff] border-b border-blue-100 grid grid-cols-[1fr_82px_74px_86px_74px] sm:grid-cols-[1fr_120px_110px_120px_100px] px-3 sm:px-4 py-2 text-[11px] font-bold text-[#0a2c7a]">
            <div>Month</div>
            <div className="text-right">Shares</div>
            <div className="text-right">Interest</div>
            <div className="text-right">Total</div>
            <div className="text-center">Status</div>
          </div>

          <div className="divide-y divide-slate-200/90">
            {CYCLE_MONTHS.map((cm) => {
              const mTx = transactions.filter((t) => t.monthIndex === cm.index);
              const shares = mTx.reduce((s, t) => s + t.shareAmount, 0);
              const interest = mTx.reduce((s, t) => s + t.interestAmount, 0);
              const total = shares + interest;
              const isPaid = shares >= monthlySharePool;

              return (
                <div
                  key={cm.code}
                  className={`grid grid-cols-[1fr_82px_74px_86px_74px] sm:grid-cols-[1fr_120px_110px_120px_100px] items-center px-3 sm:px-4 py-2 text-[11px] sm:text-xs ${
                    cm.index === activeMonthIndex
                      ? "bg-blue-50/90"
                      : "odd:bg-white even:bg-[#f8fbff]"
                  }`}
                >
                  <div className="font-bold text-[#0a2c7a] truncate">
                    {cm.index}. {cm.full}
                    {cm.index === 12 && (
                      <span className="ml-1.5 text-[10px] font-semibold text-red-600">
                        (Final Clearance)
                      </span>
                    )}
                  </div>
                  <div className="text-right font-bold text-slate-800 tabular-nums">
                    {formatINR(shares)}
                  </div>
                  <div className="text-right font-bold text-amber-700 tabular-nums">
                    {formatINR(interest)}
                  </div>
                  <div className="text-right font-black text-[#127a2a] tabular-nums">
                    {formatINR(total)}
                  </div>
                  <div className="flex justify-center">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        isPaid
                          ? "bg-[#dcfce7] text-[#15803d] border-emerald-300"
                          : shares > 0
                            ? "bg-blue-100 text-blue-800 border-blue-300"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {isPaid ? "✓ Paid" : shares > 0 ? "Partial" : "Upcoming"}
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
