"use client";

import { useState } from "react";
import { formatINR, type Loan } from "@/data/members";
import type { MonthlyCollectionPoint } from "@/lib/analytics";

export function MonthlyCollectionChart({
  series,
}: {
  series: MonthlyCollectionPoint[];
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const maxVal = Math.max(
    1,
    ...series.map((p) => Math.max(p.total, p.sharePool))
  );

  const chartHeight = 200;
  const barWidth = 28;
  const gap = 22;
  const paddingLeft = 58;
  const paddingRight = 18;
  const paddingTop = 14;
  const paddingBottom = 34;
  const svgWidth =
    paddingLeft +
    paddingRight +
    series.length * barWidth +
    (series.length - 1) * gap;
  const svgHeight = paddingTop + chartHeight + paddingBottom;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const hoveredPoint =
    hoveredIndex !== null ? series[hoveredIndex] ?? null : null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Monthly Collection Trend (Oct 2026 &ndash; Sep 2027)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Actual main share collections vs 1% interest collected per cycle month
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
            Main Collection
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
            Interest Collection
          </span>
        </div>
      </div>

      {hoveredPoint ? (
        <div className="mb-3 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-900">
            {hoveredPoint.full}
          </span>
          <div className="flex items-center gap-4 tabular-nums">
            <span className="text-blue-700 font-semibold">
              Main: {formatINR(hoveredPoint.shares)}
            </span>
            <span className="text-emerald-700 font-semibold">
              Interest: {formatINR(hoveredPoint.interest)}
            </span>
            <span className="text-slate-900 font-bold">
              Total: {formatINR(hoveredPoint.total)}
            </span>
          </div>
        </div>
      ) : (
        <div className="mb-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs text-slate-500">
          Hover over any month bar to inspect main share and interest totals.
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full min-w-[540px] h-auto"
          role="img"
          aria-label="12-month collection chart"
        >
          {yTicks.map((ratio) => {
            const y = paddingTop + chartHeight * (1 - ratio);
            const value = Math.round(maxVal * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={svgWidth - paddingRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#64748b"
                  fontSize="10"
                >
                  {value >= 1000 ? `₹${Math.round(value / 1000)}k` : `₹${value}`}
                </text>
              </g>
            );
          })}

          {series.map((point, idx) => {
            const x = paddingLeft + idx * (barWidth + gap);
            const shareHeight = (point.shares / maxVal) * chartHeight;
            const interestHeight = (point.interest / maxVal) * chartHeight;
            const shareY = paddingTop + chartHeight - shareHeight;
            const interestY = shareY - interestHeight;
            const isHovered = hoveredIndex === idx;

            return (
              <g
                key={point.code}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <rect
                    x={x - 6}
                    y={paddingTop}
                    width={barWidth + 12}
                    height={chartHeight}
                    rx={4}
                    fill="#eff6ff"
                  />
                )}
                {point.shares > 0 && (
                  <rect
                    x={x}
                    y={shareY}
                    width={barWidth}
                    height={Math.max(2, shareHeight)}
                    rx={point.interest > 0 ? 0 : 4}
                    fill={isHovered ? "#1d4ed8" : "#2563eb"}
                  />
                )}
                {point.interest > 0 && (
                  <rect
                    x={x}
                    y={interestY}
                    width={barWidth}
                    height={Math.max(2, interestHeight)}
                    rx={4}
                    fill={isHovered ? "#059669" : "#10b981"}
                  />
                )}
                {point.total === 0 && (
                  <rect
                    x={x}
                    y={paddingTop + chartHeight - 2}
                    width={barWidth}
                    height={2}
                    fill="#cbd5e1"
                  />
                )}
                <text
                  x={x + barWidth / 2}
                  y={paddingTop + chartHeight + 18}
                  textAnchor="middle"
                  fill={isHovered ? "#0f172a" : "#64748b"}
                  fontSize="10"
                  fontWeight={isHovered ? "700" : "500"}
                >
                  {point.short.split(" ")[0]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function CollectionSplitDonut({
  totalShares,
  totalInterest,
}: {
  totalShares: number;
  totalInterest: number;
}) {
  const total = totalShares + totalInterest;
  const sharePct = total > 0 ? Math.round((totalShares / total) * 100) : 0;
  const interestPct = total > 0 ? 100 - sharePct : 0;

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const interestStroke =
    total > 0 ? (totalInterest / total) * circumference : 0;
  const sharesStroke = total > 0 ? circumference - interestStroke : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex flex-col justify-between">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          Main vs Interest Collection
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Share capital compared with 1% loan interest revenue
        </p>
      </div>

      <div className="my-5 flex items-center justify-center">
        <div className="relative w-40 h-40">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="16"
            />
            {total > 0 && (
              <>
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="16"
                  strokeDasharray={`${sharesStroke} ${circumference}`}
                  strokeDashoffset="0"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="16"
                  strokeDasharray={`${interestStroke} ${circumference}`}
                  strokeDashoffset={-sharesStroke}
                />
              </>
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Total Fund
            </span>
            <span className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
              {formatINR(total)}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" />
            Main Collection
          </span>
          <span className="font-bold text-slate-900 tabular-nums">
            {formatINR(totalShares)} ({sharePct}%)
          </span>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
            Interest Collection
          </span>
          <span className="font-bold text-emerald-700 tabular-nums">
            {formatINR(totalInterest)} ({interestPct}%)
          </span>
        </div>
      </div>
    </div>
  );
}

export function LoanDistributionCard({
  loans,
  availableCashBalance,
  activeUnpaidLoansTotal,
  settledPrincipalTotal,
}: {
  loans: Loan[];
  availableCashBalance: number;
  activeUnpaidLoansTotal: number;
  settledPrincipalTotal: number;
}) {
  const activeLoans = loans.filter((l) => l.status === "Active");
  const borrowerTotals = new Map<string, number>();
  for (const loan of activeLoans) {
    borrowerTotals.set(
      loan.memberName,
      (borrowerTotals.get(loan.memberName) ?? 0) + loan.principal
    );
  }
  const topBorrowers = Array.from(borrowerTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const poolTotal = Math.max(1, availableCashBalance + activeUnpaidLoansTotal);
  const utilizedPct = Math.min(
    100,
    Math.round((activeUnpaidLoansTotal / poolTotal) * 100)
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Loan Distribution &amp; Pool Utilization
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Outstanding active loans vs available lendable fund cash
          </p>
        </div>
        <span className="rounded-md bg-blue-50 border border-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700 tabular-nums">
          {utilizedPct}% Utilized
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="h-3 rounded-full bg-slate-100 overflow-hidden flex">
          <div
            className="h-full bg-blue-600 transition-all"
            style={{ width: `${utilizedPct}%` }}
          />
          <div
            className="h-full bg-emerald-500 transition-all"
            style={{ width: `${Math.max(0, 100 - utilizedPct)}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
          <span>
            <strong className="text-blue-700">Outstanding Loans:</strong>{" "}
            {formatINR(activeUnpaidLoansTotal)}
          </span>
          <span>
            <strong className="text-emerald-700">Available Cash:</strong>{" "}
            {formatINR(availableCashBalance)}
          </span>
          <span>
            <strong className="text-slate-700">Settled Principal:</strong>{" "}
            {formatINR(settledPrincipalTotal)}
          </span>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-3">
        <div className="text-xs font-semibold text-slate-700 mb-2.5">
          Active Borrowers ({topBorrowers.length})
        </div>
        {topBorrowers.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            No active loans currently outstanding.
          </p>
        ) : (
          <div className="space-y-2.5">
            {topBorrowers.map(([name, amount]) => {
              const pct =
                activeUnpaidLoansTotal > 0
                  ? Math.round((amount / activeUnpaidLoansTotal) * 100)
                  : 0;
              return (
                <div key={name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 truncate pr-2">
                      {name}
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                      {formatINR(amount)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
