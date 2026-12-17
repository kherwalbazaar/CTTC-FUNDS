"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import {
  CYCLE_MONTHS,
  DEFAULT_MEMBER_MOBILE,
  buildMemberFundSchedule,
  formatINR,
  getCycleMonth,
  getMaxRecordableCycleMonthIndex,
  getMemberBillingForMonth,
  getMemberMobile,
  type CycleMonth,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";
import { DesktopTable, type DesktopTableColumn } from "./DesktopTable";

interface DesktopMemberDetailsViewProps {
  member: Member;
  activeMonthIndex: number;
  transactions: Transaction[];
  loans: Loan[];
  onBack: () => void;
  onUpdateMember: (payload: {
    id: number;
    name: string;
    mobile?: string;
    amount: number;
    note: string;
    status: Member["status"];
  }) => void;
  onDeleteMember: (memberId: number) => void;
  onUpsertMonthPayment: (payload: {
    memberId: number;
    monthIndex: number;
    shareAmount: number;
    interestAmount: number;
    method: PaymentMethod;
    note: string;
  }) => void;
}

interface MemberMonthRow {
  cm: CycleMonth;
  monthTx: Transaction | null;
  loanIssued: number;
  loanRepaid: number;
  runningLoanBalance: number;
  isPaid: boolean;
  shareAmount: number;
  interestAmount: number;
  payableTotal: number;
}

export function DesktopMemberDetailsView({
  member,
  activeMonthIndex,
  transactions,
  loans,
  onBack,
  onUpdateMember,
  onDeleteMember,
  onUpsertMonthPayment,
}: DesktopMemberDetailsViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const maxRecordableMonthIndex = useSyncExternalStore(
    () => () => {},
    () => getMaxRecordableCycleMonthIndex(activeMonthIndex),
    () => Math.min(CYCLE_MONTHS.length, activeMonthIndex + 1)
  );
  const billing = getMemberBillingForMonth(member, activeMonthIndex, loans);
  const fundSchedule = buildMemberFundSchedule(member, transactions, loans);
  const { summary } = fundSchedule;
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

  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "pending">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [showEditMember, setShowEditMember] = useState(false);
  const [editName, setEditName] = useState(member.name);
  const [editMobile, setEditMobile] = useState(getMemberMobile(member));
  const [editShare, setEditShare] = useState(String(member.amount));
  const [editNote, setEditNote] = useState(member.note);
  const [editStatus, setEditStatus] = useState<Member["status"]>(member.status);
  const [editError, setEditError] = useState("");
  const [showDeleteMember, setShowDeleteMember] = useState(false);

  const [editingMonthIndex, setEditingMonthIndex] = useState<number | null>(
    null
  );
  const [monthShareInput, setMonthShareInput] = useState("");
  const [monthInterestInput, setMonthInterestInput] = useState("");
  const [monthMethod, setMonthMethod] = useState<PaymentMethod>("UPI");
  const [monthNote, setMonthNote] = useState("");
  const [monthError, setMonthError] = useState("");

  const q = searchQuery.trim().toLowerCase();
  const rows: MemberMonthRow[] = CYCLE_MONTHS.map((cm, idx) => {
    const monthTx =
      memberTransactions.find(
        (t) => t.kind === "share" && t.monthIndex === cm.index
      ) ?? null;
    const scheduleRow = fundSchedule.rows[idx];
    return {
      cm,
      monthTx,
      loanIssued: scheduleRow.loanTaken,
      loanRepaid: scheduleRow.loanRepaid,
      runningLoanBalance: scheduleRow.runningLoanBalance,
      isPaid: scheduleRow.status === "Paid",
      shareAmount: scheduleRow.shareAmount,
      interestAmount: scheduleRow.monthlyInterest,
      payableTotal: scheduleRow.payable,
    };
  }).filter((row) => {
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "paid" && row.isPaid) ||
      (statusFilter === "pending" && !row.isPaid);
    const matchesSearch =
      !q ||
      row.cm.full.toLowerCase().includes(q) ||
      (row.monthTx?.method.toLowerCase().includes(q) ?? false);
    return matchesStatus && matchesSearch;
  });

  const openMonthModal = (monthIndex: number) => {
    requireAdmin(() => {
      const existing = memberTransactions.find(
        (t) => t.kind === "share" && t.monthIndex === monthIndex
      );
      const monthBilling = getMemberBillingForMonth(member, monthIndex, loans);
      setEditingMonthIndex(monthIndex);
      setMonthShareInput(
        String(existing ? existing.shareAmount : monthBilling.shareFee)
      );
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

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = editName.trim();
    const numericAmount = Number(editShare) || 0;
    if (!trimmedName) {
      setEditError("Member name is required.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setEditError("Monthly share fee must be greater than ₹0.");
      return;
    }
    onUpdateMember({
      id: member.id,
      name: trimmedName,
      mobile: editMobile.trim() || DEFAULT_MEMBER_MOBILE,
      amount: numericAmount,
      note: editNote.trim() || "Group fund member",
      status: editStatus,
    });
    setShowEditMember(false);
  };

  const handleMonthSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (editingMonthIndex === null) return;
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

  const columns: DesktopTableColumn<MemberMonthRow>[] = [
    {
      key: "month",
      header: "Cycle Month",
      sortValue: (r) => r.cm.index,
      render: (r) => (
        <div>
          <span className="font-semibold text-slate-900">{r.cm.full}</span>
          <span className="ml-2 text-[11px] text-slate-400">
            M{r.cm.index}
          </span>
        </div>
      ),
    },
    {
      key: "share",
      header: "Share Fee",
      align: "right",
      sortValue: (r) => r.shareAmount,
      render: (r) => (
        <span className="font-medium text-slate-800 tabular-nums">
          {formatINR(r.shareAmount)}
        </span>
      ),
    },
    {
      key: "loan",
      header: "Loan Issued",
      align: "right",
      sortValue: (r) => r.loanIssued,
      render: (r) =>
        r.loanIssued > 0 ? (
          <span className="font-semibold text-blue-700 tabular-nums">
            {formatINR(r.loanIssued)}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: "interest",
      header: "1% Interest",
      align: "right",
      sortValue: (r) => r.interestAmount,
      render: (r) =>
        r.interestAmount > 0 ? (
          <span className="font-medium text-amber-700 tabular-nums">
            {formatINR(r.interestAmount)}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: "balance",
      header: "Loan Balance",
      align: "right",
      sortValue: (r) => r.runningLoanBalance,
      render: (r) =>
        r.runningLoanBalance > 0 ? (
          <span className="font-medium text-slate-700 tabular-nums">
            {formatINR(r.runningLoanBalance)}
          </span>
        ) : r.loanRepaid > 0 ? (
          <span className="text-xs font-medium text-emerald-700">Settled</span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: "total",
      header: "Total Payable",
      align: "right",
      sortValue: (r) => r.payableTotal,
      render: (r) => (
        <span className="font-bold text-slate-900 tabular-nums">
          {formatINR(r.payableTotal)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      sortValue: (r) => (r.isPaid ? 1 : 0),
      render: (r) =>
        r.isPaid ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
            Paid
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold">
            Pending
          </span>
        ),
    },
    ...(isAdmin
      ? [
          {
            key: "actions",
            header: "Action",
            align: "right" as const,
            render: (r: MemberMonthRow) => {
              const canRecord = r.isPaid || r.cm.index <= maxRecordableMonthIndex;
              return (
                <button
                  type="button"
                  disabled={!canRecord}
                  title={
                    canRecord
                      ? r.isPaid
                        ? `Edit ${r.cm.short}`
                        : `Record ${r.cm.short}`
                      : `Locked until ${r.cm.short} (1st–10th collection window)`
                  }
                  onClick={() => openMonthModal(r.cm.index)}
                  className={
                    canRecord
                      ? "rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700 cursor-pointer"
                      : "rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-400 cursor-not-allowed opacity-70"
                  }
                >
                  {r.isPaid ? "Edit" : "Record"}
                </button>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <div className="p-5 lg:p-6 space-y-5 max-w-[1600px] mx-auto">
      {/* Top Action Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            &larr; Back
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {member.name}
              </h2>
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                  billing.activeLoans.length > 0
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {billing.activeLoans.length > 0
                  ? `${billing.activeLoans.length}Loans`
                  : "No any Loans"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-slate-500">
              <span>{member.note}</span>
              <span>&bull;</span>
              <span className="inline-flex items-center gap-1 font-semibold text-blue-700 tabular-nums">
                {getMemberMobile(member)}
              </span>
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                requireAdmin(() => {
                  setEditName(member.name);
                  setEditMobile(getMemberMobile(member));
                  setEditShare(String(member.amount));
                  setEditNote(member.note);
                  setEditStatus(member.status);
                  setEditError("");
                  setShowEditMember(true);
                })
              }
              className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 text-xs font-semibold text-blue-700 cursor-pointer"
            >
              Edit Member
            </button>
            <button
              type="button"
              onClick={() => requireAdmin(() => setShowDeleteMember(true))}
              className="rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-3.5 py-2 text-xs font-semibold text-red-700 cursor-pointer"
            >
              Delete Member
            </button>
          </div>
        )}
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Monthly Share Fee
          </div>
          <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatINR(summary.monthlyShareFee)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Total Paid</div>
          <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
            {formatINR(memberTotalPaid)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Loan Amount</div>
          <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatINR(summary.loanAmount)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">You will Get</div>
          <div
            className={`text-xl font-bold mt-1 tabular-nums ${
              summary.youWillGet < 0 ? "text-red-600" : "text-emerald-700"
            }`}
          >
            {formatINR(summary.youWillGet)}
          </div>
        </div>
      </div>

      {/* 12-Month Payment History Table */}
      <DesktopTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.cm.code}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search month or payment mode..."
        defaultSortKey="month"
        defaultSortDirection="asc"
        defaultPageSize={12}
        filterControls={
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {(
              [
                { id: "all", label: "All Months" },
                { id: "paid", label: "Paid" },
                { id: "pending", label: "Pending" },
              ] as const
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
      />

      {showEditMember && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setShowEditMember(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Edit Member Details
              </h3>
              <button
                type="button"
                onClick={() => setShowEditMember(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Member Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  placeholder={DEFAULT_MEMBER_MOBILE}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Share Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editShare}
                    onChange={(e) => setEditShare(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as Member["status"])
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Note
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
                  onClick={() => setShowEditMember(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setShowDeleteMember(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl bg-white border border-red-200 shadow-xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-red-700">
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
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMember(member.id);
                  setShowDeleteMember(false);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setEditingMonthIndex(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Payment &amp; Interest ({getCycleMonth(editingMonthIndex).short})
                </h3>
                <p className="text-xs text-slate-500">{member.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMonthIndex(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleMonthSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  placeholder={DEFAULT_MEMBER_MOBILE}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Share Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={monthShareInput}
                    onChange={(e) => setMonthShareInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Interest Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={monthInterestInput}
                    onChange={(e) => setMonthInterestInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={monthMethod}
                  onChange={(e) =>
                    setMonthMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Note
                </label>
                <input
                  type="text"
                  value={monthNote}
                  onChange={(e) => setMonthNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              {monthError && (
                <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {monthError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMonthIndex(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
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
