"use client";

import { useState } from "react";
import {
  computeFundMetrics,
  formatINR,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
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
    method: PaymentMethod;
    note: string;
  }) => void;
  onDeleteLoan?: (loanId: string) => void;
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
}: LoanViewProps) {
  const metrics = computeFundMetrics(transactions, loans);
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const [filterTab, setFilterTab] = useState<"Active" | "Settled" | "All">("Active");

  const filteredLoans = loans.filter((l) => {
    if (filterTab === "All") return true;
    return l.status === filterTab;
  });

  const activeCount = loans.filter((l) => l.status === "Active").length;
  const settledCount = loans.filter((l) => l.status === "Settled").length;

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-6xl mx-auto p-3 sm:p-5 space-y-4">
        {/* Top Loan Summary Strip (3 Horizontal Compact Cards) */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
          <div className="min-w-0 rounded-xl sm:rounded-2xl bg-[#e7faed] border border-emerald-300/90 shadow-sm overflow-hidden text-center">
            <div className="bg-gradient-to-r from-[#22c55e] to-[#15803d] text-white px-2 sm:px-3 py-1.5">
              <span className="text-[10px] sm:text-xs font-bold truncate block">
                Available Cash
              </span>
            </div>
            <div className="px-1.5 sm:px-3 py-2 sm:py-2.5">
              <div className="text-sm sm:text-xl font-black text-[#127a2a] tabular-nums whitespace-nowrap">
                {formatINR(metrics.availableCashBalance)}
              </div>
              <div className="text-[9.5px] sm:text-[11px] font-medium text-[#14532d] truncate mt-0.5">
                Lendable Pool
              </div>
            </div>
          </div>

          <div className="min-w-0 rounded-xl sm:rounded-2xl bg-[#fff7dc] border border-amber-300/90 shadow-sm overflow-hidden text-center">
            <div className="bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white px-2 sm:px-3 py-1.5">
              <span className="text-[10px] sm:text-xs font-bold truncate block">
                Active Loans
              </span>
            </div>
            <div className="px-1.5 sm:px-3 py-2 sm:py-2.5">
              <div className="text-sm sm:text-xl font-black text-[#b45309] tabular-nums whitespace-nowrap">
                {formatINR(metrics.activeUnpaidLoansTotal)}
              </div>
              <div className="text-[9.5px] sm:text-[11px] font-medium text-[#78350f] truncate mt-0.5 tabular-nums">
                {metrics.activeBorrowersCount}{" "}
                {metrics.activeBorrowersCount === 1 ? "Borrower" : "Borrowers"}
              </div>
            </div>
          </div>

          <div className="min-w-0 rounded-xl sm:rounded-2xl bg-[#f3e8ff] border border-purple-300/90 shadow-sm overflow-hidden text-center">
            <div className="bg-gradient-to-r from-[#8b5cf6] to-[#6d28d9] text-white px-2 sm:px-3 py-1.5">
              <span className="text-[10px] sm:text-xs font-bold truncate block">
                Interest Earned
              </span>
            </div>
            <div className="px-1.5 sm:px-3 py-2 sm:py-2.5">
              <div className="text-sm sm:text-xl font-black text-[#6d28d9] tabular-nums whitespace-nowrap">
                {formatINR(metrics.totalInterestEarned)}
              </div>
              <div className="text-[9.5px] sm:text-[11px] font-medium text-[#5b21b6] truncate mt-0.5">
                1% / month
              </div>
            </div>
          </div>
        </div>

        {/* Controls Bar: Animated Sliding Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {(() => {
            const tabs = [
              { id: "Active" as const, label: `Active Loans (${activeCount})` },
              {
                id: "Settled" as const,
                label: `Settled Loans (${settledCount})`,
              },
              { id: "All" as const, label: `All (${loans.length})` },
            ];
            const activeIndex = Math.max(
              0,
              tabs.findIndex((t) => t.id === filterTab)
            );
            return (
              <div className="relative grid grid-cols-3 w-full max-w-md rounded-full bg-white border border-blue-200 p-1 shadow-2xs">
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
                {formatINR(metrics.availableCashBalance)}
              </strong>
              ). A flat 1% monthly interest applies starting the very next month
              until settled (by Sep 2027).
            </p>
            <button
              type="button"
              onClick={onRequestCreateLoan}
              className="bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold px-4 py-2 rounded-full shadow-sm cursor-pointer"
            >
              + Create First Loan
            </button>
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
            />
          </section>
        )}
      </main>
    </div>
  );
}
