"use client";

import { useState, type FormEvent } from "react";
import {
  formatINR,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";

interface TransactionsViewProps {
  transactions: Transaction[];
  onNewPayment: () => void;
  onUpdateTransaction?: (payload: {
    id: string;
    shareAmount: number;
    interestAmount: number;
    principalAmount: number;
    method: PaymentMethod;
    date: string;
    status: Transaction["status"];
    note: string;
  }) => void;
  onDeleteTransaction?: (transactionId: string) => void;
}

export function TransactionsView({
  transactions,
  onNewPayment,
  onUpdateTransaction,
  onDeleteTransaction,
}: TransactionsViewProps) {
  const { requireAdmin } = usePermissions();
  const [query, setQuery] = useState("");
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

  const filtered = transactions.filter((t) => {
    const q = query.trim().toLowerCase();
    return (
      t.memberName.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q) ||
      t.month.toLowerCase().includes(q) ||
      t.method.toLowerCase().includes(q)
    );
  });

  const totalInflow = filtered.reduce(
    (sum, t) => sum + (t.kind === "loan_issue" ? 0 : t.amount),
    0
  );

  const openEditModal = (tx: Transaction) => {
    requireAdmin(() => {
      setEditingTx(tx);
      setEditShare(String(tx.shareAmount));
      setEditInterest(String(tx.interestAmount));
      setEditPrincipal(String(tx.principalAmount));
      setEditMethod(tx.method);
      setEditDate(tx.date);
      setEditStatus(tx.status);
      setEditNote(tx.note);
      setEditError("");
    });
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingTx || !onUpdateTransaction) return;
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

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-5xl mx-auto p-3 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <svg
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by member, TXN ID, month, or mode..."
              className="w-full bg-white text-slate-800 placeholder-slate-400 text-xs font-semibold pl-9 pr-3 py-2.5 rounded-full border border-blue-200 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>

          <button
            type="button"
            onClick={() => requireAdmin(onNewPayment)}
            className="bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold px-4 py-2.5 rounded-full shadow-sm transition cursor-pointer"
          >
            + New Payment
          </button>
        </div>

        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white grid grid-cols-[96px_1fr_76px_80px_74px] sm:grid-cols-[130px_1fr_110px_110px_96px] items-center px-3 sm:px-4 py-2.5 text-[10.5px] sm:text-xs font-extrabold">
            <div>TXN ID</div>
            <div>Member &amp; Month</div>
            <div className="text-center">Mode</div>
            <div className="text-right pr-2">Amount</div>
            <div className="text-center">Status</div>
          </div>

          <div className="divide-y divide-slate-200/90">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs font-bold text-slate-500">
                No matching transactions found.
              </div>
            ) : (
              filtered.map((t) => (
                <div
                  key={t.id}
                  className="px-3 sm:px-4 py-2 text-[11px] sm:text-xs odd:bg-white even:bg-[#f4f8ff] space-y-1.5"
                >
                  <div className="grid grid-cols-[96px_1fr_76px_80px_74px] sm:grid-cols-[130px_1fr_110px_110px_96px] items-center">
                    <div className="font-bold text-[#0a2c7a] truncate tabular-nums">
                      {t.id}
                    </div>
                    <div className="min-w-0 pr-2">
                      <div className="font-bold text-slate-900 truncate">
                        {t.memberName}
                      </div>
                      <div className="text-[10px] font-medium text-slate-500 truncate">
                        {t.month} &bull; {t.date}
                        {t.interestAmount > 0 &&
                          ` • incl. ${formatINR(t.interestAmount)} int`}
                      </div>
                    </div>
                    <div className="text-center font-semibold text-slate-700">
                      {t.method}
                    </div>
                    <div
                      className={`text-right pr-2 font-black tabular-nums ${
                        t.kind === "loan_issue"
                          ? "text-[#b45309]"
                          : "text-[#127a2a]"
                      }`}
                    >
                      {t.kind === "loan_issue" ? "-" : ""}
                      {formatINR(t.amount)}
                    </div>
                    <div className="flex justify-center">
                      <span
                        className={`inline-flex items-center gap-1 border text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          t.status === "Disbursed"
                            ? "bg-amber-100 text-amber-800 border-amber-300"
                            : "bg-[#dcfce7] text-[#15803d] border-emerald-300"
                        }`}
                      >
                        <span>{t.status === "Disbursed" ? "•" : "✓"}</span>
                        <span>{t.status}</span>
                      </span>
                    </div>
                  </div>

                  {(onUpdateTransaction || onDeleteTransaction) && (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                      <span className="text-[10px] text-slate-500 truncate">
                        {t.note}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onUpdateTransaction && (
                          <button
                            type="button"
                            onClick={() => openEditModal(t)}
                            className="rounded-full border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-[#0c3582] cursor-pointer"
                          >
                            Edit
                          </button>
                        )}
                        {onDeleteTransaction && (
                          <button
                            type="button"
                            onClick={() =>
                              requireAdmin(() => setDeletingTx(t))
                            }
                            className="rounded-full border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-700 cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="bg-[#dff7e7] border-t border-emerald-200 px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs sm:text-sm font-black text-[#0a2c7a]">
              Total Receipts ({filtered.length} Transactions)
            </span>
            <span className="text-base sm:text-xl font-black text-[#127a2a] tabular-nums">
              {formatINR(totalInflow)}
            </span>
          </div>
        </section>
      </main>

      {editingTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-tx-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setEditingTx(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-blue-200 shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 id="edit-tx-title" className="text-sm font-extrabold">
                  Edit Transaction ({editingTx.id})
                </h3>
                <p className="text-[11px] text-blue-100">
                  {editingTx.memberName} &bull; {editingTx.month}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="edit-tx-share"
                    className="block text-[11px] font-bold text-[#0c3582] mb-1"
                  >
                    Share (₹)
                  </label>
                  <input
                    id="edit-tx-share"
                    type="number"
                    min={0}
                    value={editShare}
                    onChange={(e) => {
                      setEditShare(e.target.value);
                      setEditError("");
                    }}
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-2.5 py-2 text-xs font-bold text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-tx-interest"
                    className="block text-[11px] font-bold text-[#0c3582] mb-1"
                  >
                    Interest (₹)
                  </label>
                  <input
                    id="edit-tx-interest"
                    type="number"
                    min={0}
                    value={editInterest}
                    onChange={(e) => {
                      setEditInterest(e.target.value);
                      setEditError("");
                    }}
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-2.5 py-2 text-xs font-bold text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-tx-principal"
                    className="block text-[11px] font-bold text-[#0c3582] mb-1"
                  >
                    Principal (₹)
                  </label>
                  <input
                    id="edit-tx-principal"
                    type="number"
                    min={0}
                    value={editPrincipal}
                    onChange={(e) => {
                      setEditPrincipal(e.target.value);
                      setEditError("");
                    }}
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-2.5 py-2 text-xs font-bold text-slate-900 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="edit-tx-method"
                    className="block text-[11px] font-bold text-[#0c3582] mb-1"
                  >
                    Mode
                  </label>
                  <select
                    id="edit-tx-method"
                    value={editMethod}
                    onChange={(e) =>
                      setEditMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-2.5 py-2 text-xs font-semibold text-slate-800"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="edit-tx-status"
                    className="block text-[11px] font-bold text-[#0c3582] mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="edit-tx-status"
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as Transaction["status"])
                    }
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-2.5 py-2 text-xs font-semibold text-slate-800"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Disbursed">Disbursed</option>
                    <option value="Settled">Settled</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-tx-date"
                  className="block text-[11px] font-bold text-[#0c3582] mb-1"
                >
                  Date
                </label>
                <input
                  id="edit-tx-date"
                  type="text"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-xs font-semibold text-slate-800"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-tx-note"
                  className="block text-[11px] font-bold text-[#0c3582] mb-1"
                >
                  Note
                </label>
                <input
                  id="edit-tx-note"
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-xs font-semibold text-slate-800"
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
                  onClick={() => setEditingTx(null)}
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

      {deletingTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-tx-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setDeletingTx(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm rounded-3xl bg-white border border-red-200 shadow-2xl p-5 space-y-4">
            <div>
              <h3 id="delete-tx-title" className="text-base font-extrabold text-red-700">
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
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTransaction?.(deletingTx.id);
                  setDeletingTx(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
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
