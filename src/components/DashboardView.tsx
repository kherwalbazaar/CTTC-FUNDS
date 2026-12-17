"use client";

import type { ReactNode } from "react";
import {
  CYCLE_MONTHS,
  computeFundMetrics,
  formatINR,
  getCycleMonth,
  getMemberBillingForMonth,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";
import {
  GroupUsersIcon,
  LoanBagHandIcon,
  LoanWalletIcon,
  ReportsBarIcon,
  TransactionsIcon,
} from "./Icons";
import type { AppView } from "./Sidebar";

interface KpiCardProps {
  title: string;
  value: string;
  cardClass: string;
  headerClass: string;
  waveClass: string;
  titleClass: string;
  valueClass: string;
  icon: ReactNode;
}

function KpiCard({
  title,
  value,
  cardClass,
  headerClass,
  waveClass,
  titleClass,
  valueClass,
  icon,
}: KpiCardProps) {
  return (
    <div
      className={`min-w-0 rounded-lg sm:rounded-xl border shadow-xs overflow-hidden flex flex-col justify-between text-center ${cardClass}`}
    >
      <div
        className={`relative bg-gradient-to-b pt-1 pb-2 flex justify-center ${headerClass}`}
      >
        {icon}
        <svg
          className={`absolute bottom-0 inset-x-0 w-full h-1.5 fill-current ${waveClass}`}
          viewBox="0 0 100 16"
          preserveAspectRatio="none"
        >
          <path d="M0 6 Q 50 18 100 4 L 100 16 L 0 16 Z" />
        </svg>
      </div>
      <div className="px-0.5 sm:px-1.5 pb-1.5 pt-0.5">
        <div
          className={`text-[9px] sm:text-[11px] font-normal leading-tight truncate ${titleClass}`}
          title={title}
        >
          {title}
        </div>
        <div
          className={`text-[12px] sm:text-[16px] md:text-[18px] leading-tight mt-0.5 tabular-nums whitespace-nowrap ${valueClass}`}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

interface DashboardViewProps {
  members?: Member[];
  activeMonthIndex: number;
  transactions: Transaction[];
  loans: Loan[];
  onOpenMemberDetails: (memberId: number) => void;
  onNavigate: (view: AppView) => void;
  onAddMember?: () => void;
  onEditMember?: (memberId: number) => void;
}

export function DashboardView({
  members = [],
  activeMonthIndex,
  transactions,
  loans,
  onOpenMemberDetails,
  onNavigate,
  onAddMember,
  onEditMember,
}: DashboardViewProps) {
  const { isAdmin } = usePermissions();
  const activeMonth = getCycleMonth(activeMonthIndex);
  const metrics = computeFundMetrics(transactions, loans);
  const totalLoanAmount = loans.reduce((sum, l) => sum + l.principal, 0);
  const remainingBalance =
    metrics.totalCollectedShares + metrics.totalInterestEarned - totalLoanAmount;
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const totalMembers = sortedMembers.length;
  const monthlySharePool = sortedMembers.reduce((sum, m) => sum + m.amount, 0);

  const activeMonthSharesCollected = transactions
    .filter((t) => t.monthIndex === activeMonthIndex && t.shareAmount > 0)
    .reduce((sum, t) => sum + t.shareAmount, 0);

  const activeMonthInterestCollected = transactions
    .filter((t) => t.monthIndex === activeMonthIndex && t.interestAmount > 0)
    .reduce((sum, t) => sum + t.interestAmount, 0);

  const activeMonthTotalInflow =
    activeMonthSharesCollected + activeMonthInterestCollected;

  const completionPct =
    monthlySharePool > 0
      ? Math.min(100, Math.round((activeMonthSharesCollected / monthlySharePool) * 100))
      : 0;
  const isComplete = completionPct >= 100;

  const nextMonth =
    activeMonthIndex < CYCLE_MONTHS.length
      ? getCycleMonth(activeMonthIndex + 1)
      : null;
  const nextCollectionAmount = nextMonth
    ? sortedMembers.reduce(
        (sum, m) =>
          sum + getMemberBillingForMonth(m, nextMonth.index, loans).totalPayable,
        0
      )
    : 0;

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="w-full px-2 sm:px-5 py-2.5 sm:py-4 space-y-2.5 sm:space-y-3">
        {/* 4 Compact KPI Cards (always horizontal, fit to screen) */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
          <KpiCard
            title="Total Members"
            value={String(totalMembers)}
            cardClass="bg-[#e7f1ff] border-blue-300/80"
            headerClass="from-[#1976f2] to-[#0d5bd6]"
            waveClass="text-[#e7f1ff]"
            titleClass="text-[#0b2e7a]"
            valueClass="font-bold text-[#082563]"
            icon={<GroupUsersIcon className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />}
          />

          <KpiCard
            title="Total Collected"
            value={formatINR(metrics.totalCollectedShares)}
            cardClass="bg-[#fdebf4] border-pink-300/80"
            headerClass="from-[#f45ca8] to-[#db2777]"
            waveClass="text-[#fdebf4]"
            titleClass="text-[#7e1856]"
            valueClass="font-bold text-[#7e1856]"
            icon={
              <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 36 32" aria-hidden="true">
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

          <KpiCard
            title="Total Interest"
            value={formatINR(metrics.totalInterestEarned)}
            cardClass="bg-[#fff7ed] border-amber-300/80"
            headerClass="from-[#f59e0b] to-[#d97706]"
            waveClass="text-[#fff7ed]"
            titleClass="text-[#92400e]"
            valueClass="font-bold text-[#b45309]"
            icon={
              <svg
                className="w-4 h-4 sm:w-5 sm:h-5 text-white"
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

          <KpiCard
            title="Balance"
            value={formatINR(remainingBalance)}
            cardClass="bg-[#f3e8ff] border-purple-300/80"
            headerClass="from-[#8b5cf6] to-[#6d28d9]"
            waveClass="text-[#f3e8ff]"
            titleClass="text-[#5b21b6]"
            valueClass="font-bold text-[#6d28d9]"
            icon={
              <svg
                className="w-4 h-4 sm:w-5 sm:h-5 text-white"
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

        {/* 2 Secondary Status Cards */}
        <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5">
          <div className="rounded-xl bg-[#e7faed] border border-emerald-300/90 p-2 sm:p-2.5 shadow-xs flex items-center gap-2">
            <svg
              className="w-8 h-8 sm:w-9 sm:h-9 text-[#1b8a36] shrink-0"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <rect x="3" y="14" width="3.5" height="7" rx="1" />
              <rect x="8.5" y="10" width="3.5" height="11" rx="1" />
              <rect x="14" y="6" width="3.5" height="15" rx="1" />
              <path
                d="M4 11l7-5 4 3 5-5.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M16.5 3.5H20V7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] font-normal text-[#14532d] truncate">
                {activeMonth.short} Collection
              </div>
              <div className="text-[16px] sm:text-[18px] font-bold text-[#127a2a] leading-tight tabular-nums">
                {formatINR(activeMonthTotalInflow)}
              </div>
              <span
                className={`mt-0.5 inline-flex items-center gap-1 text-white text-[10px] font-normal px-2.5 py-0.5 rounded-full shadow-xs ${
                  isComplete ? "bg-[#16a34a]" : "bg-amber-500"
                }`}
              >
                <span>{isComplete ? "✓ Received" : "Pending"}</span>
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#fff7dc] border border-amber-300/90 p-2 sm:p-2.5 shadow-xs flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-white border border-amber-200 shadow-xs shrink-0 overflow-hidden flex flex-col">
              <div className="bg-[#ea580c] text-white text-[7.5px] font-normal text-center py-0.5 uppercase tracking-wider">
                Next
              </div>
              <div className="flex-1 grid grid-cols-3 gap-0.5 p-1 place-items-center">
                <span className="w-1 h-1 rounded-[1px] bg-amber-400" />
                <span className="w-1 h-1 rounded-[1px] bg-amber-400" />
                <span className="w-1 h-1 rounded-[1px] bg-amber-400" />
                <span className="w-1 h-1 rounded-[1px] bg-amber-500" />
                <span className="w-1 h-1 rounded-[1px] bg-amber-500" />
                <span className="w-1 h-1 rounded-[1px] bg-amber-500" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] font-normal text-[#78350f] truncate">
                Next Collection
              </div>
              <div className="text-[16px] sm:text-[18px] font-bold text-[#b45309] leading-tight whitespace-nowrap tabular-nums">
                {formatINR(nextCollectionAmount)}
              </div>
              <span className="mt-0.5 inline-flex items-center gap-1 bg-[#d97706] text-white text-[10px] font-normal px-2 py-0.5 rounded-full shadow-xs">
                <svg
                  className="w-2.5 h-2.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  viewBox="0 0 24 24"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" strokeLinecap="round" />
                </svg>
                <span>{nextMonth ? nextMonth.short : "Cycle End"}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Member List Card (Clicking any member opens Member Details) */}
        <section className="rounded-2xl bg-white border border-blue-300/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#1976f2] to-[#0e58cf] px-3.5 py-2.5 flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-2 min-w-0">
              <GroupUsersIcon className="w-6 h-5 fill-white shrink-0" />
              <h2 className="text-[14px] font-normal tracking-tight truncate">
                Member List ({totalMembers} Members)
              </h2>
            </div>
            {isAdmin && onAddMember && (
              <button
                type="button"
                onClick={onAddMember}
                className="rounded-full bg-white hover:bg-blue-50 text-[#0a2c7a] text-[10.5px] font-extrabold px-2.5 py-1 shadow-2xs transition cursor-pointer whitespace-nowrap shrink-0"
              >
                + Add
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-200/90 bg-white">
            {sortedMembers.map((m, idx) => {
              const billing = getMemberBillingForMonth(
                m,
                activeMonthIndex,
                loans
              );
              const totalLoanPrincipal = loans
                .filter(
                  (l) =>
                    l.memberId === m.id &&
                    (l.status === "Active" || l.status === "Settled")
                )
                .reduce((sum, l) => sum + l.principal, 0);
              const displayLoanAmount =
                billing.activeLoanPrincipalTotal > 0
                  ? billing.activeLoanPrincipalTotal
                  : totalLoanPrincipal;
              const isSettledLoan =
                billing.activeLoanPrincipalTotal === 0 && totalLoanPrincipal > 0;
              const showInlineEdit = isAdmin && Boolean(onEditMember);
              return (
                <div
                  key={m.id}
                  onClick={() => onOpenMemberDetails(m.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenMemberDetails(m.id);
                    }
                  }}
                  className={`w-full text-left grid ${
                    showInlineEdit
                      ? "grid-cols-[1fr_68px_84px_auto] sm:grid-cols-[1fr_96px_126px_auto]"
                      : "grid-cols-[1fr_72px_94px] sm:grid-cols-[1fr_96px_126px]"
                  } items-center gap-1.5 sm:gap-2 odd:bg-white even:bg-[#f6faff] hover:bg-blue-50/90 px-2.5 sm:px-4 py-2 transition cursor-pointer`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-xs sm:text-[13px] font-medium text-[#0a2c7a] tabular-nums shrink-0">
                      {idx + 1}.
                    </span>
                    <span
                      className="text-xs sm:text-[13px] font-semibold text-[#111827] truncate"
                      title={m.name}
                    >
                      {m.name}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="inline-block bg-[#d9e9ff] text-[#0c3582] text-xs font-bold px-2 py-0.5 rounded-md tabular-nums">
                      {formatINR(m.amount)}
                    </span>
                  </div>

                  <div className="text-right">
                    {displayLoanAmount > 0 ? (
                      <span
                        title={
                          isSettledLoan
                            ? `Loan Amount (Settled): ${formatINR(displayLoanAmount)}`
                            : `Active Loan: ${formatINR(displayLoanAmount)}`
                        }
                        aria-label={`Loan Amount ${formatINR(displayLoanAmount)}`}
                        className="inline-flex items-center gap-1 sm:gap-1.5 bg-amber-50 border border-amber-300 text-amber-800 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-xs whitespace-nowrap"
                      >
                        <LoanBagHandIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                        <span className="text-[11px] sm:text-xs font-black tracking-tight tabular-nums">
                          {formatINR(displayLoanAmount)}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  {showInlineEdit && onEditMember && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditMember(m.id);
                      }}
                      className="rounded-full border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-[#0c3582] cursor-pointer whitespace-nowrap"
                    >
                      Edit
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-[#dff7e7] border-t border-emerald-200 px-3.5 py-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[#15803d]">
              Monthly Share Pool
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-black italic text-[#0a2c7a]">
                Grand Total :
              </span>
              <span className="text-[19px] font-black text-[#127a2a] tabular-nums">
                {formatINR(monthlySharePool)}
              </span>
            </div>
          </div>
        </section>

        {/* Bottom 5 Quick Action Tiles */}
        <nav aria-label="Quick actions" className="grid grid-cols-5 gap-1.5 sm:gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={() => onNavigate("new-payment")}
            className="rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] text-white py-2 px-1 shadow-sm hover:brightness-105 active:scale-[0.98] transition flex flex-col items-center justify-center text-center cursor-pointer"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-white flex items-center justify-center font-black text-sm sm:text-base leading-none mb-1">
              ₹
            </div>
            <span className="text-[10px] sm:text-[11px] font-extrabold leading-tight">
              Fund
              <br />
              Collection
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("transactions")}
            className="rounded-xl bg-gradient-to-b from-[#22c55e] to-[#15803d] text-white py-2 px-1 shadow-sm hover:brightness-105 active:scale-[0.98] transition flex flex-col items-center justify-center text-center cursor-pointer"
          >
            <TransactionsIcon className="w-7 h-7 sm:w-8 sm:h-8 mb-1" />
            <span className="text-[10px] sm:text-[11px] font-extrabold leading-tight">
              View
              <br />
              Transactions
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("loan")}
            className="rounded-xl bg-gradient-to-b from-[#f59e0b] to-[#d97706] text-white py-2 px-1 shadow-sm hover:brightness-105 active:scale-[0.98] transition flex flex-col items-center justify-center text-center cursor-pointer"
          >
            <LoanWalletIcon className="w-7 h-7 sm:w-8 sm:h-8 mb-1" />
            <span className="text-[10px] sm:text-[11px] font-extrabold leading-tight">
              Loan
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("members")}
            className="rounded-xl bg-gradient-to-b from-[#8b5cf6] to-[#6d28d9] text-white py-2 px-1 shadow-sm hover:brightness-105 active:scale-[0.98] transition flex flex-col items-center justify-center text-center cursor-pointer"
          >
            <GroupUsersIcon className="w-7 h-7 sm:w-8 sm:h-8 mb-1 fill-current" />
            <span className="text-[10px] sm:text-[11px] font-extrabold leading-tight">
              Members
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("reports")}
            className="rounded-xl bg-gradient-to-b from-[#f45ca8] to-[#db2777] text-white py-2 px-1 shadow-sm hover:brightness-105 active:scale-[0.98] transition flex flex-col items-center justify-center text-center cursor-pointer"
          >
            <ReportsBarIcon className="w-7 h-7 sm:w-8 sm:h-8 mb-1 fill-current" />
            <span className="text-[10px] sm:text-[11px] font-extrabold leading-tight">
              Reports
            </span>
          </button>
        </nav>

        {/* Bottom Motto Strip */}
        <footer className="rounded-full bg-[#e2eeff] border border-blue-200 px-3 py-2 flex items-center justify-center gap-2 shadow-xs">
          <span className="h-[1.5px] flex-1 bg-blue-300 rounded-full" />
          <svg
            className="w-6 h-5 text-[#1447b8] fill-current shrink-0"
            viewBox="0 0 32 22"
            aria-hidden="true"
          >
            <path d="M2 11l6-5 6 4 6-4 10 5-5 5-4-2-4 3-5-2-4 2-6-4z" />
          </svg>
          <span className="text-[12.5px] font-black italic text-[#0c3582] whitespace-nowrap">
            Save Together &bull; Grow Together
          </span>
          <span className="h-[1.5px] flex-1 bg-blue-300 rounded-full" />
        </footer>
      </main>
    </div>
  );
}
