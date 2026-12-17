"use client";

import { useState } from "react";
import {
  computeFundMetrics,
  formatINR,
  sortLoansRecentFirst,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";
import { FundLoanSummaryStrip } from "./FundLoanSummaryStrip";
import { LoanRowList } from "./LoanRowList";

interface LoanViewProps {
  members?: Member[];
  activeMonthIndex: number;
  loans: Loan[];
  transactions: Transaction[];
  onRequestCreateLoan: () => void;
  onRecordLoanMonthlyPayment?: (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => void;
  onSettleLoan?: (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => void;
  onUpdateLoan?: (payload: {
    loanId: string;
    principal: number;
    issueMonthIndex?: number;
    method: PaymentMethod;
    note: string;
  }) => void;
  onDeleteLoan?: (loanId: string) => void;
  onApproveLoan?: (loanId: string) => void;
  onRejectLoan?: (loanId: string) => void;
}

export function LoanView({
  members = [],
  activeMonthIndex,
  loans,
  transactions,
  onRequestCreateLoan,
  onRecordLoanMonthlyPayment,
  onSettleLoan,
  onUpdateLoan,
  onDeleteLoan,
  onApproveLoan,
  onRejectLoan,
}: LoanViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const metrics = computeFundMetrics(transactions, loans);
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const [filterTab, setFilterTab] = useState<"Active" | "Settled" | "All">("All");

  const filteredLoans = sortLoansRecentFirst(
    loans.filter((l) => {
      if (filterTab === "All") return true;
      return l.status === filterTab;
    })
  );

  const activeCount = loans.filter((l) => l.status === "Active").length;
  const settledCount = loans.filter((l) => l.status === "Settled").length;
  const totalLoanAmount = loans.reduce((sum, l) => sum + l.principal, 0);
  const availableCash =
    metrics.totalCollectedShares + metrics.totalInterestEarned - totalLoanAmount;

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-6xl mx-auto p-3 sm:p-5 space-y-4">
        {/* Top Loan Summary Strip (3 Horizontal Compact Cards) */}
        <FundLoanSummaryStrip transactions={transactions} loans={loans} />

        {/* Controls Bar: Animated Sliding Filter Tabs + Admin Create Loan */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {(() => {
            const tabs = [
              { id: "All" as const, label: `All (${loans.length})` },
              {
                id: "Settled" as const,
                label: `Settled Loans (${settledCount})`,
              },
              { id: "Active" as const, label: `Active Loans (${activeCount})` },
            ];
            const activeIndex = Math.max(
              0,
              tabs.findIndex((t) => t.id === filterTab)
            );
            return (
              <div className="relative grid grid-cols-3 flex-1 min-w-[260px] max-w-md rounded-full bg-white border border-blue-200 p-1 shadow-2xs">
                <span
                  aria-hidden="true"
                  className="absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-gradient-to-b from-[#1e73f0] to-[#0846b8] shadow-xs transition-transform duration-500 ease-in-out"
                  style={{ transform: `translateX(${activeIndex * 100}%)` }}
                />
                {tabs.map((tab) => {
                  const active = filterTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id)}
                      className={`relative z-10 px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold text-center whitespace-nowrap transition-colors duration-500 cursor-pointer ${
                        active
                          ? "text-white"
                          : "text-[#0a2c7a] hover:text-[#1e73f0]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            );
          })()}

          {isAdmin && (
            <button
              type="button"
              onClick={() => requireAdmin(onRequestCreateLoan)}
              className="shrink-0 bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold px-3.5 py-2 rounded-full shadow-sm transition cursor-pointer whitespace-nowrap"
            >
              + Create Loan
            </button>
          )}
        </div>

        {/* Loans List */}
        {filteredLoans.length === 0 ? (
          <div className="rounded-2xl bg-white border border-blue-200/90 p-8 text-center shadow-sm space-y-3">
            <div className="text-sm font-bold text-[#0a2c7a]">
              No {filterTab === "All" ? "" : filterTab.toLowerCase()} loans yet
            </div>
            <p className="text-xs font-medium text-slate-500 max-w-md mx-auto">
              Issue a loan from Available Fund Cash (
              <strong className="text-[#127a2a] tabular-nums">
                {formatINR(availableCash)}
              </strong>
              ). A flat 1% monthly interest applies starting the very next month
              until settled (by Sep 2027).
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={onRequestCreateLoan}
                className="bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold px-4 py-2 rounded-full shadow-sm cursor-pointer"
              >
                + Create First Loan
              </button>
            )}
          </div>
        ) : (
          <section
            aria-label="Loan Members List"
            className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden"
          >
            <LoanRowList
              loans={filteredLoans}
              members={sortedMembers}
              transactions={transactions}
              activeMonthIndex={activeMonthIndex}
              availableCashBalance={metrics.availableCashBalance}
              onRecordLoanMonthlyPayment={onRecordLoanMonthlyPayment}
              onSettleLoan={onSettleLoan}
              onUpdateLoan={onUpdateLoan}
              onDeleteLoan={onDeleteLoan}
              onApproveLoan={onApproveLoan}
              onRejectLoan={onRejectLoan}
            />
          </section>
        )}
      </main>
    </div>
  );
}
