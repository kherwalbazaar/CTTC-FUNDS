"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  CYCLE_MONTHS,
  computeFundMetrics,
  formatINR,
  getMemberBillingForMonth,
  sortLoansRecentFirst,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";
import { DesktopTable, type DesktopTableColumn } from "./DesktopTable";

interface DesktopLoansViewProps {
  members: Member[];
  activeMonthIndex: number;
  loans: Loan[];
  transactions: Transaction[];
  onRequestCreateLoan: () => void;
  onRecordLoanMonthlyPayment: (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => void;
  onSettleLoan: (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => void;
  onUpdateLoan: (payload: {
    loanId: string;
    principal: number;
    issueMonthIndex?: number;
    method: PaymentMethod;
    note: string;
  }) => void;
  onDeleteLoan: (loanId: string) => void;
  onApproveLoan?: (loanId: string) => void;
  onRejectLoan?: (loanId: string) => void;
}

export function DesktopLoansView({
  members,
  activeMonthIndex,
  loans,
  transactions,
  onRequestCreateLoan,
  onRecordLoanMonthlyPayment,
  onSettleLoan,
  onUpdateLoan,
  onDeleteLoan,
  onApproveLoan,
  onRejectLoan,
}: DesktopLoansViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const metrics = computeFundMetrics(transactions, loans);
  const [statusFilter, setStatusFilter] = useState<
    "Active" | "Settled" | "All" | "Pending Approval" | "Rejected"
  >("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [editPrincipal, setEditPrincipal] = useState("");
  const [editIssueMonthIndex, setEditIssueMonthIndex] = useState<number>(1);
  const [editMethod, setEditMethod] = useState<PaymentMethod>("UPI");
  const [editNote, setEditNote] = useState("");
  const [editError, setEditError] = useState("");
  const [deletingLoan, setDeletingLoan] = useState<Loan | null>(null);

  const filteredLoans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortLoansRecentFirst(
      loans
        .filter((l) => statusFilter === "All" || l.status === statusFilter)
        .filter(
          (l) =>
            !q ||
            l.memberName.toLowerCase().includes(q) ||
            l.id.toLowerCase().includes(q) ||
            l.issueMonth.toLowerCase().includes(q)
        )
    );
  }, [loans, statusFilter, searchQuery]);

  const activeCount = loans.filter((l) => l.status === "Active").length;
  const settledCount = loans.filter((l) => l.status === "Settled").length;
  const pendingCount = loans.filter(
    (l) => l.status === "Pending Approval"
  ).length;
  const totalLoanAmount = loans.reduce((sum, l) => sum + l.principal, 0);
  const totalBorrowersCount = new Set(loans.map((l) => l.memberId)).size;
  const availableCash =
    metrics.totalCollectedShares + metrics.totalInterestEarned - totalLoanAmount;

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingLoan) return;
    const numericPrincipal = Number(editPrincipal) || 0;
    if (!Number.isInteger(numericPrincipal) || numericPrincipal <= 0) {
      setEditError("Enter a whole-rupee loan amount greater than ₹0.");
      return;
    }
    const maxAllowed =
      editingLoan.status === "Active"
        ? metrics.availableCashBalance + editingLoan.principal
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

  const columns: DesktopTableColumn<Loan>[] = [
    {
      key: "id",
      header: "Loan ID",
      sortValue: (l) => l.id,
      render: (l) => (
        <span className="font-semibold text-blue-700 tabular-nums whitespace-nowrap">
          {l.id}
        </span>
      ),
    },
    {
      key: "member",
      header: "Borrower",
      sortValue: (l) => l.memberName,
      render: (l) => (
        <div>
          <div className="font-semibold text-slate-900">{l.memberName}</div>
          <div className="text-[11px] text-slate-500">
            {l.method} &bull; Interest starts {l.interestStartMonth}
          </div>
        </div>
      ),
    },
    {
      key: "month",
      header: "Issue Month",
      sortValue: (l) => l.issueMonthIndex,
      render: (l) => (
        <span className="text-slate-700 whitespace-nowrap">{l.issueMonth}</span>
      ),
    },
    {
      key: "principal",
      header: "Loan Amount",
      align: "right",
      sortValue: (l) => l.principal,
      render: (l) => (
        <span className="font-bold text-red-500 tabular-nums">
          {formatINR(l.principal)}
        </span>
      ),
    },
    {
      key: "interestPaid",
      header: "Interest Paid",
      align: "right",
      sortValue: (l) => l.interestPaidTotal,
      render: (l) => (
        <span className="font-semibold text-emerald-700 tabular-nums">
          {formatINR(l.interestPaidTotal)}
        </span>
      ),
    },
    {
      key: "monthlyDue",
      header: "Monthly Due",
      align: "right",
      render: (l) => {
        const member = members.find((m) => m.id === l.memberId);
        const billing = member
          ? getMemberBillingForMonth(member, activeMonthIndex, loans)
          : null;
        return (
          <span className="font-semibold text-blue-700 tabular-nums">
            {billing ? formatINR(billing.totalPayable) : "—"}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      sortValue: (l) => l.status,
      render: (l) =>
        l.status === "Active" ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
            Active
          </span>
        ) : l.status === "Pending Approval" ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-semibold">
            Pending Approval
          </span>
        ) : l.status === "Rejected" ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 text-[11px] font-semibold">
            Rejected
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
            Settled
          </span>
        ),
    },
    ...(isAdmin
      ? [
          {
            key: "actions",
            header: "Actions",
            align: "right" as const,
            render: (l: Loan) => {
              const alreadyPaid = transactions.some(
                (t) =>
                  t.kind === "share" &&
                  t.memberId === l.memberId &&
                  t.monthIndex === activeMonthIndex
              );
              const canRecord =
                l.status === "Active" &&
                activeMonthIndex > l.issueMonthIndex &&
                !alreadyPaid;
              const canSettle =
                l.status === "Active" && activeMonthIndex >= l.issueMonthIndex;

              return (
                <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                  {l.status === "Pending Approval" &&
                    (onApproveLoan || onRejectLoan) && (
                      <>
                        {onApproveLoan && (
                          <button
                            type="button"
                            onClick={() =>
                              requireAdmin(() => onApproveLoan(l.id))
                            }
                            className="rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
                          >
                            Approve
                          </button>
                        )}
                        {onRejectLoan && (
                          <button
                            type="button"
                            onClick={() =>
                              requireAdmin(() => onRejectLoan(l.id))
                            }
                            className="rounded-md border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1 text-[11px] font-semibold text-red-700 cursor-pointer whitespace-nowrap"
                          >
                            Reject
                          </button>
                        )}
                      </>
                    )}
                  {l.status === "Active" && (
                    <>
                      <button
                        type="button"
                        disabled={!canRecord}
                        onClick={() =>
                          requireAdmin(() =>
                            onRecordLoanMonthlyPayment({
                              loanId: l.id,
                              monthIndex: activeMonthIndex,
                              method: l.method,
                            })
                          )
                        }
                        className="rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                      >
                        {alreadyPaid ? "Recorded" : "Record Payment"}
                      </button>
                      <button
                        type="button"
                        disabled={!canSettle}
                        onClick={() =>
                          requireAdmin(() =>
                            onSettleLoan({
                              loanId: l.id,
                              monthIndex: activeMonthIndex,
                              method: l.method,
                            })
                          )
                        }
                        className="rounded-md bg-blue-600 hover:bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                      >
                        Settle
                      </button>
                    </>
                  )}
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          requireAdmin(() => {
                            setEditingLoan(l);
                            setEditPrincipal(String(l.principal));
                            setEditIssueMonthIndex(l.issueMonthIndex);
                            setEditMethod("UPI");
                            setEditNote(l.note);
                            setEditError("");
                          })
                        }
                        className="rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-[11px] font-medium text-blue-700 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => requireAdmin(() => setDeletingLoan(l))}
                        className="rounded-md border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1 text-[11px] font-medium text-red-700 cursor-pointer"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <div className="p-5 lg:p-6 space-y-5 max-w-[1600px] mx-auto">
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Available Lendable Cash
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatINR(availableCash)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Total Loans
          </div>
          <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
            {formatINR(totalLoanAmount)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {totalBorrowersCount}{" "}
            {totalBorrowersCount === 1 ? "Borrower" : "Borrowers"}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Total Interest Earned
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatINR(metrics.totalInterestEarned)}
          </div>
        </div>
      </div>

      <DesktopTable
        rows={filteredLoans}
        columns={columns}
        rowKey={(l) => l.id}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by borrower, loan ID, or month..."
        defaultSortKey="month"
        defaultSortDirection="desc"
        filterControls={
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {(
              [
                { id: "All" as const, label: `All (${loans.length})` },
                { id: "Settled" as const, label: `Settled (${settledCount})` },
                { id: "Active" as const, label: `Active (${activeCount})` },
                ...(pendingCount > 0
                  ? [
                      {
                        id: "Pending Approval" as const,
                        label: `Pending (${pendingCount})`,
                      },
                    ]
                  : []),
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                  statusFilter === opt.id
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
        toolbarExtra={
          isAdmin ? (
            <button
              type="button"
              onClick={() => requireAdmin(onRequestCreateLoan)}
              className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 shadow-2xs transition cursor-pointer"
            >
              + Create Loan
            </button>
          ) : undefined
        }
      />

      {editingLoan && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setEditingLoan(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Edit Loan ({editingLoan.id})
                </h3>
                <p className="text-xs text-slate-500">
                  {editingLoan.memberName} &bull; {editingLoan.issueMonth}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLoan(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Loan Principal (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editPrincipal}
                  onChange={(e) => {
                    setEditPrincipal(e.target.value);
                    setEditError("");
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Loan Issue Month
                </label>
                <select
                  value={editIssueMonthIndex}
                  onChange={(e) => {
                    setEditIssueMonthIndex(Number(e.target.value));
                    setEditError("");
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {CYCLE_MONTHS.map((cm) => (
                    <option key={cm.code} value={cm.index}>
                      {cm.short}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Disbursement Mode
                </label>
                <select
                  value={editMethod}
                  onChange={(e) =>
                    setEditMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="UPI">UPI</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Remarks / Note
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              {editError && (
                <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {editError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingLoan(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setDeletingLoan(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl bg-white border border-red-200 shadow-xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-red-700">Delete Loan?</h3>
              <p className="text-xs text-slate-600 mt-1">
                Delete {deletingLoan.id} ({formatINR(deletingLoan.principal)}) for{" "}
                <strong>{deletingLoan.memberName}</strong>?
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingLoan(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteLoan(deletingLoan.id);
                  setDeletingLoan(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Loan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
