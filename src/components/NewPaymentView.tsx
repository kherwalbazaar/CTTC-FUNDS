"use client";

import { useState, type FormEvent } from "react";
import {
  CYCLE_MONTHS,
  formatINR,
  getCycleMonth,
  getMemberInterestDueForMonth,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";

interface NewPaymentViewProps {
  members?: Member[];
  activeMonthIndex: number;
  loans: Loan[];
  transactions: Transaction[];
  onBack: () => void;
  onAddPayment: (
    payload: {
      memberId: number;
      monthIndex: number;
      shareAmount: number;
      interestAmount: number;
      method: PaymentMethod;
      note: string;
    },
    onSaved?: () => void
  ) => void;
  onViewTransactions: () => void;
}

export function NewPaymentView({
  members = [],
  activeMonthIndex,
  loans,
  transactions,
  onBack,
  onAddPayment,
  onViewTransactions,
}: NewPaymentViewProps) {
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const [memberId, setMemberId] = useState<number>(sortedMembers[0]?.id ?? 0);
  const [monthIndex, setMonthIndex] = useState<number>(activeMonthIndex);
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [note, setNote] = useState<string>("Monthly share contribution");
  const [submittedInfo, setSubmittedInfo] = useState<string | null>(null);

  const selectedMember =
    sortedMembers.find((m) => m.id === memberId) ?? sortedMembers[0];
  const interestDue = selectedMember
    ? getMemberInterestDueForMonth(
        selectedMember,
        monthIndex,
        loans,
        transactions
      )
    : 0;
  const alreadyPaid = selectedMember
    ? transactions.some(
        (transaction) =>
          transaction.kind === "share" &&
          transaction.memberId === selectedMember.id &&
          transaction.monthIndex === monthIndex
      )
    : false;
  const [customShare, setCustomShare] = useState<string | null>(null);
  const effectiveShare = customShare ?? String(selectedMember?.amount ?? "");

  const handleMemberChange = (nextId: number) => {
    setMemberId(nextId);
    setCustomShare(null);
    setSubmittedInfo(null);
  };

  const numericShare = Number(effectiveShare) || 0;
  const totalPayable = numericShare + interestDue;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    if (!Number.isFinite(numericShare) || numericShare <= 0) return;
    if (alreadyPaid) return;

    const targetMemberName = selectedMember.name;
    const recordedAmount = totalPayable;
    const targetMonthShort = getCycleMonth(monthIndex).short;
    const paymentMethod = method;

    onAddPayment(
      {
        memberId: selectedMember.id,
        monthIndex,
        shareAmount: numericShare,
        interestAmount: interestDue,
        method,
        note:
          note.trim() ||
          (interestDue > 0
            ? "Monthly share + 1% loan interest"
            : "Monthly share settled"),
      },
      () => {
        setSubmittedInfo(
          `Recorded ${formatINR(recordedAmount)} (${targetMonthShort}) via ${paymentMethod} for ${targetMemberName}.`
        );
      }
    );
  };

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-3xl mx-auto p-3 sm:p-6 space-y-4">
        {submittedInfo && (
          <div className="rounded-2xl bg-[#dcfce7] border border-emerald-300 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#14532d]">
              <span className="w-5 h-5 rounded-full bg-[#16a34a] text-white inline-flex items-center justify-center text-xs">
                ✓
              </span>
              <span>{submittedInfo}</span>
            </div>
            <button
              type="button"
              onClick={onViewTransactions}
              className="bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-extrabold px-3 py-1.5 rounded-full transition cursor-pointer"
            >
              View Transactions &rarr;
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden"
        >
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white px-4 py-3">
            <h2 className="text-sm font-extrabold">
              Record Member Contribution
            </h2>
          </div>

          <div className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="payment-member"
                  className="block text-xs font-bold text-[#0c3582] mb-1.5"
                >
                  Select Member
                </label>
                <select
                  id="payment-member"
                  value={selectedMember?.id ?? 0}
                  onChange={(e) => handleMemberChange(Number(e.target.value))}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  {sortedMembers.map((m, idx) => (
                    <option key={m.id} value={m.id}>
                      {idx + 1}. {m.name} (Share: {formatINR(m.amount)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="payment-month"
                  className="block text-xs font-bold text-[#0c3582] mb-1.5"
                >
                  Select Month
                </label>
                <select
                  id="payment-month"
                  value={monthIndex}
                  onChange={(e) => {
                    setMonthIndex(Number(e.target.value));
                    setSubmittedInfo(null);
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  {CYCLE_MONTHS.map((cm) => (
                    <option key={cm.index} value={cm.index}>
                      {cm.full} (Month {cm.index})
                    </option>
                  ))}
                </select>
                {alreadyPaid && (
                  <p className="mt-1 text-[11px] font-semibold text-amber-700">
                    A payment is already recorded for this member and month.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="payment-amount"
                  className="block text-xs font-bold text-[#0c3582] mb-1.5"
                >
                  Share Fee (₹)
                </label>
                <input
                  id="payment-amount"
                  type="number"
                  min={1}
                  required
                  value={effectiveShare}
                  onChange={(e) => setCustomShare(e.target.value)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-black text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              <div>
                <label
                  htmlFor="payment-method"
                  className="block text-xs font-bold text-[#0c3582] mb-1.5"
                >
                  Payment Mode
                </label>
                <select
                  id="payment-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
            </div>

            <div className="rounded-2xl bg-[#eef5ff] border border-blue-200 p-3.5 space-y-1 text-xs">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>Monthly Share Fee</span>
                <span className="font-bold tabular-nums">
                  {formatINR(numericShare)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-amber-800">
                <span>1% Loan Interest ({getCycleMonth(monthIndex).short})</span>
                <span className="font-bold tabular-nums">
                  {formatINR(interestDue)}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-blue-200 font-extrabold text-[#127a2a] text-sm">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(totalPayable)}</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="payment-note"
                className="block text-xs font-bold text-[#0c3582] mb-1.5"
              >
                Remarks / Note
              </label>
              <input
                id="payment-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Enter payment note..."
                className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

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
                disabled={alreadyPaid}
                className={
                  alreadyPaid
                    ? "px-5 py-2.5 rounded-xl bg-emerald-500 border border-emerald-600 text-white text-xs font-extrabold shadow-xs cursor-not-allowed"
                    : "px-5 py-2.5 rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold shadow-sm transition cursor-pointer"
                }
              >
                {alreadyPaid ? "✓ Payment Recorded" : "Save Payment"}
              </button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
