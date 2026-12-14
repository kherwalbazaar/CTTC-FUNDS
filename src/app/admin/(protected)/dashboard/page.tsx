"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatINR } from "@/data/members";
import {
  buildLoanDistributionSummary,
  buildMonthlyCollectionSeries,
} from "@/lib/analytics";
import type { AdminActivityLog } from "@/lib/server-admin";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import {
  CollectionSplitDonut,
  LoanDistributionCard,
  MonthlyCollectionChart,
} from "@/components/desktop/DesktopCharts";

export default function AdminDashboardPage() {
  const { members, loans, transactions } = useAdminWorkspace();
  const [activityLogs, setActivityLogs] = useState<AdminActivityLog[]>([]);

  const summary = buildLoanDistributionSummary(transactions, loans);
  const monthlySeries = buildMonthlyCollectionSeries(members, transactions);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/activity", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : { logs: [] }))
      .then((data: { logs?: AdminActivityLog[] }) => {
        if (active && Array.isArray(data.logs)) {
          setActivityLogs(data.logs.slice(0, 8));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [transactions.length, loans.length, members.length]);

  const kpis = [
    {
      label: "Total Members",
      value: String(members.length),
      sub: "Registered fund members",
      tone: "text-[#0a2c7a] border-blue-200 bg-blue-50/40",
    },
    {
      label: "Total Main Collection",
      value: formatINR(summary.totalCollectedShares),
      sub: "Cumulative share deposits",
      tone: "text-emerald-700 border-emerald-200 bg-emerald-50/40",
    },
    {
      label: "Total Interest Collection",
      value: formatINR(summary.totalInterestEarned),
      sub: "Cumulative 1% loan interest",
      tone: "text-blue-700 border-blue-200 bg-white",
    },
    {
      label: "Total Loans",
      value: `${summary.totalLoansCount} (${formatINR(summary.totalLoansIssuedPrincipal)})`,
      sub: `${summary.activeLoansCount} active • ${summary.settledLoansCount} settled`,
      tone: "text-slate-900 border-slate-200 bg-white",
    },
    {
      label: "Outstanding Loan Amount",
      value: formatINR(summary.activeUnpaidLoansTotal),
      sub: `${summary.activeBorrowersCount} active borrowers`,
      tone: "text-red-600 border-red-200 bg-red-50/30",
    },
    {
      label: "Total Transactions",
      value: String(transactions.length),
      sub: "Shares, disbursements & settlements",
      tone: "text-slate-900 border-slate-200 bg-white",
    },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Admin KPI Grid */}
      <section aria-label="Admin Financial Overview">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className={`rounded-xl border p-4 shadow-2xs ${kpi.tone}`}
            >
              <div className="text-xs font-semibold text-slate-500">
                {kpi.label}
              </div>
              <div className="text-xl sm:text-2xl font-bold mt-1 tabular-nums">
                {kpi.value}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{kpi.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Management Actions */}
      <section className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          Quick Management Actions
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/members"
            className="rounded-lg bg-[#1976f2] hover:bg-[#0e58cf] text-white text-xs font-semibold px-3.5 py-2 transition"
          >
            Manage Members
          </Link>
          <Link
            href="/admin/funds"
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 transition"
          >
            + Record Collection
          </Link>
          <Link
            href="/admin/loans"
            className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold px-3.5 py-2 transition"
          >
            + Manage / Create Loans
          </Link>
          <Link
            href="/admin/transactions"
            className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 transition"
          >
            Edit Transactions
          </Link>
          <Link
            href="/admin/interest"
            className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 transition"
          >
            Interest Rules &amp; Collection
          </Link>
          <Link
            href="/admin/settings"
            className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 transition"
          >
            Admin Accounts &amp; Logs
          </Link>
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8">
          <MonthlyCollectionChart series={monthlySeries} />
        </div>
        <div className="xl:col-span-4">
          <CollectionSplitDonut
            totalShares={summary.totalCollectedShares}
            totalInterest={summary.totalInterestEarned}
          />
        </div>
      </section>

      {/* Loan Distribution & Recent Activities */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5">
          <LoanDistributionCard
            loans={loans}
            availableCashBalance={summary.availableCashBalance}
            activeUnpaidLoansTotal={summary.activeUnpaidLoansTotal}
            settledPrincipalTotal={summary.settledPrincipalTotal}
          />
        </div>

        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Activities
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Latest administrator audit actions &amp; fund transactions
              </p>
            </div>
            <Link
              href="/admin/settings"
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Full Audit Log
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {activityLogs.length > 0 ? (
              activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {log.summary}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      By {log.loginId} &bull; {log.action}
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">
                    {log.createdAt
                      ? new Date(log.createdAt).toLocaleString()
                      : ""}
                  </span>
                </div>
              ))
            ) : (
              transactions.slice(0, 6).map((tx) => (
                <div
                  key={tx.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {tx.memberName} &bull; {tx.month}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {tx.id} &bull; {tx.method}
                    </div>
                  </div>
                  <span className="font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                    {formatINR(tx.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
