"use client";

import { useState, type FormEvent } from "react";
import {
  CYCLE_MONTHS,
  computeMemberEntitlement,
  formatINR,
  getCycleMonth,
  getMemberBillingForMonth,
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
  initialEditOpen?: boolean;
  onUpdateMember?: (payload: {
    id: number;
    name: string;
    amount: number;
    note: string;
    status: Member["status"];
  }) => void;
  onDeleteMember?: (memberId: number) => void;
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
  initialEditOpen = false,
  onUpdateMember,
  onDeleteMember,
  onUpsertMonthPayment,
}: MemberDetailsViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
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

  // Edit Member modal state
  const [showEditMember, setShowEditMember] = useState(initialEditOpen);
  const [editName, setEditName] = useState(member.name);
  const [editShare, setEditShare] = useState(String(member.amount));
  const [editNote, setEditNote] = useState(member.note);
  const [editStatus, setEditStatus] = useState<Member["status"]>(member.status);
  const [editMemberError, setEditMemberError] = useState("");
  const [showDeleteMember, setShowDeleteMember] = useState(false);

  // Month Payment/Interest edit modal state
  const [editingMonthIndex, setEditingMonthIndex] = useState<number | null>(null);
  const [monthShareInput, setMonthShareInput] = useState("");
  const [monthInterestInput, setMonthInterestInput] = useState("");
  const [monthMethod, setMonthMethod] = useState<PaymentMethod>("UPI");
  const [monthNote, setMonthNote] = useState("");
  const [monthError, setMonthError] = useState("");

  const openEditMemberModal = () => {
    requireAdmin(() => {
      setEditName(member.name);
      setEditShare(String(member.amount));
      setEditNote(member.note);
      setEditStatus(member.status);
      setEditMemberError("");
      setShowEditMember(true);
    });
  };

  const handleEditMemberSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onUpdateMember) return;
    const trimmedName = editName.trim();
    const numericAmount = Number(editShare) || 0;
    if (!trimmedName) {
      setEditMemberError("Member name is required.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setEditMemberError("Monthly share fee must be greater than ₹0.");
      return;
    }
    onUpdateMember({
      id: member.id,
      name: trimmedName,
      amount: numericAmount,
      note: editNote.trim() || "Group fund member",
      status: editStatus,
    });
    setShowEditMember(false);
  };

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

        {isAdmin && (onUpdateMember || onDeleteMember) && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {onUpdateMember && (
              <button
                type="button"
                onClick={openEditMemberModal}
                className="rounded-full bg-white border border-blue-200 hover:bg-blue-50 text-[#0c3582] text-xs font-bold px-3.5 py-1.5 shadow-2xs transition cursor-pointer"
              >
                Edit Member
              </button>
            )}
            {onDeleteMember && (
              <button
                type="button"
                onClick={() => requireAdmin(() => setShowDeleteMember(true))}
                className="rounded-full bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 text-xs font-bold px-3.5 py-1.5 shadow-2xs transition cursor-pointer"
              >
                Delete Member
              </button>
            )}
          </div>
        )}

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
                        onClick={() => openMonthPaymentModal(cm.index)}
                        className="rounded-full border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-[#0c3582] cursor-pointer"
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

      {showEditMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setShowEditMember(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-blue-200 shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 id="edit-member-title" className="text-sm font-extrabold">
                Edit Member Details
              </h3>
              <button
                type="button"
                onClick={() => setShowEditMember(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditMemberSubmit} className="p-5 space-y-3.5">
              <div>
                <label
                  htmlFor="edit-member-name"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Member Full Name
                </label>
                <input
                  id="edit-member-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    setEditMemberError("");
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-member-share"
                    className="block text-xs font-bold text-[#0c3582] mb-1"
                  >
                    Share Fee (₹)
                  </label>
                  <input
                    id="edit-member-share"
                    type="number"
                    min={1}
                    required
                    value={editShare}
                    onChange={(e) => {
                      setEditShare(e.target.value);
                      setEditMemberError("");
                    }}
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-bold text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-member-status"
                    className="block text-xs font-bold text-[#0c3582] mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="edit-member-status"
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as Member["status"])
                    }
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
              </div>
              <div>
                <label
                  htmlFor="edit-member-note"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Note
                </label>
                <input
                  id="edit-member-note"
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800"
                />
              </div>
              {editMemberError && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                  {editMemberError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowEditMember(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] text-white text-xs font-extrabold shadow-sm cursor-pointer"
                >
                  Save Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDeleteMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setShowDeleteMember(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm rounded-3xl bg-white border border-red-200 shadow-2xl p-5 space-y-4">
            <div>
              <h3 id="delete-member-title" className="text-base font-extrabold text-red-700">
                Delete Member?
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Delete <strong>{member.name}</strong> and their associated
                records? This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteMember(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMember?.(member.id);
                  setShowDeleteMember(false);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Delete Member
              </button>
            </div>
          </div>
        </div>
      )}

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
