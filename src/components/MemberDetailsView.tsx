"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import {
  CYCLE_MONTHS,
  computeMemberEntitlement,
  formatINR,
  getCycleMonth,
  getMaxRecordableCycleMonthIndex,
  getMemberBillingForMonth,
  getMemberMobile,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";

interface MemberDetailsViewProps {
  member: Member;
  members?: Member[];
  activeMonthIndex: number;
  transactions: Transaction[];
  loans: Loan[];
  onUpsertMonthPayment?: (payload: {
    memberId: number;
    monthIndex: number;
    shareAmount: number;
    interestAmount: number;
    method: PaymentMethod;
    note: string;
  }) => void;
}

export function MemberDetailsView({
  member,
  activeMonthIndex,
  transactions,
  loans,
  onUpsertMonthPayment,
}: MemberDetailsViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const maxRecordableMonthIndex = useSyncExternalStore(
    () => () => {},
    () => getMaxRecordableCycleMonthIndex(activeMonthIndex),
    () => Math.min(CYCLE_MONTHS.length, activeMonthIndex + 1)
  );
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

  // Month Payment/Interest edit modal state
  const [editingMonthIndex, setEditingMonthIndex] = useState<number | null>(null);
  const [monthShareInput, setMonthShareInput] = useState("");
  const [monthInterestInput, setMonthInterestInput] = useState("");
  const [monthMethod, setMonthMethod] = useState<PaymentMethod>("UPI");
  const [monthNote, setMonthNote] = useState("");
  const [monthError, setMonthError] = useState("");

  const openMonthPaymentModal = (monthIndex: number) => {
    requireAdmin(() => {
      const existing = memberTransactions.find(
        (t) => t.kind === "share" && t.monthIndex === monthIndex
      );
      const monthBilling = getMemberBillingForMonth(member, monthIndex, loans);
      setEditingMonthIndex(monthIndex);
      setMonthShareInput(String(existing ? existing.shareAmount : monthBilling.shareFee));
      setMonthInterestInput(
        String(existing ? existing.interestAmount : monthBilling.loanInterest)
      );
      setMonthMethod(existing?.method ?? "UPI");
      setMonthNote(
        existing?.note ??
          (monthBilling.loanInterest > 0
            ? "Monthly share + 1% loan interest"
            : "Monthly share settled")
      );
      setMonthError("");
    });
  };

  const handleMonthPaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (editingMonthIndex === null || !onUpsertMonthPayment) return;
    const shareAmount = Math.max(0, Number(monthShareInput) || 0);
    const interestAmount = Math.max(0, Number(monthInterestInput) || 0);
    if (shareAmount + interestAmount <= 0) {
      setMonthError("Total payment must be greater than ₹0.");
      return;
    }
    onUpsertMonthPayment({
      memberId: member.id,
      monthIndex: editingMonthIndex,
      shareAmount,
      interestAmount,
      method: monthMethod,
      note: monthNote.trim() || "Monthly share settled",
    });
    setEditingMonthIndex(null);
  };

  return (
    <div className="w-full bg-[#edf4ff] min-h-[calc(100vh-4rem)]">
      <main className="w-full px-3 sm:px-5 py-3 sm:py-5 space-y-3 sm:space-y-4 max-w-4xl mx-auto">
        {/* Member Contact & Note Strip */}
        <div className="rounded-xl bg-white border border-blue-200/90 px-3.5 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-600 truncate">
            {member.note}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f0ff] border border-blue-200 px-2.5 py-0.5 text-[11px] font-bold text-[#0c3582] tabular-nums whitespace-nowrap">
            <svg
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{getMemberMobile(member)}</span>
          </span>
        </div>

        {/* Member Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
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

          <div
            className={`bg-[#f3f8ff] border-b border-blue-100 grid px-3 sm:px-5 py-2.5 text-[11px] sm:text-xs font-bold text-[#0a2c7a] gap-1 ${
              isAdmin && onUpsertMonthPayment ? "grid-cols-5" : "grid-cols-4"
            }`}
          >
            <div className="text-left">Month</div>
            <div className="text-center">Loan</div>
            <div className="text-center">Status</div>
            <div className="text-right">Payable</div>
            {isAdmin && onUpsertMonthPayment && (
              <div className="text-right">Action</div>
            )}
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
              const canRecord = isPaid || cm.index <= maxRecordableMonthIndex;

              return (
                <div
                  key={cm.code}
                  className={`grid items-center px-3 sm:px-5 py-2.5 text-[11px] sm:text-xs gap-1 odd:bg-white even:bg-[#f8fbff] ${
                    isAdmin && onUpsertMonthPayment ? "grid-cols-5" : "grid-cols-4"
                  }`}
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
                  {isAdmin && onUpsertMonthPayment && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={!canRecord}
                        title={
                          canRecord
                            ? isPaid
                              ? `Edit ${cm.short}`
                              : `Record ${cm.short}`
                            : `Locked until ${cm.short} (1st–10th collection window)`
                        }
                        onClick={() => openMonthPaymentModal(cm.index)}
                        className={
                          canRecord
                            ? "rounded-full border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-[#0c3582] cursor-pointer"
                            : "rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-400 cursor-not-allowed opacity-70"
                        }
                      >
                        {isPaid ? "Edit" : "Record"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {editingMonthIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-month-payment-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setEditingMonthIndex(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-blue-200 shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 id="edit-month-payment-title" className="text-sm font-extrabold">
                  Payment &amp; Interest ({getCycleMonth(editingMonthIndex).short})
                </h3>
                <p className="text-[11px] text-blue-100">{member.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMonthIndex(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleMonthPaymentSubmit} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="month-share-fee"
                    className="block text-xs font-bold text-[#0c3582] mb-1"
                  >
                    Share Amount (₹)
                  </label>
                  <input
                    id="month-share-fee"
                    type="number"
                    min={0}
                    required
                    value={monthShareInput}
                    onChange={(e) => {
                      setMonthShareInput(e.target.value);
                      setMonthError("");
                    }}
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-bold text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="month-interest-fee"
                    className="block text-xs font-bold text-[#0c3582] mb-1"
                  >
                    Interest Amount (₹)
                  </label>
                  <input
                    id="month-interest-fee"
                    type="number"
                    min={0}
                    required
                    value={monthInterestInput}
                    onChange={(e) => {
                      setMonthInterestInput(e.target.value);
                      setMonthError("");
                    }}
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-bold text-slate-900 tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="month-payment-mode"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Payment Mode
                </label>
                <select
                  id="month-payment-mode"
                  value={monthMethod}
                  onChange={(e) =>
                    setMonthMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800"
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="month-payment-note"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Note
                </label>
                <input
                  id="month-payment-note"
                  type="text"
                  value={monthNote}
                  onChange={(e) => setMonthNote(e.target.value)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800"
                />
              </div>
              {monthError && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                  {monthError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingMonthIndex(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] text-white text-xs font-extrabold shadow-sm cursor-pointer"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
