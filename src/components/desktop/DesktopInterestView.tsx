"use client";

import { useMemo, useState } from "react";
import {
  computeFundMetrics,
  computeMonthlyInterest,
  formatINR,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import { DesktopTable, type DesktopTableColumn } from "./DesktopTable";

interface DesktopInterestViewProps {
  members: Member[];
  activeMonthIndex?: number;
  loans: Loan[];
  transactions: Transaction[];
  onRecordLoanMonthlyPayment?: (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => void;
  onOpenMemberDetails: (memberId: number) => void;
}

export function DesktopInterestView({
  members,
  loans,
  transactions,
  onOpenMemberDetails,
}: DesktopInterestViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Active" | "Settled">(
    "all"
  );

  const metrics = computeFundMetrics(transactions, loans);
  const activeLoans = loans.filter((l) => l.status === "Active");
  const expectedMonthlyInterest = computeMonthlyInterest(
    metrics.activeUnpaidLoansTotal
  );

  const filteredLoans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return loans
      .filter((l) => statusFilter === "all" || l.status === statusFilter)
      .filter(
        (l) =>
          !q ||
          l.memberName.toLowerCase().includes(q) ||
          l.id.toLowerCase().includes(q) ||
          l.interestStartMonth.toLowerCase().includes(q)
      );
  }, [loans, statusFilter, searchQuery]);

  const columns: DesktopTableColumn<Loan>[] = [
    {
      key: "loanId",
      header: "Loan ID",
      align: "left",
      headerClassName: "w-1/5",
      cellClassName: "w-1/5",
      sortValue: (l) => l.id,
      render: (l) => (
        <span className="font-semibold text-blue-700 tabular-nums whitespace-nowrap">
          {l.id}
        </span>
      ),
    },
    {
      key: "member",
      header: "Member",
      align: "center",
      headerClassName: "w-1/5",
      cellClassName: "w-1/5",
      sortValue: (l) => l.memberName,
      render: (l) => (
        <button
          type="button"
          onClick={() => onOpenMemberDetails(l.memberId)}
          className="font-semibold text-slate-900 hover:text-blue-700 text-center cursor-pointer whitespace-nowrap"
        >
          {l.memberName}
        </button>
      ),
    },
    {
      key: "principal",
      header: "Principal",
      align: "center",
      headerClassName: "w-1/5",
      cellClassName: "w-1/5",
      sortValue: (l) => l.principal,
      render: (l) => (
        <span className="font-medium text-slate-800 tabular-nums whitespace-nowrap">
          {formatINR(l.principal)}
        </span>
      ),
    },
    {
      key: "startMonth",
      header: "Starts From",
      align: "center",
      headerClassName: "w-1/5",
      cellClassName: "w-1/5",
      sortValue: (l) => l.interestStartMonthIndex,
      render: (l) => (
        <span className="text-slate-700 whitespace-nowrap">
          {l.interestStartMonth}
        </span>
      ),
    },
    {
      key: "collected",
      header: "Interest Collected",
      align: "right",
      headerClassName: "w-1/5",
      cellClassName: "w-1/5",
      sortValue: (l) => l.interestPaidTotal,
      render: (l) => (
        <span className="font-bold text-emerald-700 tabular-nums whitespace-nowrap">
          {formatINR(l.interestPaidTotal)}
        </span>
      ),
    },
  ];

  const totalMembersCount = members.length;

  return (
    <div className="p-4 sm:p-5 lg:p-6 space-y-5 max-w-[1600px] mx-auto">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Total Interest Earned
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatINR(metrics.totalInterestEarned)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Monthly 1% Run-Rate
          </div>
          <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
            {formatINR(expectedMonthlyInterest)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Interest-Bearing Loans
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {activeLoans.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Avg Interest / Member
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatINR(
              totalMembersCount > 0
                ? Math.round(metrics.totalInterestEarned / totalMembersCount)
                : 0
            )}
          </div>
        </div>
      </div>

      <DesktopTable
        rows={filteredLoans}
        columns={columns}
        rowKey={(l) => l.id}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search interest records by member or loan ID..."
        defaultSortKey="collected"
        defaultSortDirection="desc"
        filterControls={
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {(
              [
                { id: "all", label: "All Loans" },
                { id: "Active", label: "Active" },
                { id: "Settled", label: "Settled" },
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
    </div>
  );
}
