"use client";

import {
  computeFundMetrics,
  formatINR,
  type Loan,
  type Transaction,
} from "@/data/members";

interface FundLoanSummaryStripProps {
  transactions: Transaction[];
  loans: Loan[];
}

export function FundLoanSummaryStrip({
  transactions,
  loans,
}: FundLoanSummaryStripProps) {
  const metrics = computeFundMetrics(transactions, loans);
  const totalLoanAmount = loans.reduce((sum, l) => sum + l.principal, 0);
  const totalBorrowersCount = new Set(loans.map((l) => l.memberId)).size;
  const availableCash =
    metrics.totalCollectedShares + metrics.totalInterestEarned - totalLoanAmount;

  return (
    <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
      <div className="min-w-0 rounded-xl sm:rounded-2xl bg-[#e7faed] border border-emerald-300/90 shadow-sm overflow-hidden text-center">
        <div className="bg-gradient-to-r from-[#22c55e] to-[#15803d] text-white px-2 sm:px-3 py-1.5">
          <span className="text-[10px] sm:text-xs font-bold truncate block">
            Available Cash
          </span>
        </div>
        <div className="px-1.5 sm:px-3 py-2 sm:py-2.5">
          <div className="text-sm sm:text-xl font-black text-[#127a2a] tabular-nums whitespace-nowrap">
            {formatINR(availableCash)}
          </div>
          <div className="text-[9.5px] sm:text-[11px] font-medium text-[#14532d] truncate mt-0.5">
            Lendable Pool
          </div>
        </div>
      </div>

      <div className="min-w-0 rounded-xl sm:rounded-2xl bg-[#fff7dc] border border-amber-300/90 shadow-sm overflow-hidden text-center">
        <div className="bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white px-2 sm:px-3 py-1.5">
          <span className="text-[10px] sm:text-xs font-bold truncate block">
            Total Loans
          </span>
        </div>
        <div className="px-1.5 sm:px-3 py-2 sm:py-2.5">
          <div className="text-sm sm:text-xl font-black text-[#b45309] tabular-nums whitespace-nowrap">
            {formatINR(totalLoanAmount)}
          </div>
          <div className="text-[9.5px] sm:text-[11px] font-medium text-[#78350f] truncate mt-0.5 tabular-nums">
            {totalBorrowersCount}{" "}
            {totalBorrowersCount === 1 ? "Borrower" : "Borrowers"}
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
  );
}
