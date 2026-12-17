"use client";

import { useState } from "react";
import {
  downloadMembersCSV,
  formatINR,
  formatReportMonthLabel,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import {
  buildLoanDistributionSummary,
  buildMemberContributionRows,
  buildMonthlyCollectionSeries,
  type MemberContributionRow,
  type MonthlyCollectionPoint,
} from "@/lib/analytics";
import {
  CollectionSplitDonut,
  LoanDistributionCard,
  MonthlyCollectionChart,
} from "./DesktopCharts";
import { FundLoanSummaryStrip } from "@/components/FundLoanSummaryStrip";
import { DesktopTable, type DesktopTableColumn } from "./DesktopTable";

interface DesktopReportsViewProps {
  members: Member[];
  activeMonthIndex: number;
  transactions: Transaction[];
  loans: Loan[];
  onOpenMemberDetails: (memberId: number) => void;
}

export function DesktopReportsView({
  members,
  activeMonthIndex,
  transactions,
  loans,
  onOpenMemberDetails,
}: DesktopReportsViewProps) {
  const [memberSearch, setMemberSearch] = useState("");
  const summary = buildLoanDistributionSummary(transactions, loans);
  const monthlySeries = buildMonthlyCollectionSeries(members, transactions);
  const collectedMonthsLabel = String(
    monthlySeries.filter((p) => p.shares > 0).length
  ).padStart(2, "0");
  const q = memberSearch.trim().toLowerCase();
  const contributionRows = buildMemberContributionRows(
    members,
    transactions,
    loans,
    activeMonthIndex
  ).filter((r) => !q || r.member.name.toLowerCase().includes(q));

  const monthColumns: DesktopTableColumn<MonthlyCollectionPoint>[] = [
    {
      key: "index",
      header: "Month",
      sortValue: (p) => p.index,
      render: (p) => (
        <span className="font-semibold text-slate-900">
          {formatReportMonthLabel(p.short)}
        </span>
      ),
    },
    {
      key: "shares",
      header: "Main Collection",
      align: "right",
      sortValue: (p) => p.shares,
      render: (p) => (
        <span className="font-medium text-blue-700 tabular-nums">
          {formatINR(p.shares)}
        </span>
      ),
    },
    {
      key: "interest",
      header: "Interest Collection",
      align: "right",
      sortValue: (p) => p.interest,
      render: (p) => (
        <span className="font-medium text-emerald-700 tabular-nums">
          {formatINR(p.interest)}
        </span>
      ),
    },
    {
      key: "loanIssued",
      header: "Loans Issued",
      align: "right",
      sortValue: (p) => p.loanIssued,
      render: (p) => (
        <span className="text-slate-700 tabular-nums">
          {p.loanIssued > 0 ? formatINR(p.loanIssued) : "—"}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total Inflow",
      align: "right",
      sortValue: (p) => p.total,
      render: (p) => (
        <span className="font-bold text-slate-900 tabular-nums">
          {formatINR(p.total)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (p) => {
        const isPaid = p.sharePool > 0 && p.shares >= p.sharePool;
        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
              isPaid
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : p.shares > 0
                  ? "bg-yellow-50 text-amber-800 border-amber-200"
                  : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            {isPaid ? "Complete" : p.shares > 0 ? "Partial" : "Upcoming"}
          </span>
        );
      },
    },
  ];

  const memberColumns: DesktopTableColumn<MemberContributionRow>[] = [
    {
      key: "name",
      header: "Member",
      sortValue: (r) => r.member.name,
      render: (r) => (
        <span className="font-semibold text-slate-900">{r.member.name}</span>
      ),
    },
    {
      key: "monthlyShare",
      header: "Monthly Share",
      align: "right",
      sortValue: (r) => r.monthlyShare,
      render: (r) => (
        <span className="tabular-nums text-slate-700">
          {formatINR(r.monthlyShare)}
        </span>
      ),
    },
    {
      key: "accumulatedShare",
      header: "Accumulated Share",
      align: "right",
      sortValue: (r) => r.accumulatedShare,
      render: (r) => (
        <span className="font-medium text-blue-700 tabular-nums">
          {formatINR(r.accumulatedShare)}
        </span>
      ),
    },
    {
      key: "interestShare",
      header: "Interest Share",
      align: "right",
      sortValue: (r) => r.interestShare,
      render: (r) => (
        <span className="font-medium text-emerald-700 tabular-nums">
          {formatINR(r.interestShare)}
        </span>
      ),
    },
    {
      key: "activeLoan",
      header: "Active Loan",
      align: "right",
      sortValue: (r) => r.activeLoanAmount,
      render: (r) => (
        <span className="tabular-nums text-slate-700">
          {r.activeLoanAmount > 0 ? formatINR(r.activeLoanAmount) : "—"}
        </span>
      ),
    },
    {
      key: "netEntitlement",
      header: "Net Entitlement",
      align: "right",
      sortValue: (r) => r.netEntitlement,
      render: (r) => (
        <span
          className={`font-bold tabular-nums ${
            r.netEntitlement < 0 ? "text-red-600" : "text-emerald-700"
          }`}
        >
          {formatINR(r.netEntitlement)}
        </span>
      ),
    },
  ];

  return (
    <div className="p-5 lg:p-6 space-y-6 max-w-[1600px] mx-auto">
      <FundLoanSummaryStrip transactions={transactions} loans={loans} />

      {/* Top 4 KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Total Collected Shares
          </div>
          <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
            {formatINR(summary.totalCollectedShares)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Interest Pool (1%/mo)
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatINR(summary.totalInterestEarned)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Outstanding Loans
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatINR(summary.activeUnpaidLoansTotal)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Available Fund Cash
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatINR(summary.availableCashBalance)}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8">
          <MonthlyCollectionChart series={monthlySeries} />
        </div>
        <div className="xl:col-span-4">
          <CollectionSplitDonut
            totalShares={summary.totalCollectedShares}
            totalInterest={summary.totalInterestEarned}
          />
        </div>
      </div>

      <LoanDistributionCard
        loans={loans}
        availableCashBalance={summary.availableCashBalance}
        activeUnpaidLoansTotal={summary.activeUnpaidLoansTotal}
        settledPrincipalTotal={summary.settledPrincipalTotal}
      />

      {/* Monthly Financial Summary */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            {collectedMonthsLabel}-Month Financial Summary
          </h2>
          <button
            type="button"
            onClick={() => downloadMembersCSV(members, loans, activeMonthIndex)}
            className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-2xs cursor-pointer"
          >
            Export Members CSV
          </button>
        </div>
        <DesktopTable
          rows={monthlySeries}
          columns={monthColumns}
          rowKey={(p) => p.code}
          defaultSortKey="index"
          defaultSortDirection="asc"
          defaultPageSize={12}
        />
      </div>

      {/* Member Contribution Analysis */}
      <div className="space-y-2">
        <h2 className="text-sm font-bold text-slate-900">
          Member Contribution Analysis
        </h2>
        <DesktopTable
          rows={contributionRows}
          columns={memberColumns}
          rowKey={(r) => r.member.id}
          searchQuery={memberSearch}
          onSearchChange={setMemberSearch}
          searchPlaceholder="Filter member contribution..."
          defaultSortKey="accumulatedShare"
          defaultSortDirection="desc"
          onRowClick={(r) => onOpenMemberDetails(r.member.id)}
        />
      </div>
    </div>
  );
}
