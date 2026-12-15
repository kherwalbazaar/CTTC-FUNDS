"use client";

import { useMemo, useState, type FormEvent } from "react";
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
import { usePermissions } from "@/lib/permissions";
import { DesktopTable, type DesktopTableColumn } from "./DesktopTable";

interface DesktopFundCollectionViewProps {
  members: Member[];
  activeMonthIndex: number;
  loans: Loan[];
  transactions: Transaction[];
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
  onDeleteTransaction: (txId: string) => void;
}

export function DesktopFundCollectionView({
  members,
  activeMonthIndex,
  loans,
  transactions,
  onAddPayment,
  onDeleteTransaction,
}: DesktopFundCollectionViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const [memberId, setMemberId] = useState<number>(sortedMembers[0]?.id ?? 0);
  const [monthIndex, setMonthIndex] = useState<number>(activeMonthIndex);
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [note, setNote] = useState<string>("Monthly share contribution");
  const [submittedInfo, setSubmittedInfo] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [monthFilter, setMonthFilter] = useState<number>(0);

  const selectedMember =
    sortedMembers.find((m) => m.id === memberId) ?? sortedMembers[0];
  const [customShare, setCustomShare] = useState<string | null>(null);
  const effectiveShare = customShare ?? String(selectedMember?.amount ?? "");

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
        (t) =>
          t.kind === "share" &&
          t.memberId === selectedMember.id &&
          t.monthIndex === monthIndex
      )
    : false;
  const numericShare = Number(effectiveShare) || 0;
  const totalPayable = numericShare + interestDue;

  const shareTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((t) => t.kind === "share")
      .filter((t) => {
        const matchesMonth =
          monthFilter === 0 || t.monthIndex === monthFilter;
        const matchesSearch =
          !q ||
          t.memberName.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q) ||
          t.month.toLowerCase().includes(q) ||
          t.method.toLowerCase().includes(q);
        return matchesMonth && matchesSearch;
      });
  }, [transactions, searchQuery, monthFilter]);

  const handleMemberChange = (nextId: number) => {
    setMemberId(nextId);
    setCustomShare(null);
    setSubmittedInfo(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    if (!Number.isFinite(numericShare) || numericShare <= 0) return;
    if (alreadyPaid) return;

    const targetName = selectedMember.name;
    const recordedAmount = totalPayable;
    const targetMonth = getCycleMonth(monthIndex).short;
    const paymentMode = method;

    requireAdmin(() => {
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
            `Recorded ${formatINR(recordedAmount)} (${targetMonth}) via ${paymentMode} for ${targetName}.`
          );
        }
      );
    });
  };

  const columns: DesktopTableColumn<Transaction>[] = [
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
      key: "member",
      header: "Member",
      sortValue: (t) => t.memberName,
      render: (t) => (
        <span className="font-semibold text-slate-900">{t.memberName}</span>
      ),
    },
    {
      key: "month",
      header: "Month",
      sortValue: (t) => t.monthIndex,
      render: (t) => (
        <span className="text-slate-700 whitespace-nowrap">{t.month}</span>
      ),
    },
    {
      key: "share",
      header: "Main Share",
      align: "right",
      sortValue: (t) => t.shareAmount,
      render: (t) => (
        <span className="font-medium text-slate-800 tabular-nums">
          {formatINR(t.shareAmount)}
        </span>
      ),
    },
    {
      key: "interest",
      header: "Interest",
      align: "right",
      sortValue: (t) => t.interestAmount,
      render: (t) => (
        <span className="font-medium text-emerald-700 tabular-nums">
          {formatINR(t.interestAmount)}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total Collected",
      align: "right",
      sortValue: (t) => t.amount,
      render: (t) => (
        <span className="font-bold text-slate-900 tabular-nums">
          {formatINR(t.amount)}
        </span>
      ),
    },
    {
      key: "mode",
      header: "Mode",
      align: "center",
      render: (t) => <span className="text-slate-600">{t.method}</span>,
    },
    ...(isAdmin
      ? [
          {
            key: "actions",
            header: "Action",
            align: "right" as const,
            render: (t: Transaction) => (
              <button
                type="button"
                onClick={() => requireAdmin(() => onDeleteTransaction(t.id))}
                className="rounded-md border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700 cursor-pointer"
              >
                Delete
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="p-5 lg:p-6 space-y-6 max-w-[1600px] mx-auto">
      {submittedInfo && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center justify-between text-xs font-semibold text-emerald-800">
          <span>{submittedInfo}</span>
          <button
            type="button"
            onClick={() => setSubmittedInfo(null)}
            className="hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Collection Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-4 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80">
            <h2 className="text-sm font-bold text-slate-900">
              Record Fund Collection
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Collect monthly share fee and 1% loan interest
            </p>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Member
              </label>
              <select
                value={selectedMember?.id ?? ""}
                onChange={(e) => handleMemberChange(Number(e.target.value))}
                disabled={sortedMembers.length === 0}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {sortedMembers.length === 0 ? (
                  <option value="">No members available</option>
                ) : (
                  sortedMembers.map((m, idx) => (
                    <option key={m.id} value={m.id}>
                      {idx + 1}. {m.name} ({formatINR(m.amount)})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cycle Month
                </label>
                <select
                  value={monthIndex}
                  onChange={(e) => {
                    setMonthIndex(Number(e.target.value));
                    setSubmittedInfo(null);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  {CYCLE_MONTHS.map((cm) => (
                    <option key={cm.index} value={cm.index}>
                      {cm.short}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Share Fee (₹)
              </label>
              <input
                type="number"
                min={1}
                required
                value={effectiveShare}
                onChange={(e) => setCustomShare(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-900 tabular-nums"
              />
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Monthly Share Fee</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatINR(numericShare)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>1% Loan Interest ({getCycleMonth(monthIndex).short})</span>
                <span className="font-semibold tabular-nums">
                  {formatINR(interestDue)}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-slate-200 font-bold text-slate-900 text-sm">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(totalPayable)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Remarks / Note
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800"
              />
            </div>

            {alreadyPaid && (
              <p className="rounded-lg bg-emerald-50 border border-emerald-300 px-3 py-2 text-xs font-semibold text-emerald-800">
                A payment is already recorded for this member and month.
              </p>
            )}

            <button
              type="submit"
              disabled={!selectedMember || alreadyPaid}
              className={
                alreadyPaid
                  ? "w-full rounded-lg bg-emerald-500 border border-emerald-600 text-white text-xs font-bold py-2.5 shadow-xs cursor-not-allowed"
                  : "w-full rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              }
            >
              {alreadyPaid ? "✓ Payment Already Recorded" : "Save Collection"}
            </button>
          </div>
        </form>

        {/* Fund Collection History Table */}
        <div className="xl:col-span-8">
          <DesktopTable
            rows={shareTransactions}
            columns={columns}
            rowKey={(t) => t.id}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search collection records..."
            defaultSortKey="month"
            defaultSortDirection="desc"
            filterControls={
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value={0}>All Months</option>
                {CYCLE_MONTHS.map((cm) => (
                  <option key={cm.index} value={cm.index}>
                    {cm.short}
                  </option>
                ))}
              </select>
            }
          />
        </div>
      </div>
    </div>
  );
}
