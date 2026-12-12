"use client";

import { useState, type FormEvent } from "react";
import {
  computeFundMetrics,
  computeMonthlyInterest,
  formatINR,
  getCycleMonth,
  getMemberBillingForMonth,
  getMemberLoanEligibility,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";

interface LoanViewProps {
  members?: Member[];
  activeMonthIndex: number;
  loans: Loan[];
  transactions: Transaction[];
  showCreateModal: boolean;
  onOpenCreateModal: () => void;
  onCloseCreateModal: () => void;
  onCreateLoan: (payload: {
    memberId: number;
    principal: number;
    issueMonthIndex: number;
    issueDate: string;
    method: PaymentMethod;
    note: string;
  }) => void;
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
}

const LOAN_PRESETS = [5000, 10000, 15000, 20000];

export function LoanView({
  members = [],
  activeMonthIndex,
  loans,
  transactions,
  showCreateModal,
  onOpenCreateModal,
  onCloseCreateModal,
  onCreateLoan,
  onRecordLoanMonthlyPayment,
  onSettleLoan,
}: LoanViewProps) {
  const metrics = computeFundMetrics(transactions, loans);
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const [filterTab, setFilterTab] = useState<"Active" | "Settled" | "All">("Active");

  // Create Loan Form State
  const [memberId, setMemberId] = useState<number>(sortedMembers[0]?.id ?? 1);
  const [principalInput, setPrincipalInput] = useState<string>("20000");
  const [method, setMethod] = useState<PaymentMethod>("Bank Transfer");
  const [formError, setFormError] = useState<string>("");

  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const selectedMember =
    sortedMembers.find((m) => m.id === memberId) ?? sortedMembers[0];
  const eligibility = getMemberLoanEligibility(
    selectedMember,
    loans,
    metrics.availableCashBalance
  );
  const numericPrincipal = Number(principalInput) || 0;
  const previewMonthlyInterest =
    numericPrincipal > 0 && activeMonthIndex < 12
      ? computeMonthlyInterest(eligibility.activePrincipal + numericPrincipal)
      : 0;
  const interestStartIdx = activeMonthIndex + 1;
  const interestStartLabel =
    activeMonthIndex < 12
      ? getCycleMonth(interestStartIdx).short
      : "No interest in this cycle";

  const openCreateForm = () => {
    setPrincipalInput(
      eligibility.maxAllowedLoan >= 20000
        ? "20000"
        : String(Math.max(0, Math.min(10000, eligibility.maxAllowedLoan)))
    );
    setFormError("");
    onOpenCreateModal();
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(numericPrincipal) || numericPrincipal <= 0) {
      setFormError("Please enter a whole-rupee loan amount greater than ₹0.");
      return;
    }
    if (numericPrincipal > metrics.availableCashBalance) {
      setFormError(
        `Loan amount cannot exceed Available Fund Cash (${formatINR(
          metrics.availableCashBalance
        )}).`
      );
      return;
    }

    const issueCm = getCycleMonth(activeMonthIndex);
    onCreateLoan({
      memberId,
      principal: numericPrincipal,
      issueMonthIndex: activeMonthIndex,
      issueDate: `12 ${issueCm.short}`,
      method,
      note: "Member loan issued",
    });

    onCloseCreateModal();
    setFeedbackBanner(
      `Loan of ${formatINR(numericPrincipal)} issued to ${selectedMember.name} (${issueCm.short}). 1% interest (${formatINR(previewMonthlyInterest)}/mo) starts ${interestStartLabel}.`
    );
  };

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

        {feedbackBanner && (
          <div className="rounded-2xl bg-[#dcfce7] border border-emerald-300 px-4 py-3 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#14532d]">
              <span className="w-5 h-5 rounded-full bg-[#16a34a] text-white inline-flex items-center justify-center text-xs shrink-0">
                ✓
              </span>
              <span>{feedbackBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="text-xs font-bold text-[#15803d] hover:underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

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
              onClick={openCreateForm}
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
            <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white grid grid-cols-12 items-center px-3 sm:px-5 py-2.5 text-[11px] sm:text-xs font-bold tracking-wide">
              <div className="col-span-5 text-left">Name</div>
              <div className="col-span-2 text-center">Loan Month</div>
              <div className="col-span-3 text-right">Loan Amount</div>
              <div className="col-span-2 text-right">Monthly Due</div>
            </div>

            <div className="divide-y divide-slate-200/90">
              {filteredLoans.map((loan) => {
                const loanMember = sortedMembers.find(
                  (member) => member.id === loan.memberId
                );
                const monthlyBilling = loanMember
                  ? getMemberBillingForMonth(
                      loanMember,
                      activeMonthIndex,
                      loans
                    )
                  : null;
                const alreadyPaidThisMonth = transactions.some(
                  (transaction) =>
                    transaction.kind === "share" &&
                    transaction.memberId === loan.memberId &&
                    transaction.monthIndex === activeMonthIndex
                );
                const canRecordPayment =
                  loan.status === "Active" &&
                  activeMonthIndex > loan.issueMonthIndex &&
                  !alreadyPaidThisMonth;
                const canSettleLoan =
                  loan.status === "Active" &&
                  activeMonthIndex >= loan.issueMonthIndex;

                return (
                <div
                  key={loan.id}
                  className="grid grid-cols-12 items-center px-3 sm:px-5 py-3 text-xs sm:text-sm odd:bg-white even:bg-[#f6faff] hover:bg-blue-50/70 transition-colors gap-y-2"
                >
                  <div className="col-span-5 font-medium text-slate-800 truncate pr-2">
                    {loan.memberName}
                  </div>
                  <div className="col-span-2 text-center text-[11px] sm:text-xs font-medium text-slate-600 whitespace-nowrap">
                    {loan.issueMonth}
                  </div>
                  <div className="col-span-3 text-right font-extrabold text-[#0a2c7a] tabular-nums whitespace-nowrap">
                    {formatINR(loan.principal)}
                  </div>
                  <div className="col-span-2 text-right font-extrabold text-[#6d28d9] tabular-nums whitespace-nowrap">
                    {monthlyBilling ? formatINR(monthlyBilling.totalPayable) : "—"}
                  </div>
                  <div className="col-span-12 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <span className="text-[10px] sm:text-xs text-slate-500">
                      {loan.status === "Active"
                        ? `1% interest starts ${loan.interestStartMonth}`
                        : `Settled ${loan.settledMonth ?? ""}`}
                    </span>
                    <div className="flex gap-2">
                      {loan.status === "Active" && (
                        <>
                          <button
                            type="button"
                            disabled={!canRecordPayment || !onRecordLoanMonthlyPayment}
                            onClick={() =>
                              onRecordLoanMonthlyPayment?.({
                                loanId: loan.id,
                                monthIndex: activeMonthIndex,
                                method: loan.method,
                              })
                            }
                            className="rounded-full bg-emerald-600 px-3 py-1.5 text-[10px] sm:text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {alreadyPaidThisMonth ? "Payment Recorded" : "Record Monthly Payment"}
                          </button>
                          <button
                            type="button"
                            disabled={!canSettleLoan || !onSettleLoan}
                            onClick={() =>
                              onSettleLoan?.({
                                loanId: loan.id,
                                monthIndex: activeMonthIndex,
                                method: loan.method,
                              })
                            }
                            className="rounded-full bg-amber-500 px-3 py-1.5 text-[10px] sm:text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Settle Loan
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* ==================== MODAL 1: + CREATE LOAN ==================== */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-loan-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={onCloseCreateModal}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-lg rounded-3xl bg-white border border-blue-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
              <div>
                <h2
                  id="create-loan-title"
                  className="text-base font-extrabold italic"
                >
                  Create &amp; Issue Member Loan
                </h2>
                <p className="text-[11px] font-medium text-blue-100">
                  Available Fund Cash:{" "}
                  <strong className="text-amber-300 tabular-nums">
                    {formatINR(metrics.availableCashBalance)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseCreateModal}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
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

            <form
              onSubmit={handleCreateSubmit}
              className="p-4 sm:p-5 space-y-3.5 overflow-y-auto"
            >
              <div>
                <label
                  htmlFor="loan-member"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Select Member
                </label>
                <select
                  id="loan-member"
                  value={memberId}
                  onChange={(e) => {
                    setMemberId(Number(e.target.value));
                    setFormError("");
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  {sortedMembers.map((m, idx) => {
                    const memberEligibility = getMemberLoanEligibility(
                      m,
                      loans,
                      metrics.availableCashBalance
                    );
                    return (
                      <option key={m.id} value={m.id}>
                        {idx + 1}. {m.name} (Share: {formatINR(m.amount)} &bull;
                        Active: {formatINR(memberEligibility.activePrincipal)})
                      </option>
                    );
                  })}
                </select>
                <p className="mt-1 text-[11px] font-medium text-slate-600 tabular-nums">
                  Active loan balance:{" "}
                  <strong className="text-[#0c3582]">
                    {formatINR(eligibility.activePrincipal)}
                  </strong>
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="loan-amount"
                    className="text-xs font-bold text-[#0c3582]"
                  >
                    Loan Amount (₹)
                  </label>
                  <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                    Available Cash: {formatINR(eligibility.maxAllowedLoan)}
                  </span>
                </div>

                <div className="rounded-xl bg-[#eef5ff] border border-blue-200 p-3 space-y-1 text-xs">
                  <div className="flex justify-between font-semibold text-slate-700">
                    <span>Monthly Share Fee</span>
                    <span className="font-bold tabular-nums">
                      {formatINR(selectedMember.amount)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-amber-800">
                    <span>1% Monthly Interest (next month)</span>
                    <span className="font-bold tabular-nums">
                      {formatINR(previewMonthlyInterest)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-blue-200 pt-1 font-extrabold text-[#127a2a]">
                    <span>Next Month Total Payable</span>
                    <span className="tabular-nums">
                      {formatINR(selectedMember.amount + previewMonthlyInterest)}
                    </span>
                  </div>
                </div>
                <input
                  id="loan-amount"
                  type="number"
                  min={1}
                  max={eligibility.maxAllowedLoan}
                  required
                  value={principalInput}
                  onChange={(e) => {
                    setPrincipalInput(e.target.value);
                    setFormError("");
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-black text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {LOAN_PRESETS.map((preset) => {
                    const disabled = preset > eligibility.maxAllowedLoan;
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setPrincipalInput(String(preset));
                          setFormError("");
                        }}
                        className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-blue-200 bg-[#eef5ff] hover:bg-blue-100 text-[#0c3582] disabled:opacity-40 cursor-pointer transition tabular-nums"
                      >
                        {formatINR(preset)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="loan-method"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Disbursement Mode
                </label>
                <select
                  id="loan-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>

              {formError && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onCloseCreateModal}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold shadow-sm cursor-pointer"
                >
                  Approve &amp; Issue Loan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
