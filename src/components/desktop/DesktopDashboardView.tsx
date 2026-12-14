"use client";

import type { ReactNode } from "react";
import {
  formatINR,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import {
  buildLoanDistributionSummary,
  buildMonthlyCollectionSeries,
} from "@/lib/analytics";
import { usePermissions } from "@/lib/permissions";
import { GroupUsersIcon } from "@/components/Icons";
import type { AppView } from "@/components/Sidebar";
import {
  CollectionSplitDonut,
  LoanDistributionCard,
  MonthlyCollectionChart,
} from "./DesktopCharts";

interface DesktopKpiCardProps {
  title: string;
  value: string;
  cardClass: string;
  headerClass: string;
  waveClass: string;
  titleClass: string;
  valueClass: string;
  icon: ReactNode;
}

function DesktopKpiCard({
  title,
  value,
  cardClass,
  headerClass,
  waveClass,
  titleClass,
  valueClass,
  icon,
}: DesktopKpiCardProps) {
  return (
    <div
      className={`min-w-0 rounded-xl border shadow-xs overflow-hidden flex flex-col justify-between text-center ${cardClass}`}
    >
      <div
        className={`relative bg-gradient-to-b pt-2.5 pb-4 flex justify-center ${headerClass}`}
      >
        {icon}
        <svg
          className={`absolute bottom-0 inset-x-0 w-full h-2.5 fill-current ${waveClass}`}
          viewBox="0 0 100 16"
          preserveAspectRatio="none"
        >
          <path d="M0 6 Q 50 18 100 4 L 100 16 L 0 16 Z" />
        </svg>
      </div>
      <div className="px-2.5 pb-3 pt-1">
        <div
          className={`text-xs lg:text-sm font-medium leading-tight truncate ${titleClass}`}
          title={title}
        >
          {title}
        </div>
        <div
          className={`text-lg lg:text-xl xl:text-2xl leading-tight mt-1 tabular-nums whitespace-nowrap ${valueClass}`}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

interface DesktopDashboardViewProps {
  members: Member[];
  loans: Loan[];
  transactions: Transaction[];
  onNavigate: (view: AppView) => void;
  onOpenMemberDetails: (memberId: number) => void;
}

export function DesktopDashboardView({
  members,
  loans,
  transactions,
  onNavigate,
  onOpenMemberDetails,
}: DesktopDashboardViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const summary = buildLoanDistributionSummary(transactions, loans);
  const monthlySeries = buildMonthlyCollectionSeries(members, transactions);
  const recentTransactions = transactions.slice(0, 6);
  const remainingBalance =
    summary.totalFundCollection - summary.totalLoansIssuedPrincipal;

  return (
    <div className="p-5 lg:p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* 4 KPI Cards (Same Details & Colors as Mobile Version, 1 Horizontal Row) */}
      <section aria-label="Key Financial Metrics">
        <div className="grid grid-cols-4 gap-3 lg:gap-4">
          <DesktopKpiCard
            title="Total Members"
            value={String(members.length)}
            cardClass="bg-[#e7f1ff] border-blue-300/80"
            headerClass="from-[#1976f2] to-[#0d5bd6]"
            waveClass="text-[#e7f1ff]"
            titleClass="text-[#0b2e7a]"
            valueClass="font-bold text-[#082563]"
            icon={<GroupUsersIcon className="w-6 h-6 fill-white" />}
          />

          <DesktopKpiCard
            title="Total Collected"
            value={formatINR(summary.totalCollectedShares)}
            cardClass="bg-[#fdebf4] border-pink-300/80"
            headerClass="from-[#f45ca8] to-[#db2777]"
            waveClass="text-[#fdebf4]"
            titleClass="text-[#7e1856]"
            valueClass="font-bold text-[#7e1856]"
            icon={
              <svg className="w-6 h-6" viewBox="0 0 36 32" aria-hidden="true">
                <circle
                  cx="21"
                  cy="8.5"
                  r="5.5"
                  fill="#facc15"
                  stroke="#fef08a"
                  strokeWidth="1"
                />
                <text
                  x="21"
                  y="11.5"
                  textAnchor="middle"
                  fill="#854d0e"
                  fontSize="8"
                  fontWeight="900"
                >
                  ₹
                </text>
                <path
                  d="M5 19h8l8 2.5c1.5.5 2 2.2.7 3.2L15 29H5V19z"
                  fill="#ffffff"
                />
              </svg>
            }
          />

          <DesktopKpiCard
            title="Total Interest"
            value={formatINR(summary.totalInterestEarned)}
            cardClass="bg-[#fff7ed] border-amber-300/80"
            headerClass="from-[#f59e0b] to-[#d97706]"
            waveClass="text-[#fff7ed]"
            titleClass="text-[#92400e]"
            valueClass="font-bold text-[#b45309]"
            icon={
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M9 15l6-6" strokeLinecap="round" />
                <circle cx="9.5" cy="9.5" r="1" fill="currentColor" />
                <circle cx="14.5" cy="14.5" r="1" fill="currentColor" />
              </svg>
            }
          />

          <DesktopKpiCard
            title="Balance"
            value={formatINR(remainingBalance)}
            cardClass="bg-[#f3e8ff] border-purple-300/80"
            headerClass="from-[#8b5cf6] to-[#6d28d9]"
            waveClass="text-[#f3e8ff]"
            titleClass="text-[#5b21b6]"
            valueClass="font-bold text-[#6d28d9]"
            icon={
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <rect x="3" y="6" width="18" height="13" rx="2.5" />
                <path d="M15 12h6v3h-6a1.5 1.5 0 0 1 0-3z" fill="currentColor" />
              </svg>
            }
          />
        </div>
      </section>

      {/* Primary Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8">
          <MonthlyCollectionChart series={monthlySeries} />
        </div>
        <div className="xl:col-span-4">
          <CollectionSplitDonut
            totalShares={summary.totalCollectedShares}
            totalInterest={summary.totalInterestEarned}
          />
        </div>
      </section>

      {/* Secondary Row: Loan Distribution & Recent Activity */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5">
          <LoanDistributionCard
            loans={loans}
            availableCashBalance={summary.availableCashBalance}
            activeUnpaidLoansTotal={summary.activeUnpaidLoansTotal}
            settledPrincipalTotal={summary.settledPrincipalTotal}
          />
        </div>

        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Recent Transactions
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Latest share deposits, interest receipts, and loan activity
              </p>
            </div>
            <div className="flex items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => requireAdmin(() => onNavigate("new-payment"))}
                  className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3 py-1.5 transition cursor-pointer"
                >
                  + Record Collection
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate("transactions")}
                className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-1.5 transition cursor-pointer"
              >
                View All
              </button>
            </div>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No transactions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto flex-1">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-2.5">TXN ID</th>
                    <th className="px-4 py-2.5">Member</th>
                    <th className="px-4 py-2.5">Month</th>
                    <th className="px-4 py-2.5">Mode</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {recentTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      onClick={() => onOpenMemberDetails(tx.memberId)}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-2.5 font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                        {tx.id}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 truncate max-w-[180px]">
                        {tx.memberName}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {tx.month}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {tx.method}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                          tx.kind === "loan_issue"
                            ? "text-slate-800"
                            : "text-emerald-700"
                        }`}
                      >
                        {tx.kind === "loan_issue" ? "-" : ""}
                        {formatINR(tx.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                            tx.status === "Disbursed"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
