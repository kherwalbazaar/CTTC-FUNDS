"use client";

import { useEffect } from "react";
import {
  computeMonthlyInterest,
  formatINR,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";

interface PaymentHistoryModalProps {
  member: Member;
  transactions: Transaction[];
  loans: Loan[];
  onClose: () => void;
}

export function PaymentHistoryModal({
  member,
  transactions,
  loans,
  onClose,
}: PaymentHistoryModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const memberTransactions = transactions.filter(
    (t) => t.memberId === member.id
  );
  const totalInterestPaid = memberTransactions.reduce(
    (sum, t) => sum + t.interestAmount,
    0
  );
  const totalPaid = memberTransactions.reduce(
    (sum, transaction) =>
      sum +
      (transaction.kind === "loan_issue"
        ? 0
        : transaction.shareAmount +
          transaction.interestAmount +
          transaction.principalAmount),
    0
  );
  const activeLoans = loans.filter(
    (l) => l.memberId === member.id && l.status === "Active"
  );
  const activeLoanTotal = activeLoans.reduce((sum, l) => sum + l.principal, 0);
  const activeLoanInterest = computeMonthlyInterest(activeLoanTotal);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-history-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl rounded-3xl bg-white border border-blue-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2
              id="payment-history-title"
              className="text-base font-extrabold italic truncate"
            >
              Payment History &mdash; {member.name}
            </h2>
            <p className="text-[11px] font-medium text-blue-100">
              Share Fee: {formatINR(member.amount)}/mo
              {activeLoans.length > 0
                ? ` • Active Loan: ${formatINR(activeLoanTotal)} (1% = ${formatINR(activeLoanInterest)}/mo)`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              viewBox="0 0 24 24"
            >
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          <div className="bg-[#f3f8ff] border-b border-blue-100 grid grid-cols-[96px_1fr_76px_72px_72px_76px] sm:grid-cols-[125px_1fr_92px_90px_78px_90px] px-3 sm:px-4 py-2 text-[10.5px] sm:text-[11px] font-bold text-[#0a2c7a] gap-1">
            <div>TXN ID</div>
            <div>Date &amp; Mode</div>
            <div className="text-right">Share</div>
            <div className="text-right">1% Int.</div>
            <div className="text-center">Status</div>
            <div className="text-right">Total Paid</div>
          </div>

          <div className="divide-y divide-slate-200/90">
            {memberTransactions.length === 0 ? (
              <div className="p-6 text-center text-xs font-medium text-slate-500">
                No transactions recorded yet.
              </div>
            ) : (
              memberTransactions.map((t) => {
                const rowPaidTotal =
                  t.kind === "loan_issue"
                    ? 0
                    : t.shareAmount + t.interestAmount + t.principalAmount;

                return (
                  <div
                    key={t.id}
                    className="grid grid-cols-[96px_1fr_76px_72px_72px_76px] sm:grid-cols-[125px_1fr_92px_90px_78px_90px] items-center px-3 sm:px-4 py-2 text-[11px] sm:text-xs gap-1 odd:bg-white even:bg-[#f8fbff]"
                  >
                    <div className="font-bold text-[#0a2c7a] truncate tabular-nums">
                      {t.id}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {t.date}
                      </div>
                      <div className="text-[10px] font-medium text-slate-500 truncate">
                        {t.method} &bull; {t.month}
                      </div>
                    </div>
                    <div className="text-right font-bold text-slate-800 tabular-nums">
                      {t.shareAmount > 0 ? formatINR(t.shareAmount) : "—"}
                    </div>
                    <div className="text-right font-bold text-amber-700 tabular-nums">
                      {t.interestAmount > 0 ? formatINR(t.interestAmount) : "—"}
                    </div>
                    <div className="flex justify-center">
                      <span
                        className={`inline-flex items-center gap-0.5 border text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          t.status === "Paid" || t.status === "Settled"
                            ? "bg-[#dcfce7] text-[#15803d] border-emerald-300"
                            : "bg-amber-100 text-amber-800 border-amber-300"
                        }`}
                      >
                        <span>
                          {t.status === "Paid" || t.status === "Settled"
                            ? "✓"
                            : "•"}
                        </span>
                        <span>{t.status}</span>
                      </span>
                    </div>
                    <div className="text-right font-black text-[#127a2a] tabular-nums">
                      {t.kind === "loan_issue"
                        ? "—"
                        : formatINR(rowPaidTotal)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="bg-[#dff7e7] border-t border-emerald-200 px-5 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs font-bold text-[#0a2c7a]">
            Total Paid ({memberTransactions.length} entries)
            {totalInterestPaid > 0 && (
              <span className="ml-2 text-amber-800">
                (incl. {formatINR(totalInterestPaid)} interest)
              </span>
            )}
          </div>
          <div className="text-lg font-black text-[#127a2a] tabular-nums">
            {formatINR(totalPaid)}
          </div>
        </div>
      </div>
    </div>
  );
}
