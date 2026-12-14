"use client";

import { useMemo, useState } from "react";
import {
  computeFundMetrics,
  computeMonthlyInterest,
  formatINR,
  getCycleMonth,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";
import { DesktopTable, type DesktopTableColumn } from "./DesktopTable";

interface DesktopInterestViewProps {
  members: Member[];
  activeMonthIndex: number;
  loans: Loan[];
  transactions: Transaction[];
  onRecordLoanMonthlyPayment: (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => void;
  onOpenMemberDetails: (memberId: number) => void;
}

export function DesktopInterestView({
  members,
  activeMonthIndex,
  loans,
  transactions,
  onRecordLoanMonthlyPayment,
  onOpenMemberDetails,
}: DesktopInterestViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Active" | "Settled">(
    "all"
  );

  const metrics = computeFundMetrics(transactions, loans);
  const activeLoans = loans.filter((l) => l.status === "Active");
  const expectedMonthlyInterest = computeMonthlyInterest(
    metrics.activeUnpaidLoansTotal
  );
  const activeMonthLabel = getCycleMonth(activeMonthIndex).short;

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
      sortValue: (l) => l.memberName,
      render: (l) => (
        <button
          type="button"
          onClick={() => onOpenMemberDetails(l.memberId)}
          className="font-semibold text-slate-900 hover:text-blue-700 text-left cursor-pointer"
        >
          {l.memberName}
        </button>
      ),
    },
    {
      key: "principal",
      header: "Principal",
      align: "right",
      sortValue: (l) => l.principal,
      render: (l) => (
        <span className="font-medium text-slate-800 tabular-nums">
          {formatINR(l.principal)}
        </span>
      ),
    },
    {
      key: "monthlyInterest",
      header: "1% Monthly Rate",
      align: "right",
      sortValue: (l) => l.monthlyInterest,
      render: (l) => (
        <span className="font-semibold text-blue-700 tabular-nums">
          {formatINR(l.monthlyInterest)}/mo
        </span>
      ),
    },
    {
      key: "startMonth",
      header: "Starts From",
      sortValue: (l) => l.interestStartMonthIndex,
      render: (l) => (
        <span className="text-slate-700 whitespace-nowrap">
          {l.interestStartMonth}
        </span>
      ),
    },
    {
      key: "monthsPaid",
      header: "Months Paid",
      align: "center",
      sortValue: (l) => l.monthsInterestPaid,
      render: (l) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold tabular-nums">
          {l.monthsInterestPaid}
        </span>
      ),
    },
    {
      key: "collected",
      header: "Interest Collected",
      align: "right",
      sortValue: (l) => l.interestPaidTotal,
      render: (l) => (
        <span className="font-bold text-emerald-700 tabular-nums">
          {formatINR(l.interestPaidTotal)}
        </span>
      ),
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
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
            Settled
          </span>
        ),
    },
    ...(isAdmin
      ? [
          {
            key: "action",
            header: "Action",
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

              return l.status === "Active" ? (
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
                  {alreadyPaid
                    ? `Paid (${activeMonthLabel})`
                    : `Collect (${activeMonthLabel})`}
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">Completed</span>
              );
            },
          },
        ]
      : []),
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
