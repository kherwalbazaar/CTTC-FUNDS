"use client";

import { useState, type FormEvent } from "react";
import {
  CYCLE_MONTHS,
  computeFundMetrics,
  computeMonthlyInterest,
  formatINR,
  getCycleMonth,
  getMemberLoanEligibility,
  sortLoansRecentFirst,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import { LoanRowList } from "./LoanRowList";

export interface CreateLoanPayload {
  memberId: number;
  principal: number;
  issueMonthIndex: number;
  issueDate: string;
  method: PaymentMethod;
  note: string;
}

interface CreateLoanViewProps {
  members?: Member[];
  activeMonthIndex: number;
  loans: Loan[];
  transactions: Transaction[];
  onBack: () => void;
  onViewLoans: () => void;
  onCreateLoan: (payload: CreateLoanPayload, onSaved?: () => void) => void;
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

const LOAN_PRESETS = [5000, 10000, 15000, 20000];

export function CreateLoanView({
  members = [],
  activeMonthIndex,
  loans,
  transactions,
  onBack,
  onViewLoans,
  onCreateLoan,
  onRecordLoanMonthlyPayment,
  onSettleLoan,
  onUpdateLoan,
  onDeleteLoan,
}: CreateLoanViewProps) {
  const metrics = computeFundMetrics(transactions, loans);
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);

  const [memberId, setMemberId] = useState<number>(sortedMembers[0]?.id ?? 0);
  const [issueMonthIndex, setIssueMonthIndex] = useState<number>(activeMonthIndex);
  const [principalInput, setPrincipalInput] = useState<string>(() =>
    metrics.availableCashBalance >= 20000
      ? "20000"
      : String(Math.max(0, Math.min(10000, metrics.availableCashBalance)))
  );
  const [method, setMethod] = useState<PaymentMethod>("Bank Transfer");
  const [note, setNote] = useState<string>("Member loan issued");
  const [formError, setFormError] = useState<string>("");
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const selectedMember =
    sortedMembers.find((m) => m.id === memberId) ?? sortedMembers[0];
  const eligibility = selectedMember
    ? getMemberLoanEligibility(
        selectedMember,
        loans,
        metrics.availableCashBalance
      )
    : {
        activePrincipal: 0,
        maxAllowedLoan: Math.max(0, metrics.availableCashBalance),
      };

  const numericPrincipal = Number(principalInput) || 0;
  const previewMonthlyInterest =
    numericPrincipal > 0 && issueMonthIndex < CYCLE_MONTHS.length
      ? computeMonthlyInterest(eligibility.activePrincipal + numericPrincipal)
      : 0;
  const interestStartIdx = issueMonthIndex + 1;
  const interestStartLabel =
    issueMonthIndex < CYCLE_MONTHS.length
      ? getCycleMonth(interestStartIdx).short
      : "No interest in this cycle";

  const activeLoans = sortLoansRecentFirst(
    loans.filter((loan) => loan.status === "Active")
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedbackBanner(null);

    if (!selectedMember) {
      setFormError("Add at least one member before creating a loan.");
      return;
    }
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

    const issueCm = getCycleMonth(issueMonthIndex);
    const issuedMemberName = selectedMember.name;
    const issuedAmount = numericPrincipal;
    const expectedMonthlyInterest = previewMonthlyInterest;
    const nextInterestLabel = interestStartLabel;

    setFormError("");
    onCreateLoan(
      {
        memberId: selectedMember.id,
        principal: numericPrincipal,
        issueMonthIndex,
        issueDate: `12 ${issueCm.short}`,
        method,
        note: note.trim() || "Member loan issued",
      },
      () => {
        setFeedbackBanner(
          `Loan of ${formatINR(issuedAmount)} saved for ${issuedMemberName} (${issueCm.short}). 1% interest (${formatINR(expectedMonthlyInterest)}/mo) starts ${nextInterestLabel}.`
        );
      }
    );
  };

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-5xl mx-auto p-3 sm:p-6 space-y-4">
        {/* Top Loan Summary Strip */}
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
          <div className="rounded-2xl bg-[#dcfce7] border border-emerald-300 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#14532d]">
              <span className="w-5 h-5 rounded-full bg-[#16a34a] text-white inline-flex items-center justify-center text-xs shrink-0">
                ✓
              </span>
              <span>{feedbackBanner}</span>
            </div>
            <button
              type="button"
              onClick={onViewLoans}
              className="bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-extrabold px-3 py-1.5 rounded-full transition cursor-pointer"
            >
              View Loans &rarr;
            </button>
          </div>
        )}

        {/* Create Loan Form Card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden"
        >
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold">
                Create &amp; Issue Member Loan
              </h2>
              <p className="text-[11px] font-medium text-blue-100">
                Enter loan details and save with PIN authorization
              </p>
            </div>
            <span className="rounded-full bg-white/15 border border-white/25 px-3 py-1 text-[11px] font-bold tabular-nums">
              Pool: {formatINR(metrics.availableCashBalance)}
            </span>
          </div>

          <div className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="create-loan-member"
                  className="block text-xs font-bold text-[#0c3582] mb-1.5"
                >
                  Select Member
                </label>
                <select
                  id="create-loan-member"
                  value={selectedMember?.id ?? ""}
                  onChange={(e) => {
                    setMemberId(Number(e.target.value));
                    setFormError("");
                    setFeedbackBanner(null);
                  }}
                  disabled={sortedMembers.length === 0}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:opacity-50"
                >
                  {sortedMembers.length === 0 ? (
                    <option value="">No members available</option>
                  ) : (
                    sortedMembers.map((m, idx) => {
                      const memberEligibility = getMemberLoanEligibility(
                        m,
                        loans,
                        metrics.availableCashBalance
                      );
                      return (
                        <option key={m.id} value={m.id}>
                          {idx + 1}. {m.name} (Share: {formatINR(m.amount)} •
                          Active: {formatINR(memberEligibility.activePrincipal)})
                        </option>
                      );
                    })
                  )}
                </select>
                <p className="mt-1 text-[11px] font-medium text-slate-600 tabular-nums">
                  Current active loan balance:{" "}
                  <strong className="text-[#0c3582]">
                    {formatINR(eligibility.activePrincipal)}
                  </strong>
                </p>
              </div>

              <div>
                <label
                  htmlFor="create-loan-month"
                  className="block text-xs font-bold text-[#0c3582] mb-1.5"
                >
                  Issue Month
                </label>
                <select
                  id="create-loan-month"
                  value={issueMonthIndex}
                  onChange={(e) => {
                    setIssueMonthIndex(Number(e.target.value));
                    setFormError("");
                    setFeedbackBanner(null);
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  {CYCLE_MONTHS.map((cm) => (
                    <option key={cm.index} value={cm.index}>
                      {cm.full} (Month {cm.index})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] font-medium text-slate-600">
                  1% interest starts:{" "}
                  <strong className="text-amber-700">{interestStartLabel}</strong>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="create-loan-amount"
                    className="text-xs font-bold text-[#0c3582]"
                  >
                    Loan Amount (₹)
                  </label>
                  <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                    Max: {formatINR(eligibility.maxAllowedLoan)}
                  </span>
                </div>
                <input
                  id="create-loan-amount"
                  type="number"
                  min={1}
                  max={Math.max(1, eligibility.maxAllowedLoan)}
                  required
                  value={principalInput}
                  onChange={(e) => {
                    setPrincipalInput(e.target.value);
                    setFormError("");
                    setFeedbackBanner(null);
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-black text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-400"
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
                          setFeedbackBanner(null);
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
                  htmlFor="create-loan-method"
                  className="block text-xs font-bold text-[#0c3582] mb-1.5"
                >
                  Disbursement Mode
                </label>
                <select
                  id="create-loan-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
            </div>

            <div className="rounded-2xl bg-[#eef5ff] border border-blue-200 p-3.5 space-y-1 text-xs">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>Monthly Share Fee</span>
                <span className="font-bold tabular-nums">
                  {formatINR(selectedMember?.amount ?? 0)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-amber-800">
                <span>1% Monthly Interest ({interestStartLabel})</span>
                <span className="font-bold tabular-nums">
                  {formatINR(previewMonthlyInterest)}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-blue-200 font-extrabold text-[#127a2a] text-sm">
                <span>Next Month Total Payable</span>
                <span className="tabular-nums">
                  {formatINR((selectedMember?.amount ?? 0) + previewMonthlyInterest)}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="create-loan-note"
                className="block text-xs font-bold text-[#0c3582] mb-1.5"
              >
                Remarks / Note
              </label>
              <input
                id="create-loan-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Enter loan note..."
                className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            {formError && (
              <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                {formError}
              </p>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!selectedMember || metrics.availableCashBalance <= 0}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold shadow-sm transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                Save &amp; Issue Loan
              </button>
            </div>
          </div>
        </form>

        {/* Active Loan Management Section */}
        <section
          aria-label="Active Loan Management"
          className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden"
        >
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold">
              Active Loan Management ({activeLoans.length})
            </h3>
            <button
              type="button"
              onClick={onViewLoans}
              className="bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold px-3 py-1 rounded-full transition cursor-pointer"
            >
              All Loans
            </button>
          </div>

          {activeLoans.length === 0 ? (
            <div className="p-6 text-center text-xs font-medium text-slate-500">
              No active loans right now. Use the form above to issue a loan.
            </div>
          ) : (
            <LoanRowList
              loans={activeLoans}
              members={sortedMembers}
              transactions={transactions}
              activeMonthIndex={activeMonthIndex}
              availableCashBalance={metrics.availableCashBalance}
              onRecordLoanMonthlyPayment={onRecordLoanMonthlyPayment}
              onSettleLoan={onSettleLoan}
              onUpdateLoan={onUpdateLoan}
              onDeleteLoan={onDeleteLoan}
            />
          )}
        </section>
      </main>
    </div>
  );
}
