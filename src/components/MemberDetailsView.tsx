"use client";

import { useState } from "react";
import {
  CYCLE_MONTHS,
  computeMemberEntitlement,
  formatINR,
  getMemberBillingForMonth,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import { PaymentHistoryModal } from "./PaymentHistoryModal";

interface MemberDetailsViewProps {
  member: Member;
  members?: Member[];
  activeMonthIndex: number;
  transactions: Transaction[];
  loans: Loan[];
}

export function MemberDetailsView({
  member,
  members = [],
  activeMonthIndex,
  transactions,
  loans,
}: MemberDetailsViewProps) {
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const memberRank =
    sortedMembers.findIndex((m) => m.id === member.id) + 1;
  const billing = getMemberBillingForMonth(member, activeMonthIndex, loans);
  const entitlement = computeMemberEntitlement(member, transactions, loans);
  const isNegativeEntitlement = entitlement.youWillGet < 0;
  const isReducedByLoan = entitlement.activeLoanAmount > 0;
  const memberTransactions = transactions.filter(
    (t) => t.memberId === member.id
  );
  const memberTotalPaid = memberTransactions.reduce(
    (sum, t) =>
      sum +
      (t.kind === "loan_issue"
        ? 0
        : t.shareAmount + t.interestAmount + t.principalAmount),
    0
  );

  return (
    <div className="w-full bg-[#edf4ff] min-h-[calc(100vh-4rem)]">
      <main className="w-full px-3 sm:px-5 py-3 sm:py-5 space-y-3 sm:space-y-4 max-w-4xl mx-auto">
        {/* Member Summary Card */}
        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-[#f3f8ff] border-b border-blue-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-full bg-[#1976f2] text-white flex items-center justify-center text-xs font-bold shrink-0 tabular-nums">
                {memberRank}
              </span>
              <p className="text-xs font-semibold text-[#0a2c7a] truncate">
                {member.note}
              </p>
              {billing.activeLoans.length > 0 && (
                <span className="shrink-0 bg-amber-100 text-amber-900 border border-amber-300 text-[10.5px] font-bold px-2.5 py-0.5 rounded-full">
                  {billing.activeLoans.length > 1
                    ? `${billing.activeLoans.length} Active Loans`
                    : `Active Loan (${billing.activeLoans[0].issueMonth})`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowHistoryModal(true)}
                className="bg-gradient-to-b from-[#1e73f0] to-[#0d56cc] hover:brightness-105 text-white text-[11px] font-bold px-3 py-1 rounded-full inline-flex items-center gap-1 shadow-2xs cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24">
                  <path d="M12 5c-5 0-9.27 3.11-11 7 1.73 3.89 6 7 11 7s9.27-3.11 11-7c-1.73-3.89-6-7-11-7zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                </svg>
                <span>View</span>
              </button>

              <span className="shrink-0 inline-flex items-center gap-1 bg-[#dcfce7] text-[#15803d] border border-emerald-300 text-xs font-bold px-3 py-0.5 rounded-full">
                <span>✓</span>
                <span>{member.status}</span>
              </span>
            </div>
          </div>

          {/* Member Summary Metrics */}
          <div className="p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 bg-gradient-to-b from-[#f5f9ff] to-white">
            <div className="rounded-xl bg-[#e7faed] border border-emerald-200 p-2.5 text-center">
              <div className="text-[11px] font-bold text-[#146c2e]">
                Monthly Share Fee
              </div>
              <div className="text-lg font-black text-[#127a2a] mt-0.5 tabular-nums">
                {formatINR(billing.shareFee)}
              </div>
            </div>

            <div className="rounded-xl bg-[#e7f1ff] border border-blue-200 p-2.5 text-center">
              <div className="text-[11px] font-bold text-[#0b2e7a]">
                Total Paid
              </div>
              <div className="text-lg font-black text-[#082563] mt-0.5 tabular-nums">
                {formatINR(memberTotalPaid)}
              </div>
            </div>

            <div className="rounded-xl bg-[#fdebf4] border border-pink-200 p-2.5 text-center">
              <div className="text-[11px] font-bold text-[#7e1856]">
                Loan Amount
              </div>
              <div className="text-lg font-black text-[#7e1856] mt-0.5 tabular-nums">
                {formatINR(billing.activeLoanPrincipalTotal)}
              </div>
            </div>

            <div
              className={`rounded-xl border p-2.5 text-center ${
                isNegativeEntitlement
                  ? "bg-red-50 border-red-200"
                  : isReducedByLoan
                    ? "bg-[#fff7dc] border-amber-200"
                    : "bg-[#e7faed] border-emerald-200"
              }`}
            >
              <div
                className={`text-[11px] font-bold ${
                  isNegativeEntitlement
                    ? "text-red-800"
                    : isReducedByLoan
                      ? "text-[#78350f]"
                      : "text-[#146c2e]"
                }`}
              >
                You will Get
              </div>
              <div
                className={`text-lg font-black mt-0.5 tabular-nums ${
                  isNegativeEntitlement
                    ? "text-red-700"
                    : isReducedByLoan
                      ? "text-[#b45309]"
                      : "text-[#127a2a]"
                }`}
              >
                {formatINR(entitlement.youWillGet)}
              </div>
            </div>
          </div>
        </section>

        {/* Member 12-Month Payment History */}
        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white px-4 py-2.5 flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-bold">
              Payment History ({CYCLE_MONTHS.length} Months)
            </h3>
            <span className="text-xs font-medium text-blue-100">
              Oct 2026 &ndash; Sep 2027
            </span>
          </div>

          <div className="bg-[#f3f8ff] border-b border-blue-100 grid grid-cols-4 px-3 sm:px-5 py-2.5 text-[11px] sm:text-xs font-bold text-[#0a2c7a] gap-1">
            <div className="text-left">Month</div>
            <div className="text-center">Loan</div>
            <div className="text-center">Status</div>
            <div className="text-right">Payable</div>
          </div>

          <div className="divide-y divide-slate-200/90">
            {CYCLE_MONTHS.map((cm) => {
              const monthTx = memberTransactions.find(
                (t) => t.kind === "share" && t.monthIndex === cm.index
              );
              const loanTotalInMonth = loans
                .filter(
                  (l) =>
                    l.memberId === member.id && l.issueMonthIndex === cm.index
                )
                .reduce((sum, l) => sum + l.principal, 0);
              const isPaid = Boolean(monthTx);
              const monthBilling = getMemberBillingForMonth(
                member,
                cm.index,
                loans
              );
              const displayTotal = monthTx
                ? monthTx.shareAmount + monthTx.interestAmount
                : monthBilling.totalPayable;

              return (
                <div
                  key={cm.code}
                  className="grid grid-cols-4 items-center px-3 sm:px-5 py-2.5 text-[11px] sm:text-xs gap-1 odd:bg-white even:bg-[#f8fbff]"
                >
                  <div className="font-semibold text-[#0a2c7a] truncate text-left">
                    {cm.full}
                  </div>
                  <div className="text-center font-bold tabular-nums whitespace-nowrap">
                    {loanTotalInMonth > 0 ? (
                      <span className="text-[#b45309] font-extrabold">
                        {formatINR(loanTotalInMonth)}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex justify-center">
                    {isPaid ? (
                      <span className="inline-flex items-center gap-1 bg-[#dcfce7] text-[#15803d] border border-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        <span>✓</span>
                        <span>Paid</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-[#fef3c7] text-[#b45309] border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        <span>Pending</span>
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-right font-black tabular-nums whitespace-nowrap ${
                      isPaid ? "text-[#127a2a]" : "text-slate-700"
                    }`}
                  >
                    {formatINR(displayTotal)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {showHistoryModal && (
        <PaymentHistoryModal
          member={member}
          transactions={transactions}
          loans={loans}
          onClose={() => setShowHistoryModal(false)}
        />
      )}
    </div>
  );
}
