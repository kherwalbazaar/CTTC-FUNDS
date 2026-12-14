"use client";

import { useMemo, useState } from "react";
import {
  CYCLE_MONTHS,
  formatINR,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import { FundLoanSummaryStrip } from "./FundLoanSummaryStrip";

interface PublicFundCollectionViewProps {
  members: Member[];
  loans: Loan[];
  transactions: Transaction[];
  onSelectMember: (memberId: number) => void;
}

export function PublicFundCollectionView({
  members,
  loans,
  transactions,
  onSelectMember,
}: PublicFundCollectionViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [monthFilter, setMonthFilter] = useState<number>(0);

  const collectionHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((t) => t.kind === "share")
      .filter((t) => monthFilter === 0 || t.monthIndex === monthFilter)
      .filter(
        (t) =>
          !q ||
          t.memberName.toLowerCase().includes(q) ||
          t.month.toLowerCase().includes(q) ||
          t.method.toLowerCase().includes(q)
      );
  }, [transactions, searchQuery, monthFilter]);

  const totalCollectedPool = transactions
    .filter((t) => t.kind === "share")
    .reduce((sum, t) => sum + t.shareAmount, 0);

  const monthlyTargetPool = members.reduce((sum, m) => sum + m.amount, 0);

  return (
    <div className="w-full bg-[#eef5ff] md:bg-slate-50">
      <main className="max-w-6xl mx-auto p-3 sm:p-5 lg:p-6 space-y-5">
        <FundLoanSummaryStrip transactions={transactions} loans={loans} />

        {/* Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">
              Total Main Collection
            </div>
            <div className="text-xl font-bold text-[#0a2c7a] mt-1 tabular-nums">
              {formatINR(totalCollectedPool)}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">
              Monthly Share Pool Target
            </div>
            <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
              {formatINR(monthlyTargetPool)}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500">
              Recorded Share Receipts
            </div>
            <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
              {collectionHistory.length}
            </div>
          </div>
        </div>

        {/* Search & Month Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search member, month, or payment mode..."
              className="w-full bg-white text-slate-800 placeholder-slate-400 text-xs font-semibold px-3.5 py-2.5 rounded-lg border border-slate-200 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            aria-label="Filter by cycle month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value={0}>All Months</option>
            {CYCLE_MONTHS.map((cm) => (
              <option key={cm.index} value={cm.index}>
                {cm.short}
              </option>
            ))}
          </select>
        </div>

        {/* Read-Only Collection History */}
        <section className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white px-4 py-2.5 flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-bold">
              Fund Collection Records (Read-Only)
            </h2>
            <span className="text-[11px] font-medium text-blue-100">
              {collectionHistory.length} records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5">Member</th>
                  <th className="px-4 py-2.5">Month</th>
                  <th className="px-4 py-2.5 text-right">Share</th>
                  <th className="px-4 py-2.5 text-right">Interest</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-center">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {collectionHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-slate-500 font-medium"
                    >
                      No collection records match your filter.
                    </td>
                  </tr>
                ) : (
                  collectionHistory.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => onSelectMember(t.memberId)}
                      className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {t.memberName}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {t.month}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                        {formatINR(t.shareAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                        {t.interestAmount > 0 ? formatINR(t.interestAmount) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatINR(t.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-center text-slate-600 whitespace-nowrap">
                        {t.method}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
