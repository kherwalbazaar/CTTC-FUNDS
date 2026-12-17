"use client";

import { useState, type FormEvent } from "react";
import {
  CYCLE_MONTHS,
  formatINR,
  getMemberBillingForMonth,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";

interface LoanRowListProps {
  loans: Loan[];
  members: Member[];
  transactions: Transaction[];
  activeMonthIndex: number;
  availableCashBalance: number;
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

export function LoanRowList({
  loans,
  members,
  transactions,
  activeMonthIndex,
  availableCashBalance,
  onRecordLoanMonthlyPayment,
  onSettleLoan,
  onUpdateLoan,
  onDeleteLoan,
  onApproveLoan,
  onRejectLoan,
}: LoanRowListProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [editPrincipal, setEditPrincipal] = useState("");
  const [editIssueMonthIndex, setEditIssueMonthIndex] = useState<number>(1);
  const [editMethod, setEditMethod] = useState<PaymentMethod>("UPI");
  const [editNote, setEditNote] = useState("");
  const [editError, setEditError] = useState("");
  const [deletingLoan, setDeletingLoan] = useState<Loan | null>(null);

  const openEditLoan = (loan: Loan) => {
    requireAdmin(() => {
      setEditingLoan(loan);
      setEditPrincipal(String(loan.principal));
      setEditIssueMonthIndex(loan.issueMonthIndex);
      setEditMethod("UPI");
      setEditNote(loan.note);
      setEditError("");
    });
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingLoan || !onUpdateLoan) return;
    const numericPrincipal = Number(editPrincipal) || 0;
    if (!Number.isInteger(numericPrincipal) || numericPrincipal <= 0) {
      setEditError("Enter a whole-rupee loan amount greater than ₹0.");
      return;
    }
    const maxAllowed =
      editingLoan.status === "Active"
        ? availableCashBalance + editingLoan.principal
        : numericPrincipal;
    if (editingLoan.status === "Active" && numericPrincipal > maxAllowed) {
      setEditError(
        `Amount cannot exceed available cash + current loan (${formatINR(maxAllowed)}).`
      );
      return;
    }
    if (
      editingLoan.status === "Settled" &&
      editingLoan.settledMonthIndex !== undefined &&
      editIssueMonthIndex > editingLoan.settledMonthIndex
    ) {
      setEditError(
        `Loan issue month cannot be after settlement month (${editingLoan.settledMonth}).`
      );
      return;
    }

    onUpdateLoan({
      loanId: editingLoan.id,
      principal: numericPrincipal,
      issueMonthIndex: editIssueMonthIndex,
      method: editMethod,
      note: editNote.trim() || "Member loan issued",
    });
    setEditingLoan(null);
  };

  return (
    <>
      <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white grid grid-cols-4 gap-1.5 sm:gap-2 items-center px-3 sm:px-5 py-2.5 text-[10.5px] sm:text-xs font-bold tracking-wide">
        <div className="min-w-0 text-left truncate">Name</div>
        <div className="min-w-0 text-center truncate">Loan Month</div>
        <div className="min-w-0 text-right truncate">Loan Amount</div>
        <div className="min-w-0 text-right truncate">Monthly Due</div>
      </div>

      <div className="divide-y divide-slate-200/90">
        {loans.map((loan) => {
          const loanMember = members.find(
            (member) => member.id === loan.memberId
          );
          const monthlyBilling = loanMember
            ? getMemberBillingForMonth(loanMember, activeMonthIndex, loans)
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
            loan.status === "Active" && activeMonthIndex >= loan.issueMonthIndex;

          return (
            <div
              key={loan.id}
              className="grid grid-cols-4 gap-1.5 sm:gap-2 items-center px-3 sm:px-5 py-3 text-xs sm:text-sm odd:bg-white even:bg-[#f6faff] hover:bg-blue-50/70 transition-colors gap-y-2"
            >
              <div
                className="min-w-0 font-medium text-slate-800 truncate text-left"
                title={loan.memberName}
              >
                {loan.memberName}
              </div>
              <div className="min-w-0 text-center text-[11px] sm:text-xs font-medium text-slate-600 whitespace-nowrap truncate">
                {loan.issueMonth}
              </div>
              <div className="min-w-0 text-right font-extrabold text-red-500 tabular-nums whitespace-nowrap">
                {formatINR(loan.principal)}
              </div>
              <div className="min-w-0 text-right font-extrabold text-[#6d28d9] tabular-nums whitespace-nowrap">
                {monthlyBilling ? formatINR(monthlyBilling.totalPayable) : "—"}
              </div>
              {isAdmin &&
                (loan.status === "Active" ||
                  loan.status === "Pending Approval" ||
                  onUpdateLoan ||
                  onDeleteLoan) && (
                  <div className="col-span-4 flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 border-t border-slate-100 pt-2">
                    {loan.status === "Pending Approval" && (
                      <>
                        {onApproveLoan && (
                          <button
                            type="button"
                            onClick={() =>
                              requireAdmin(() => onApproveLoan(loan.id))
                            }
                            className="rounded-full bg-emerald-600 hover:bg-emerald-700 px-3 py-1 text-[10px] sm:text-xs font-bold text-white cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {onRejectLoan && (
                          <button
                            type="button"
                            onClick={() =>
                              requireAdmin(() => onRejectLoan(loan.id))
                            }
                            className="rounded-full bg-red-600 hover:bg-red-700 px-3 py-1 text-[10px] sm:text-xs font-bold text-white cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                      </>
                    )}
                    {loan.status === "Active" && (
                      <>
                        <button
                          type="button"
                          disabled={!canRecordPayment || !onRecordLoanMonthlyPayment}
                          onClick={() =>
                            requireAdmin(() =>
                              onRecordLoanMonthlyPayment?.({
                                loanId: loan.id,
                                monthIndex: activeMonthIndex,
                                method: loan.method,
                              })
                            )
                          }
                          className="rounded-full bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-[10px] sm:text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                        >
                          {alreadyPaidThisMonth
                            ? "Payment Recorded"
                            : "Record Monthly Payment"}
                        </button>
                        <button
                          type="button"
                          disabled={!canSettleLoan || !onSettleLoan}
                          onClick={() =>
                            requireAdmin(() =>
                              onSettleLoan?.({
                                loanId: loan.id,
                                monthIndex: activeMonthIndex,
                                method: loan.method,
                              })
                            )
                          }
                          className="rounded-full bg-amber-500 hover:bg-amber-600 px-3 py-1.5 text-[10px] sm:text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                        >
                          Settle Loan
                        </button>
                      </>
                    )}
                    {onUpdateLoan && (
                      <button
                        type="button"
                        onClick={() => openEditLoan(loan)}
                        className="rounded-full border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-[10px] sm:text-xs font-bold text-[#0c3582] cursor-pointer"
                      >
                        Edit
                      </button>
                    )}
                    {onDeleteLoan && (
                      <button
                        type="button"
                        onClick={() => requireAdmin(() => setDeletingLoan(loan))}
                        className="rounded-full border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1 text-[10px] sm:text-xs font-bold text-red-700 cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
            </div>
          );
        })}
      </div>

      {editingLoan && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-loan-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setEditingLoan(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-blue-200 shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 id="edit-loan-title" className="text-sm font-extrabold">
                  Edit Loan ({editingLoan.id})
                </h3>
                <p className="text-[11px] text-blue-100">
                  {editingLoan.memberName} &bull; {editingLoan.issueMonth}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLoan(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-3.5">
              <div>
                <label
                  htmlFor="edit-loan-principal"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Loan Principal (₹)
                </label>
                <input
                  id="edit-loan-principal"
                  type="number"
                  min={1}
                  required
                  value={editPrincipal}
                  onChange={(e) => {
                    setEditPrincipal(e.target.value);
                    setEditError("");
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-bold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-loan-month"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Loan Issue Month
                </label>
                <select
                  id="edit-loan-month"
                  value={editIssueMonthIndex}
                  onChange={(e) => {
                    setEditIssueMonthIndex(Number(e.target.value));
                    setEditError("");
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  {CYCLE_MONTHS.map((cm) => (
                    <option key={cm.code} value={cm.index}>
                      {cm.short}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="edit-loan-method"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Disbursement Mode
                </label>
                <select
                  id="edit-loan-method"
                  value={editMethod}
                  onChange={(e) => setEditMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="UPI">UPI</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="edit-loan-note"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Remarks / Note
                </label>
                <input
                  id="edit-loan-note"
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              {editError && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                  {editError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingLoan(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] text-white text-xs font-extrabold shadow-sm cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingLoan && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-loan-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setDeletingLoan(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm rounded-3xl bg-white border border-red-200 shadow-2xl overflow-hidden p-5 space-y-4">
            <div>
              <h3 id="delete-loan-title" className="text-base font-extrabold text-red-700">
                Delete Loan?
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Delete {deletingLoan.id} ({formatINR(deletingLoan.principal)}) for{" "}
                <strong>{deletingLoan.memberName}</strong>? Associated loan
                disbursement entry will also be removed.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingLoan(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteLoan?.(deletingLoan.id);
                  setDeletingLoan(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Delete Loan
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
