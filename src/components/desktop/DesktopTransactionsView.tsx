"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  formatINR,
  type Loan,
  type PaymentMethod,
  type Transaction,
  type TransactionKind,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";
import { FundLoanSummaryStrip } from "@/components/FundLoanSummaryStrip";
import { DesktopTable, type DesktopTableColumn } from "./DesktopTable";

interface DesktopTransactionsViewProps {
  transactions: Transaction[];
  loans?: Loan[];
  onNewPayment: () => void;
  onUpdateTransaction: (payload: {
    id: string;
    shareAmount: number;
    interestAmount: number;
    principalAmount: number;
    method: PaymentMethod;
    date: string;
    status: Transaction["status"];
    note: string;
  }) => void;
  onDeleteTransaction: (txId: string) => void;
}

export function DesktopTransactionsView({
  transactions,
  loans = [],
  onNewPayment,
  onUpdateTransaction,
  onDeleteTransaction,
}: DesktopTransactionsViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const [searchQuery, setSearchQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | TransactionKind>("all");
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editShare, setEditShare] = useState("0");
  const [editInterest, setEditInterest] = useState("0");
  const [editPrincipal, setEditPrincipal] = useState("0");
  const [editMethod, setEditMethod] = useState<PaymentMethod>("UPI");
  const [editDate, setEditDate] = useState("");
  const [editStatus, setEditStatus] = useState<Transaction["status"]>("Paid");
  const [editNote, setEditNote] = useState("");
  const [editError, setEditError] = useState("");
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      const matchesKind = kindFilter === "all" || t.kind === kindFilter;
      const matchesQuery =
        !q ||
        t.memberName.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.month.toLowerCase().includes(q) ||
        t.method.toLowerCase().includes(q) ||
        t.note.toLowerCase().includes(q);
      return matchesKind && matchesQuery;
    });
  }, [transactions, searchQuery, kindFilter]);

  const totalReceipts = filtered.reduce(
    (sum, t) => sum + (t.kind === "loan_issue" ? 0 : t.amount),
    0
  );

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const shareAmount = Math.max(0, Number(editShare) || 0);
    const interestAmount = Math.max(0, Number(editInterest) || 0);
    const principalAmount = Math.max(0, Number(editPrincipal) || 0);
    if (shareAmount + interestAmount + principalAmount <= 0) {
      setEditError("Total transaction amount must be greater than ₹0.");
      return;
    }
    onUpdateTransaction({
      id: editingTx.id,
      shareAmount,
      interestAmount,
      principalAmount,
      method: editMethod,
      date: editDate.trim() || editingTx.date,
      status: editStatus,
      note: editNote.trim() || editingTx.note,
    });
    setEditingTx(null);
  };

  const columns: DesktopTableColumn<Transaction>[] = [
    {
      key: "member",
      header: "Member",
      sortValue: (t) => t.memberName,
      render: (t) => (
        <div className="font-semibold text-slate-900">{t.memberName}</div>
      ),
    },
    {
      key: "id",
      header: "TXN ID",
      sortValue: (t) => t.id,
      render: (t) => (
        <span className="font-semibold text-blue-700 tabular-nums whitespace-nowrap">
          {t.id}
        </span>
      ),
    },
    {
      key: "month",
      header: "Month & Date",
      sortValue: (t) => t.monthIndex,
      render: (t) => (
        <div>
          <div className="font-medium text-slate-800 whitespace-nowrap">
            {t.month}
          </div>
          <div className="text-[11px] text-slate-500 whitespace-nowrap">
            {t.date}
          </div>
        </div>
      ),
    },
    {
      key: "mode",
      header: "Mode",
      align: "center",
      sortValue: (t) => t.method,
      render: (t) => (
        <span className="text-slate-700 whitespace-nowrap">{t.method}</span>
      ),
    },
    {
      key: "share",
      header: "Share",
      align: "right",
      sortValue: (t) => t.shareAmount,
      render: (t) => (
        <span className="tabular-nums text-slate-700">
          {t.shareAmount > 0 ? formatINR(t.shareAmount) : "—"}
        </span>
      ),
    },
    {
      key: "interest",
      header: "Interest",
      align: "right",
      sortValue: (t) => t.interestAmount,
      render: (t) => (
        <span className="tabular-nums text-emerald-700 font-medium">
          {t.interestAmount > 0 ? formatINR(t.interestAmount) : "—"}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Total Amount",
      align: "right",
      sortValue: (t) => t.amount,
      render: (t) => (
        <span
          className={`font-bold tabular-nums whitespace-nowrap ${
            t.kind === "loan_issue" ? "text-slate-800" : "text-emerald-700"
          }`}
        >
          {t.kind === "loan_issue" ? "-" : ""}
          {formatINR(t.amount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      sortValue: (t) => t.status,
      render: (t) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
            t.status === "Disbursed"
              ? "bg-blue-50 text-blue-700 border-blue-200"
              : "bg-emerald-50 text-emerald-700 border-emerald-200"
          }`}
        >
          {t.status}
        </span>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: "actions",
            header: "Actions",
            align: "right" as const,
            render: (t: Transaction) => (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    requireAdmin(() => {
                      setEditingTx(t);
                      setEditShare(String(t.shareAmount));
                      setEditInterest(String(t.interestAmount));
                      setEditPrincipal(String(t.principalAmount));
                      setEditMethod(t.method);
                      setEditDate(t.date);
                      setEditStatus(t.status);
                      setEditNote(t.note);
                      setEditError("");
                    })
                  }
                  className="rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => requireAdmin(() => setDeletingTx(t))}
                  className="rounded-md border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="p-5 lg:p-6 space-y-5 max-w-[1600px] mx-auto">
      <FundLoanSummaryStrip transactions={transactions} loans={loans} />
      <DesktopTable
        rows={filtered}
        columns={columns}
        rowKey={(t) => t.id}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by member, TXN ID, month, mode, or note..."
        defaultSortKey="month"
        defaultSortDirection="desc"
        filterControls={
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {(
              [
                { id: "all", label: "All Types" },
                { id: "share", label: "Collections" },
                { id: "loan_issue", label: "Loan Issued" },
                { id: "loan_settlement", label: "Settlements" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKindFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                  kindFilter === opt.id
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
              onClick={() => requireAdmin(onNewPayment)}
              className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 shadow-2xs transition cursor-pointer"
            >
              + New Payment
            </button>
          ) : undefined
        }
        footer={
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              Total Receipts ({filtered.length} Transactions)
            </span>
            <span className="text-sm font-bold text-emerald-700 tabular-nums">
              {formatINR(totalReceipts)}
            </span>
          </div>
        }
      />

      {editingTx && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setEditingTx(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Edit Transaction ({editingTx.id})
                </h3>
                <p className="text-xs text-slate-500">
                  {editingTx.memberName} &bull; {editingTx.month}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Share (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editShare}
                    onChange={(e) => setEditShare(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Interest (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editInterest}
                    onChange={(e) => setEditInterest(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Principal (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editPrincipal}
                    onChange={(e) => setEditPrincipal(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mode
                  </label>
                  <select
                    value={editMethod}
                    onChange={(e) =>
                      setEditMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as Transaction["status"])
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Disbursed">Disbursed</option>
                    <option value="Settled">Settled</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date
                </label>
                <input
                  type="text"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Note
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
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
                  onClick={() => setEditingTx(null)}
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

      {deletingTx && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setDeletingTx(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl bg-white border border-red-200 shadow-xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-red-700">
                Delete Transaction?
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Delete {deletingTx.id} ({formatINR(deletingTx.amount)}) for{" "}
                <strong>{deletingTx.memberName}</strong>?
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingTx(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTransaction(deletingTx.id);
                  setDeletingTx(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Transaction
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
