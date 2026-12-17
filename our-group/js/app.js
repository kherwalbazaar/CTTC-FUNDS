import {
  CYCLE_MONTHS,
  calculateMemberFundSchedule,
  computeGroupSummary,
  distributeGroupInterest,
  formatINR,
  getLoanEligibility,
} from "./calculations.js";
import { hydrateLoanBadges, renderLoanBadgeCanvas } from "./components/loanBadge.js";
import {
  generateUniqueTxnId,
  loadFundState,
  resetFundState,
  saveFundState,
} from "./storage.js";

// Re-export calculation functions for clean modular inspection/testing
export { calculateMemberFundSchedule, getLoanEligibility, distributeGroupInterest };

const state = {
  data: loadFundState(),
  view: "dashboard", // "dashboard" | "members" | "member-details" | "loan" | "reports"
  selectedMemberId: 1,
  memberSearch: "",
  memberSort: "share-desc",
  txSearch: "",
  txKindFilter: "all",
  txMonthFilter: "all",
  loanFormMemberId: 1,
  loanFormMonthIndex: 3,
  loanFormAmount: "",
  loanFormMethod: "Bank Transfer",
  loanFormNote: "",
  modalMonthIndex: null,
  toast: null,
};

let toastTimer = null;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getSortedMembers(members, sortMode = "share-desc") {
  const copy = [...members];
  switch (sortMode) {
    case "share-asc":
      return copy.sort(
        (a, b) => a.monthlyShareFee - b.monthlyShareFee || a.id - b.id
      );
    case "name-asc":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "share-desc":
    default:
      return copy.sort(
        (a, b) => b.monthlyShareFee - a.monthlyShareFee || a.id - b.id
      );
  }
}

function showToast(message, tone = "emerald") {
  state.toast = { message, tone };
  renderToast();
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    state.toast = null;
    renderToast();
  }, 3200);
}

function renderToast() {
  const host = document.getElementById("toast-host");
  if (!host) return;
  if (!state.toast) {
    host.innerHTML = "";
    return;
  }
  const palette =
    state.toast.tone === "rose"
      ? "border-rose-300 bg-rose-50 text-rose-800"
      : "border-emerald-300 bg-emerald-50 text-emerald-800";
  host.innerHTML = `
    <div class="pointer-events-auto rounded-xl border ${palette} px-4 py-2.5 text-xs font-semibold shadow-lg">
      ${escapeHtml(state.toast.message)}
    </div>
  `;
}

function commitData(nextData) {
  state.data = nextData;
  saveFundState(nextData);
}

function syncShareTransactionForMonth(member, monthIndex, method) {
  const cm = CYCLE_MONTHS.find((m) => m.index === monthIndex);
  if (!cm) return;
  const entry = member.schedule[monthIndex - 1];
  if (!entry) return;

  const sched = calculateMemberFundSchedule(member);
  const row = sched.rows[monthIndex - 1];
  const existingIdx = state.data.transactions.findIndex(
    (t) =>
      t.kind === "share" &&
      t.memberId === member.id &&
      t.monthIndex === monthIndex
  );

  if (entry.status === "Paid") {
    const day = String(9 + member.id).padStart(2, "0");
    const payMethod = method || member.preferredMethod || "UPI";
    if (existingIdx >= 0) {
      state.data.transactions[existingIdx] = {
        ...state.data.transactions[existingIdx],
        shareAmount: member.monthlyShareFee,
        interestAmount: row.monthlyInterest,
        amount: row.payable,
        method: payMethod,
        status: "Paid",
        note:
          row.monthlyInterest > 0
            ? "Monthly share + 1% interest"
            : member.settlementNote || "Monthly share settled in full",
      };
    } else {
      const txnId = generateUniqueTxnId(
        `TXN-${cm.code}-`,
        state.data.transactions,
        member.id
      );
      state.data.transactions.unshift({
        id: txnId,
        kind: "share",
        memberId: member.id,
        memberName: member.name,
        monthIndex: cm.index,
        month: cm.short,
        date: `${day} ${cm.short}`,
        method: payMethod,
        shareAmount: member.monthlyShareFee,
        interestAmount: row.monthlyInterest,
        principalAmount: 0,
        amount: row.payable,
        status: "Paid",
        note:
          row.monthlyInterest > 0
            ? "Monthly share + 1% interest"
            : member.settlementNote || "Monthly share settled in full",
      });
    }
  } else if (existingIdx >= 0) {
    state.data.transactions.splice(existingIdx, 1);
  }
}

/**
 * Re-syncs all existing "Paid" share transactions for a member after a loan or
 * repayment changes their subsequent monthly interest amounts.
 */
function resyncMemberPaidTransactions(member) {
  for (const cm of CYCLE_MONTHS) {
    const entry = member.schedule[cm.index - 1];
    if (entry?.status === "Paid") {
      syncShareTransactionForMonth(member, cm.index);
    }
  }
}

function updateSidebarNav() {
  const navButtons = document.querySelectorAll("[data-nav-view]");
  for (const btn of navButtons) {
    const target = btn.getAttribute("data-nav-view");
    const isActive =
      target === state.view ||
      (target === "members" && state.view === "member-details");
    btn.className = isActive
      ? "w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 text-white shadow-xs transition cursor-pointer"
      : "w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer";
  }

  const pageTitle = document.getElementById("page-title");
  const pageSubtitle = document.getElementById("page-subtitle");
  if (!pageTitle || !pageSubtitle) return;

  const titles = {
    dashboard: [
      "Group Summary Dashboard",
      "Our Group • October 2026 – September 2027",
    ],
    members: [
      "Members Directory",
      "15 Members • Sorted High-to-Low by Monthly Share Fee",
    ],
    "member-details": [
      "Member Fund Schedule",
      "Next-Month 1% Arrears Interest & Eligibility Breakdown",
    ],
    loan: [
      "Loan Management (Admin)",
      "Issue Loans with Live Eligibility Limit Validation",
    ],
    reports: [
      "Reports & Transactions",
      "Full Transaction Ledger & Proportional Interest Payouts",
    ],
  };

  const [title, sub] = titles[state.view] || titles.dashboard;
  pageTitle.textContent = title;
  pageSubtitle.textContent = sub;
}

function renderDashboard(summary) {
  const sortedMembers = getSortedMembers(state.data.members, "share-desc");
  const activeBorrowers = sortedMembers
    .map((member) => ({
      member,
      result: summary.distribution.memberResults.get(member.id),
    }))
    .filter(({ result }) => result && result.schedule.summary.loanAmount > 0);

  const recentTxs = state.data.transactions.slice(0, 8);

  return `
    <div class="space-y-6">
      <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div class="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Members</div>
          <div class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">${summary.totalMembers}</div>
          <div class="mt-1 text-xs text-slate-500">Cycle: Oct 2026 – Sep 2027</div>
        </div>

        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-xs">
          <div class="text-xs font-semibold uppercase tracking-wider text-emerald-700">Monthly Share Collection</div>
          <div class="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">${formatINR(summary.monthlyShareCollection)}</div>
          <div class="mt-1 text-xs text-emerald-700/80">100% monthly share target</div>
        </div>

        <div class="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-xs">
          <div class="text-xs font-semibold uppercase tracking-wider text-amber-800">Total Active Loans</div>
          <div class="mt-2 text-2xl font-bold text-amber-700 tabular-nums">${formatINR(summary.totalActiveLoans)}</div>
          <div class="mt-1 text-xs text-amber-800/80">${activeBorrowers.length} active borrowers</div>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div class="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Interest Collected</div>
          <div class="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">${formatINR(summary.totalInterestCollected)}</div>
          <div class="mt-1 text-xs text-slate-500">1% arrears interest pool</div>
        </div>
      </section>

      <section class="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div class="xl:col-span-5 rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex flex-col">
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold text-slate-900">Active Loan Holders</h2>
              <p class="text-xs text-slate-500">Click any member to inspect schedule &amp; limit</p>
            </div>
            <button
              type="button"
              data-go-view="loan"
              class="rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-800 cursor-pointer"
            >
              + Issue Loan
            </button>
          </div>
          <div class="divide-y divide-slate-100">
            ${
              activeBorrowers.length === 0
                ? `<div class="p-8 text-center text-xs text-slate-500">No active loans currently outstanding.</div>`
                : activeBorrowers
                    .map(({ member, result }) => {
                      const loanAmt = result.schedule.summary.loanAmount;
                      const elig = result.eligibility;
                      return `
                        <button
                          type="button"
                          data-open-member="${member.id}"
                          class="w-full px-5 py-3.5 text-left hover:bg-slate-50 transition flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div class="min-w-0">
                            <div class="text-sm font-semibold text-slate-900 truncate">${escapeHtml(member.name)}</div>
                            <div class="text-xs mt-0.5 ${elig.remainingLoanAvailable > 0 ? "text-emerald-700" : "text-rose-600"}">
                              ${
                                elig.remainingLoanAvailable > 0
                                  ? `You can take ${formatINR(elig.remainingLoanAvailable)} more`
                                  : `Loan limit reached (${formatINR(elig.maxLoanLimit)})`
                              }
                            </div>
                          </div>
                          <div class="shrink-0">
                            <canvas
                              data-loan-badge
                              data-loan-amount="${loanAmt}"
                              data-loan-tone="amber"
                            ></canvas>
                          </div>
                        </button>
                      `;
                    })
                    .join("")
            }
          </div>
        </div>

        <div class="xl:col-span-7 rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex flex-col">
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold text-slate-900">Recent Transactions</h2>
              <p class="text-xs text-slate-500">Latest share, interest &amp; loan entries</p>
            </div>
            <button
              type="button"
              data-go-view="reports"
              class="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              View All &rarr;
            </button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full border-collapse text-left">
              <thead>
                <tr class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th class="px-4 py-2.5">TXN ID</th>
                  <th class="px-4 py-2.5">Member</th>
                  <th class="px-4 py-2.5">Date</th>
                  <th class="px-4 py-2.5 text-right">Amount</th>
                  <th class="px-4 py-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
                ${recentTxs
                  .map(
                    (tx) => `
                  <tr
                    data-open-member="${tx.memberId}"
                    class="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td class="px-4 py-2.5 font-semibold text-slate-900 tabular-nums whitespace-nowrap">${escapeHtml(tx.id)}</td>
                    <td class="px-4 py-2.5 font-medium text-slate-800 truncate max-w-[160px]">${escapeHtml(tx.memberName)}</td>
                    <td class="px-4 py-2.5 text-slate-500 whitespace-nowrap">${escapeHtml(tx.date)}</td>
                    <td class="px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                      tx.kind === "loan_issue" ? "text-amber-700" : "text-emerald-700"
                    }">
                      ${tx.kind === "loan_issue" ? "-" : ""}${formatINR(tx.amount)}
                    </td>
                    <td class="px-4 py-2.5 text-center">
                      <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        tx.status === "Disbursed"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }">
                        ${escapeHtml(tx.status)}
                      </span>
                    </td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderMembers(summary) {
  const q = state.memberSearch.trim().toLowerCase();
  const sorted = getSortedMembers(state.data.members, state.memberSort).filter(
    (m) =>
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.phone.toLowerCase().includes(q)
  );
  const activeIdx = state.data.activeMonthIndex || 3;

  return `
    <div class="space-y-4">
      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div class="relative flex-1 min-w-[220px] max-w-md">
          <input
            id="member-search-input"
            type="text"
            value="${escapeHtml(state.memberSearch)}"
            placeholder="Search member by name or phone..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div class="flex items-center gap-2 text-xs">
          <label for="member-sort-select" class="font-semibold text-slate-600">Sort:</label>
          <select
            id="member-sort-select"
            class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="share-desc" ${state.memberSort === "share-desc" ? "selected" : ""}>Share Fee: High to Low</option>
            <option value="share-asc" ${state.memberSort === "share-asc" ? "selected" : ""}>Share Fee: Low to High</option>
            <option value="name-asc" ${state.memberSort === "name-asc" ? "selected" : ""}>Name: A to Z</option>
          </select>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-4 py-3 w-16">Sl. No.</th>
                <th class="px-4 py-3">Member Name</th>
                <th class="px-4 py-3 text-right">Share Fee</th>
                <th class="px-4 py-3 text-center">Status</th>
                <th class="px-4 py-3 text-right">View</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm text-slate-700">
              ${
                sorted.length === 0
                  ? `<tr><td colspan="5" class="px-4 py-10 text-center text-xs text-slate-500">No members match your search.</td></tr>`
                  : sorted
                      .map((member, idx) => {
                        const result = summary.distribution.memberResults.get(
                          member.id
                        );
                        const activeEntry = member.schedule[activeIdx - 1];
                        const isPaid = activeEntry?.status === "Paid";
                        const loanAmt = result?.schedule.summary.loanAmount || 0;
                        return `
                          <tr class="hover:bg-slate-50/80 transition-colors">
                            <td class="px-4 py-3 text-xs font-semibold text-slate-500 tabular-nums">${idx + 1}</td>
                            <td class="px-4 py-3">
                              <div class="flex flex-wrap items-center gap-2">
                                <span class="font-semibold text-slate-900">${escapeHtml(member.name)}</span>
                                ${
                                  loanAmt > 0
                                    ? `<canvas data-loan-badge data-loan-amount="${loanAmt}" data-loan-tone="amber"></canvas>`
                                    : ""
                                }
                              </div>
                              <div class="text-xs text-slate-500 tabular-nums mt-0.5">${escapeHtml(member.phone)}</div>
                            </td>
                            <td class="px-4 py-3 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                              ${formatINR(member.monthlyShareFee)}
                            </td>
                            <td class="px-4 py-3 text-center">
                              ${
                                isPaid
                                  ? `<span class="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">✓ Paid</span>`
                                  : `<span class="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Pending</span>`
                              }
                            </td>
                            <td class="px-4 py-3 text-right">
                              <button
                                type="button"
                                data-open-member="${member.id}"
                                class="rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition cursor-pointer"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderMemberDetails(summary) {
  const member =
    state.data.members.find((m) => m.id === state.selectedMemberId) ||
    state.data.members[0];
  if (!member) return "";

  const result = summary.distribution.memberResults.get(member.id);
  const { schedule, eligibility, interestShare, youWillGet } = result;
  const { rows, summary: memberSummary } = schedule;

  const memberTransactions = state.data.transactions.filter(
    (t) => t.memberId === member.id
  );

  const taglineClass =
    eligibility.remainingLoanAvailable > 0
      ? "text-emerald-700 font-semibold"
      : "text-rose-600 font-semibold";
  const taglineText =
    eligibility.remainingLoanAvailable > 0
      ? `You can take ${formatINR(eligibility.remainingLoanAvailable)} more`
      : `Loan limit reached (${formatINR(eligibility.maxLoanLimit)})`;

  const payoutClass =
    youWillGet >= 0 ? "text-emerald-700" : "text-rose-600";

  return `
    <div class="space-y-6">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <button
            type="button"
            data-go-view="members"
            class="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            &larr; Back
          </button>
          <div>
            <div class="flex flex-wrap items-center gap-2.5">
              <h2 class="text-lg font-bold text-slate-900">${escapeHtml(member.name)}</h2>
              <span class="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                ✓ ${escapeHtml(member.settlementNote)}
              </span>
            </div>
            <div class="mt-1 text-xs font-medium text-slate-500 tabular-nums">
              ${escapeHtml(member.phone)} &bull; Max Loan Limit: <strong class="text-slate-700">${formatINR(eligibility.maxLoanLimit)}</strong>
            </div>
          </div>
        </div>

        <button
          type="button"
          data-issue-loan-for="${member.id}"
          class="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition cursor-pointer"
        >
          + Issue Loan to Member
        </button>
      </div>

      <!-- 4 Summary Cards -->
      <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div class="text-xs font-semibold text-slate-500">Monthly Share Fee</div>
          <div class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            ${formatINR(memberSummary.monthlyShareFee)}
          </div>
          <div class="mt-1 text-xs text-slate-500">12-month target: ${formatINR(memberSummary.monthlyShareFee * 12)}</div>
        </div>

        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-xs">
          <div class="text-xs font-semibold text-emerald-800">Total Paid</div>
          <div class="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
            ${formatINR(memberSummary.totalPaid)}
          </div>
          <div class="mt-1 text-xs text-emerald-800/80 tabular-nums">
            Share: ${formatINR(memberSummary.totalSharePaid)} &bull; Int: ${formatINR(memberSummary.totalInterestCharged)}
          </div>
        </div>

        <div class="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-xs">
          <div class="text-xs font-semibold text-amber-900">Loan Amount</div>
          <div class="mt-2 flex items-center gap-2.5 flex-wrap">
            <span class="text-2xl font-bold text-slate-900 tabular-nums">
              ${formatINR(memberSummary.loanAmount)}
            </span>
            <canvas
              data-loan-badge
              data-loan-amount="${memberSummary.loanAmount}"
              data-loan-tone="${eligibility.isLimitReached ? "rose" : "amber"}"
            ></canvas>
          </div>
          <div class="mt-1.5 text-xs ${taglineClass} tabular-nums">
            ${escapeHtml(taglineText)}
          </div>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div class="text-xs font-semibold text-slate-500">You will Get</div>
          <div class="mt-2 text-2xl font-bold ${payoutClass} tabular-nums">
            ${formatINR(youWillGet)}
          </div>
          <div class="mt-1 text-xs text-slate-500 tabular-nums">
            Interest share: ${formatINR(interestShare)}
          </div>
        </div>
      </section>

      <!-- 12-Month Payment History Table -->
      <section class="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold text-slate-900">
              12-Month Payment History (Oct 2026 – Sep 2027)
            </h3>
            <p class="text-xs text-slate-500">
              Click any row to toggle Paid / Pending or enter a partial loan repayment
            </p>
          </div>
          <span class="text-xs font-medium text-slate-500">
            1% interest on carried-in balance
          </span>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-4 py-3">Month</th>
                <th class="px-4 py-3 text-center">Loan</th>
                <th class="px-4 py-3 text-right">Interest</th>
                <th class="px-4 py-3 text-center">Status</th>
                <th class="px-4 py-3 text-right">Payable</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm text-slate-700">
              ${rows
                .map((row) => {
                  const isPaid = row.status === "Paid";
                  return `
                    <tr
                      data-edit-schedule-month="${row.monthIndex}"
                      class="hover:bg-emerald-50/40 cursor-pointer transition-colors"
                    >
                      <td class="px-4 py-3">
                        <div class="font-semibold text-slate-900">${escapeHtml(row.month)}</div>
                        ${
                          row.loanRepaid > 0
                            ? `<div class="text-[11px] font-medium text-emerald-700 tabular-nums">Repaid: ${formatINR(row.loanRepaid)} &bull; Bal: ${formatINR(row.runningLoanBalance)}</div>`
                            : ""
                        }
                      </td>
                      <td class="px-4 py-3 text-center">
                        ${
                          row.loanTaken > 0
                            ? `<div class="inline-flex justify-center"><canvas data-loan-badge data-loan-amount="${row.loanTaken}" data-loan-tone="amber"></canvas></div>`
                            : `<span class="text-slate-400">—</span>`
                        }
                      </td>
                      <td class="px-4 py-3 text-right text-xs font-semibold tabular-nums whitespace-nowrap ${
                        row.monthlyInterest > 0 ? "text-amber-700" : "text-slate-400"
                      }">
                        ${formatINR(row.monthlyInterest)}
                      </td>
                      <td class="px-4 py-3 text-center">
                        ${
                          isPaid
                            ? `<span class="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">✓ Paid</span>`
                            : `<span class="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Pending</span>`
                        }
                      </td>
                      <td class="px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                        isPaid ? "text-emerald-700" : "text-slate-800"
                      }">
                        ${formatINR(row.payable)}
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Member Transactions Reference -->
      <section class="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-200">
          <h3 class="text-sm font-bold text-slate-900">Member Transaction References</h3>
        </div>
        <div class="divide-y divide-slate-100 text-xs">
          ${
            memberTransactions.length === 0
              ? `<div class="p-6 text-center text-slate-500">No recorded transactions for this member yet.</div>`
              : memberTransactions
                  .map(
                    (tx) => `
                  <div class="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-3">
                      <span class="font-bold text-slate-900 tabular-nums">${escapeHtml(tx.id)}</span>
                      <span class="text-slate-500">${escapeHtml(tx.date)}</span>
                      <span class="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">${escapeHtml(tx.method)}</span>
                    </div>
                    <div class="flex items-center gap-3">
                      <span class="text-slate-500">${escapeHtml(tx.note)}</span>
                      <span class="font-bold tabular-nums ${
                        tx.kind === "loan_issue" ? "text-amber-700" : "text-emerald-700"
                      }">
                        ${tx.kind === "loan_issue" ? "-" : ""}${formatINR(tx.amount)}
                      </span>
                    </div>
                  </div>
                `
                  )
                  .join("")
          }
        </div>
      </section>
    </div>
  `;
}

function renderLoanManagement(summary) {
  const sortedMembers = getSortedMembers(state.data.members, "share-desc");
  const selectedMember =
    sortedMembers.find((m) => m.id === Number(state.loanFormMemberId)) ||
    sortedMembers[0];
  const selectedResult = summary.distribution.memberResults.get(
    selectedMember.id
  );
  const elig = selectedResult.eligibility;
  const parsedAmount = Number(state.loanFormAmount) || 0;
  const exceedsLimit = parsedAmount > elig.remainingLoanAvailable;
  const canSubmit = parsedAmount > 0 && !exceedsLimit;

  const loanDisbursements = state.data.transactions.filter(
    (t) => t.kind === "loan_issue"
  );

  return `
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <section class="xl:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div>
          <h2 class="text-base font-bold text-slate-900">Issue New Loan</h2>
          <p class="text-xs text-slate-500 mt-0.5">
            Max Limit = (Monthly Share Fee &times; 12) + ₹1,000. Interest starts the following month.
          </p>
        </div>

        <form id="create-loan-form" class="space-y-4">
          <div>
            <label for="loan-member-select" class="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Member
            </label>
            <select
              id="loan-member-select"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
            >
              ${sortedMembers
                .map((m) => {
                  const mRes = summary.distribution.memberResults.get(m.id);
                  const curLoan = mRes?.schedule.summary.loanAmount || 0;
                  return `<option value="${m.id}" ${m.id === selectedMember.id ? "selected" : ""}>
                    ${escapeHtml(m.name)} (Share ${formatINR(m.monthlyShareFee)} • Active Loan ${formatINR(curLoan)})
                  </option>`;
                })
                .join("")}
            </select>
          </div>

          <div class="rounded-xl border ${
            elig.isLimitReached
              ? "border-rose-200 bg-rose-50/70"
              : "border-emerald-200 bg-emerald-50/60"
          } p-3.5 space-y-2 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-medium text-slate-600">Max Loan Limit</span>
              <span class="font-bold text-slate-900 tabular-nums">${formatINR(elig.maxLoanLimit)}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="font-medium text-slate-600">Current Loan Balance</span>
              <span class="font-bold text-amber-800 tabular-nums">${formatINR(elig.currentLoanBalance)}</span>
            </div>
            <div class="pt-1.5 border-t border-slate-200/80 flex items-center justify-between">
              <span class="font-semibold ${elig.isLimitReached ? "text-rose-700" : "text-emerald-800"}">
                Remaining Eligible Loan
              </span>
              <span class="font-bold text-sm tabular-nums ${elig.isLimitReached ? "text-rose-700" : "text-emerald-700"}">
                ${formatINR(elig.remainingLoanAvailable)}
              </span>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="loan-amount-input" class="block text-xs font-semibold text-slate-700 mb-1.5">
                Loan Amount (₹)
              </label>
              <input
                id="loan-amount-input"
                type="number"
                min="1"
                max="${elig.remainingLoanAvailable}"
                step="100"
                value="${escapeHtml(state.loanFormAmount)}"
                placeholder="e.g. 10000"
                class="w-full rounded-xl border ${
                  exceedsLimit ? "border-rose-400 bg-rose-50" : "border-slate-200 bg-slate-50"
                } px-3 py-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label for="loan-month-select" class="block text-xs font-semibold text-slate-700 mb-1.5">
                Loan Month
              </label>
              <select
                id="loan-month-select"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
              >
                ${CYCLE_MONTHS.map(
                  (cm) =>
                    `<option value="${cm.index}" ${cm.index === Number(state.loanFormMonthIndex) ? "selected" : ""}>${cm.short}</option>`
                ).join("")}
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="loan-method-select" class="block text-xs font-semibold text-slate-700 mb-1.5">
                Disbursement Mode
              </label>
              <select
                id="loan-method-select"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="Bank Transfer" ${state.loanFormMethod === "Bank Transfer" ? "selected" : ""}>Bank Transfer</option>
                <option value="UPI" ${state.loanFormMethod === "UPI" ? "selected" : ""}>UPI</option>
                <option value="Cash" ${state.loanFormMethod === "Cash" ? "selected" : ""}>Cash</option>
              </select>
            </div>
            <div>
              <label for="loan-note-input" class="block text-xs font-semibold text-slate-700 mb-1.5">
                Note (Optional)
              </label>
              <input
                id="loan-note-input"
                type="text"
                value="${escapeHtml(state.loanFormNote)}"
                placeholder="Member loan issued"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div id="loan-live-feedback" class="space-y-2">
            ${
              exceedsLimit
                ? `<div class="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                    Cannot issue ${formatINR(parsedAmount)}. Exceeds ${escapeHtml(selectedMember.name)}'s remaining limit of ${formatINR(elig.remainingLoanAvailable)}.
                  </div>`
                : parsedAmount > 0
                  ? `<div class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span class="font-medium text-slate-600">Disbursement Badge Preview</span>
                      <canvas id="loan-preview-canvas"></canvas>
                    </div>`
                  : ""
            }
          </div>

          <button
            id="loan-submit-btn"
            type="submit"
            ${canSubmit ? "" : "disabled"}
            class="w-full rounded-xl py-2.5 px-4 text-sm font-semibold transition ${
              canSubmit
                ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer"
                : "bg-slate-200 text-slate-400 cursor-not-allowed"
            }"
          >
            Issue Loan
          </button>
        </form>
      </section>

      <section class="xl:col-span-7 rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex flex-col">
        <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-900">Issued Loans &amp; Member Limits</h2>
            <p class="text-xs text-slate-500">Canvas badges display formatted loan amounts</p>
          </div>
          <span class="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-3 py-1 tabular-nums">
            Total Active: ${formatINR(summary.totalActiveLoans)}
          </span>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-4 py-3">TXN ID</th>
                <th class="px-4 py-3">Member</th>
                <th class="px-4 py-3">Month</th>
                <th class="px-4 py-3 text-center">Amount Badge</th>
                <th class="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
              ${
                loanDisbursements.length === 0
                  ? `<tr><td colspan="5" class="px-4 py-10 text-center text-slate-500">No loans issued yet.</td></tr>`
                  : loanDisbursements
                      .map(
                        (tx) => `
                      <tr class="hover:bg-slate-50 transition-colors">
                        <td class="px-4 py-3 font-semibold text-slate-900 tabular-nums whitespace-nowrap">${escapeHtml(tx.id)}</td>
                        <td class="px-4 py-3 font-medium text-slate-900">${escapeHtml(tx.memberName)}</td>
                        <td class="px-4 py-3 text-slate-600 whitespace-nowrap">${escapeHtml(tx.month)}</td>
                        <td class="px-4 py-3 text-center">
                          <div class="inline-flex justify-center">
                            <canvas
                              data-loan-badge
                              data-loan-amount="${tx.principalAmount}"
                              data-loan-tone="amber"
                            ></canvas>
                          </div>
                        </td>
                        <td class="px-4 py-3 text-right">
                          <button
                            type="button"
                            data-open-member="${tx.memberId}"
                            class="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    `
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderReports(summary) {
  const q = state.txSearch.trim().toLowerCase();
  const filteredTxs = state.data.transactions.filter((tx) => {
    const matchesKind =
      state.txKindFilter === "all" || tx.kind === state.txKindFilter;
    const matchesMonth =
      state.txMonthFilter === "all" ||
      tx.monthIndex === Number(state.txMonthFilter);
    const matchesQuery =
      !q ||
      tx.id.toLowerCase().includes(q) ||
      tx.memberName.toLowerCase().includes(q) ||
      tx.date.toLowerCase().includes(q) ||
      tx.note.toLowerCase().includes(q);
    return matchesKind && matchesMonth && matchesQuery;
  });

  const sortedMembers = getSortedMembers(state.data.members, "share-desc");

  return `
    <div class="space-y-6">
      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2.5 flex-1">
          <input
            id="tx-search-input"
            type="text"
            value="${escapeHtml(state.txSearch)}"
            placeholder="Search TXN ID, member, date..."
            class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 min-w-[200px] focus:bg-white focus:border-emerald-500 focus:outline-none"
          />
          <select
            id="tx-kind-filter"
            class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="all" ${state.txKindFilter === "all" ? "selected" : ""}>All Types</option>
            <option value="share" ${state.txKindFilter === "share" ? "selected" : ""}>Share &amp; Interest</option>
            <option value="loan_issue" ${state.txKindFilter === "loan_issue" ? "selected" : ""}>Loan Issued</option>
            <option value="loan_repayment" ${state.txKindFilter === "loan_repayment" ? "selected" : ""}>Loan Repayments</option>
          </select>
          <select
            id="tx-month-filter"
            class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="all" ${state.txMonthFilter === "all" ? "selected" : ""}>All Months</option>
            ${CYCLE_MONTHS.map(
              (cm) =>
                `<option value="${cm.index}" ${Number(state.txMonthFilter) === cm.index ? "selected" : ""}>${cm.short}</option>`
            ).join("")}
          </select>
        </div>

        <button
          id="reset-seed-btn"
          type="button"
          class="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3.5 py-2 text-xs font-semibold text-rose-700 transition cursor-pointer"
        >
          Reset Seed Data
        </button>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 class="text-sm font-bold text-slate-900">Transactions Ledger (${filteredTxs.length})</h2>
          <span class="text-xs text-slate-500">Saved automatically in localStorage</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-4 py-3">TXN ID</th>
                <th class="px-4 py-3">Date</th>
                <th class="px-4 py-3">Member</th>
                <th class="px-4 py-3">Mode</th>
                <th class="px-4 py-3 text-right">Share</th>
                <th class="px-4 py-3 text-right">1% Int.</th>
                <th class="px-4 py-3 text-right">Total</th>
                <th class="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
              ${
                filteredTxs.length === 0
                  ? `<tr><td colspan="8" class="px-4 py-10 text-center text-slate-500">No matching transactions.</td></tr>`
                  : filteredTxs
                      .map(
                        (tx) => `
                      <tr data-open-member="${tx.memberId}" class="hover:bg-slate-50 cursor-pointer">
                        <td class="px-4 py-2.5 font-semibold text-slate-900 tabular-nums whitespace-nowrap">${escapeHtml(tx.id)}</td>
                        <td class="px-4 py-2.5 text-slate-500 whitespace-nowrap">${escapeHtml(tx.date)}</td>
                        <td class="px-4 py-2.5 font-medium text-slate-900">${escapeHtml(tx.memberName)}</td>
                        <td class="px-4 py-2.5 text-slate-600 whitespace-nowrap">${escapeHtml(tx.method)}</td>
                        <td class="px-4 py-2.5 text-right tabular-nums">${tx.shareAmount > 0 ? formatINR(tx.shareAmount) : "—"}</td>
                        <td class="px-4 py-2.5 text-right tabular-nums text-emerald-700 font-medium">${tx.interestAmount > 0 ? formatINR(tx.interestAmount) : "—"}</td>
                        <td class="px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                          tx.kind === "loan_issue" ? "text-amber-700" : "text-emerald-700"
                        }">
                          ${tx.kind === "loan_issue" ? "-" : ""}${formatINR(tx.amount)}
                        </td>
                        <td class="px-4 py-2.5 text-center">
                          <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            tx.status === "Disbursed"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }">
                            ${escapeHtml(tx.status)}
                          </span>
                        </td>
                      </tr>
                    `
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-slate-900">Proportional Interest Pool &amp; Net Payout Report</h2>
          <span class="text-xs font-semibold text-emerald-700 tabular-nums">
            Interest Pool: ${formatINR(summary.totalInterestCollected)}
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-4 py-3">Member</th>
                <th class="px-4 py-3 text-right">Share Fee</th>
                <th class="px-4 py-3 text-right">Share Paid</th>
                <th class="px-4 py-3 text-right">Interest Share</th>
                <th class="px-4 py-3 text-right">Active Loan</th>
                <th class="px-4 py-3 text-right">You will Get</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
              ${sortedMembers
                .map((m) => {
                  const res = summary.distribution.memberResults.get(m.id);
                  const s = res.schedule.summary;
                  const payoutCls =
                    res.youWillGet >= 0 ? "text-emerald-700" : "text-rose-600";
                  return `
                    <tr data-open-member="${m.id}" class="hover:bg-slate-50 cursor-pointer">
                      <td class="px-4 py-2.5 font-semibold text-slate-900">${escapeHtml(m.name)}</td>
                      <td class="px-4 py-2.5 text-right tabular-nums">${formatINR(s.monthlyShareFee)}</td>
                      <td class="px-4 py-2.5 text-right tabular-nums">${formatINR(s.totalSharePaid)}</td>
                      <td class="px-4 py-2.5 text-right tabular-nums text-emerald-700 font-medium">${formatINR(res.interestShare)}</td>
                      <td class="px-4 py-2.5 text-right tabular-nums text-amber-700 font-medium">${formatINR(s.loanAmount)}</td>
                      <td class="px-4 py-2.5 text-right tabular-nums font-bold ${payoutCls}">${formatINR(res.youWillGet)}</td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderScheduleModal() {
  const host = document.getElementById("modal-host");
  if (!host) return;
  if (state.modalMonthIndex === null) {
    host.innerHTML = "";
    return;
  }

  const member = state.data.members.find(
    (m) => m.id === state.selectedMemberId
  );
  if (!member) return;
  const cm = CYCLE_MONTHS.find((m) => m.index === state.modalMonthIndex);
  const entry = member.schedule[state.modalMonthIndex - 1];
  const sched = calculateMemberFundSchedule(member);
  const row = sched.rows[state.modalMonthIndex - 1];
  const carriedInBalance =
    state.modalMonthIndex > 1
      ? sched.rows[state.modalMonthIndex - 2].runningLoanBalance
      : 0;
  const maxRepayable = carriedInBalance + row.loanTaken;

  host.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div id="modal-backdrop" class="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"></div>
      <div class="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 class="text-base font-bold text-slate-900">${escapeHtml(cm.full)}</h3>
            <p class="text-xs text-slate-500">${escapeHtml(member.name)} &bull; Payable: ${formatINR(row.payable)}</p>
          </div>
          <button
            id="modal-close-btn"
            type="button"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form id="schedule-edit-form" class="p-5 space-y-4">
          <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
            <div class="flex justify-between">
              <span class="text-slate-500">Share Fee:</span>
              <span class="font-semibold text-slate-900 tabular-nums">${formatINR(member.monthlyShareFee)}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">1% Interest (on ${formatINR(carriedInBalance)} carried in):</span>
              <span class="font-semibold text-emerald-700 tabular-nums">${formatINR(row.monthlyInterest)}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">Loan Taken This Month:</span>
              <span class="font-semibold text-amber-700 tabular-nums">${formatINR(row.loanTaken)}</span>
            </div>
          </div>

          <div>
            <label for="modal-status-select" class="block text-xs font-semibold text-slate-700 mb-1.5">
              Payment Status
            </label>
            <select
              id="modal-status-select"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="Paid" ${entry.status === "Paid" ? "selected" : ""}>Paid</option>
              <option value="Pending" ${entry.status !== "Paid" ? "selected" : ""}>Pending</option>
            </select>
          </div>

          <div>
            <label for="modal-repaid-input" class="block text-xs font-semibold text-slate-700 mb-1.5">
              Partial / Full Loan Repaid This Month (₹)
            </label>
            <input
              id="modal-repaid-input"
              type="number"
              min="0"
              max="${maxRepayable}"
              step="100"
              value="${entry.loanRepaid || 0}"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
            <p class="mt-1 text-[11px] text-slate-500 tabular-nums">
              Available balance to repay: ${formatINR(maxRepayable)}. Reduces next month's 1% interest automatically.
            </p>
          </div>

          <div class="flex items-center justify-end gap-2 pt-2">
            <button
              id="modal-cancel-btn"
              type="button"
              class="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer"
            >
              Save Month Update
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function attachViewListeners(summary) {
  const main = document.getElementById("main-content");
  if (!main) return;

  for (const el of main.querySelectorAll("[data-open-member]")) {
    el.addEventListener("click", () => {
      state.selectedMemberId = Number(el.getAttribute("data-open-member"));
      state.view = "member-details";
      render();
    });
  }

  for (const el of main.querySelectorAll("[data-go-view]")) {
    el.addEventListener("click", () => {
      state.view = el.getAttribute("data-go-view");
      render();
    });
  }

  for (const el of main.querySelectorAll("[data-issue-loan-for]")) {
    el.addEventListener("click", () => {
      state.loanFormMemberId = Number(el.getAttribute("data-issue-loan-for"));
      state.view = "loan";
      render();
    });
  }

  // Members search & sort
  const memberSearch = document.getElementById("member-search-input");
  if (memberSearch) {
    memberSearch.addEventListener("input", (e) => {
      state.memberSearch = e.target.value;
      render();
      const input = document.getElementById("member-search-input");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });
  }
  const memberSort = document.getElementById("member-sort-select");
  if (memberSort) {
    memberSort.addEventListener("change", (e) => {
      state.memberSort = e.target.value;
      render();
    });
  }

  // Member details schedule row modal trigger
  for (const rowEl of main.querySelectorAll("[data-edit-schedule-month]")) {
    rowEl.addEventListener("click", () => {
      state.modalMonthIndex = Number(
        rowEl.getAttribute("data-edit-schedule-month")
      );
      renderScheduleModal();
      attachModalListeners();
    });
  }

  // Create Loan form live validation & submission
  const loanMemberSelect = document.getElementById("loan-member-select");
  if (loanMemberSelect) {
    loanMemberSelect.addEventListener("change", (e) => {
      state.loanFormMemberId = Number(e.target.value);
      render();
    });
  }

  const loanMonthSelect = document.getElementById("loan-month-select");
  if (loanMonthSelect) {
    loanMonthSelect.addEventListener("change", (e) => {
      state.loanFormMonthIndex = Number(e.target.value);
    });
  }

  const loanMethodSelect = document.getElementById("loan-method-select");
  if (loanMethodSelect) {
    loanMethodSelect.addEventListener("change", (e) => {
      state.loanFormMethod = e.target.value;
    });
  }

  const loanNoteInput = document.getElementById("loan-note-input");
  if (loanNoteInput) {
    loanNoteInput.addEventListener("input", (e) => {
      state.loanFormNote = e.target.value;
    });
  }

  const loanAmountInput = document.getElementById("loan-amount-input");
  if (loanAmountInput) {
    const updateLiveLoanPreview = () => {
      state.loanFormAmount = loanAmountInput.value;
      const member = state.data.members.find(
        (m) => m.id === Number(state.loanFormMemberId)
      );
      const elig = summary.distribution.memberResults.get(member.id).eligibility;
      const amount = Number(loanAmountInput.value) || 0;
      const exceeds = amount > elig.remainingLoanAvailable;
      const canSubmit = amount > 0 && !exceeds;

      const submitBtn = document.getElementById("loan-submit-btn");
      if (submitBtn) {
        submitBtn.disabled = !canSubmit;
        submitBtn.className = canSubmit
          ? "w-full rounded-xl py-2.5 px-4 text-sm font-semibold transition bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer"
          : "w-full rounded-xl py-2.5 px-4 text-sm font-semibold transition bg-slate-200 text-slate-400 cursor-not-allowed";
      }

      loanAmountInput.className = `w-full rounded-xl border ${
        exceeds ? "border-rose-400 bg-rose-50" : "border-slate-200 bg-slate-50"
      } px-3 py-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:bg-white focus:border-emerald-500 focus:outline-none`;

      const feedback = document.getElementById("loan-live-feedback");
      if (feedback) {
        if (exceeds) {
          feedback.innerHTML = `<div class="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
            Cannot issue ${formatINR(amount)}. Exceeds ${escapeHtml(member.name)}'s remaining limit of ${formatINR(elig.remainingLoanAvailable)}.
          </div>`;
        } else if (amount > 0) {
          feedback.innerHTML = `<div class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span class="font-medium text-slate-600">Disbursement Badge Preview</span>
            <canvas id="loan-preview-canvas"></canvas>
          </div>`;
          const previewCanvas = document.getElementById("loan-preview-canvas");
          renderLoanBadgeCanvas(previewCanvas, amount, { tone: "amber" });
        } else {
          feedback.innerHTML = "";
        }
      }
    };

    loanAmountInput.addEventListener("input", updateLiveLoanPreview);
    const previewCanvas = document.getElementById("loan-preview-canvas");
    if (previewCanvas && Number(state.loanFormAmount) > 0) {
      renderLoanBadgeCanvas(previewCanvas, Number(state.loanFormAmount), {
        tone: "amber",
      });
    }
  }

  const loanForm = document.getElementById("create-loan-form");
  if (loanForm) {
    loanForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const member = state.data.members.find(
        (m) => m.id === Number(state.loanFormMemberId)
      );
      if (!member) return;

      const latestSummary = computeGroupSummary(state.data.members);
      const elig = latestSummary.distribution.memberResults.get(
        member.id
      ).eligibility;
      const amount = Math.round(Number(state.loanFormAmount) || 0);

      if (amount <= 0 || amount > elig.remainingLoanAvailable) {
        showToast(
          `Blocked: ${formatINR(amount)} exceeds remaining limit of ${formatINR(elig.remainingLoanAvailable)}.`,
          "rose"
        );
        return;
      }

      const monthIdx = Number(state.loanFormMonthIndex) || 3;
      const cm = CYCLE_MONTHS.find((m) => m.index === monthIdx);
      const entry = member.schedule[monthIdx - 1];
      if (!cm || !entry) return;

      entry.loanTaken = (Number(entry.loanTaken) || 0) + amount;
      const txnId = generateUniqueTxnId(
        `TXN-LOAN-${cm.code}-`,
        state.data.transactions
      );

      state.data.transactions.unshift({
        id: txnId,
        kind: "loan_issue",
        memberId: member.id,
        memberName: member.name,
        monthIndex: cm.index,
        month: cm.short,
        date: `12 ${cm.short}`,
        method: state.loanFormMethod || "Bank Transfer",
        shareAmount: 0,
        interestAmount: 0,
        principalAmount: amount,
        amount,
        status: "Disbursed",
        note: state.loanFormNote.trim() || `Loan issued (${cm.short})`,
      });

      resyncMemberPaidTransactions(member);
      commitData(state.data);

      state.loanFormAmount = "";
      state.loanFormNote = "";
      showToast(
        `Issued ${formatINR(amount)} loan to ${member.name} (${cm.short}).`
      );
      render();
    });
  }

  // Reports filters & reset
  const txSearch = document.getElementById("tx-search-input");
  if (txSearch) {
    txSearch.addEventListener("input", (e) => {
      state.txSearch = e.target.value;
      render();
      const input = document.getElementById("tx-search-input");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });
  }
  const txKind = document.getElementById("tx-kind-filter");
  if (txKind) {
    txKind.addEventListener("change", (e) => {
      state.txKindFilter = e.target.value;
      render();
    });
  }
  const txMonth = document.getElementById("tx-month-filter");
  if (txMonth) {
    txMonth.addEventListener("change", (e) => {
      state.txMonthFilter = e.target.value;
      render();
    });
  }
  const resetBtn = document.getElementById("reset-seed-btn");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      state.data = resetFundState();
      showToast("Reset fund data to default 15-member seeded state.");
      render();
    });
  }
}

function attachModalListeners() {
  const close = () => {
    state.modalMonthIndex = null;
    renderScheduleModal();
  };

  document.getElementById("modal-backdrop")?.addEventListener("click", close);
  document.getElementById("modal-close-btn")?.addEventListener("click", close);
  document.getElementById("modal-cancel-btn")?.addEventListener("click", close);

  const form = document.getElementById("schedule-edit-form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const member = state.data.members.find(
        (m) => m.id === state.selectedMemberId
      );
      const monthIdx = state.modalMonthIndex;
      if (!member || monthIdx === null) return;

      const entry = member.schedule[monthIdx - 1];
      const cm = CYCLE_MONTHS.find((m) => m.index === monthIdx);
      if (!entry || !cm) return;

      const sched = calculateMemberFundSchedule(member);
      const carriedInBalance =
        monthIdx > 1 ? sched.rows[monthIdx - 2].runningLoanBalance : 0;
      const maxRepayable = carriedInBalance + (Number(entry.loanTaken) || 0);
      const prevRepaid = Number(entry.loanRepaid) || 0;
      const nextStatus =
        document.getElementById("modal-status-select")?.value === "Paid"
          ? "Paid"
          : "Pending";
      const nextRepaid = Math.min(
        maxRepayable,
        Math.max(
          0,
          Math.round(
            Number(document.getElementById("modal-repaid-input")?.value) || 0
          )
        )
      );

      entry.status = nextStatus;
      entry.loanRepaid = nextRepaid;

      // Record or update repayment transaction if loanRepaid changed
      const existingRepayIdx = state.data.transactions.findIndex(
        (t) =>
          t.kind === "loan_repayment" &&
          t.memberId === member.id &&
          t.monthIndex === monthIdx
      );

      if (nextRepaid > 0) {
        if (existingRepayIdx >= 0) {
          state.data.transactions[existingRepayIdx] = {
            ...state.data.transactions[existingRepayIdx],
            principalAmount: nextRepaid,
            amount: nextRepaid,
          };
        } else {
          state.data.transactions.unshift({
            id: generateUniqueTxnId("TXN-REPAY-", state.data.transactions),
            kind: "loan_repayment",
            memberId: member.id,
            memberName: member.name,
            monthIndex: cm.index,
            month: cm.short,
            date: `25 ${cm.short}`,
            method: member.preferredMethod || "UPI",
            shareAmount: 0,
            interestAmount: 0,
            principalAmount: nextRepaid,
            amount: nextRepaid,
            status: "Paid",
            note: `Loan repayment (${cm.short})`,
          });
        }
      } else if (existingRepayIdx >= 0) {
        state.data.transactions.splice(existingRepayIdx, 1);
      }

      resyncMemberPaidTransactions(member);
      if (nextStatus === "Pending") {
        syncShareTransactionForMonth(member, monthIdx);
      }

      commitData(state.data);
      state.modalMonthIndex = null;
      renderScheduleModal();
      const repayMsg =
        nextRepaid !== prevRepaid
          ? ` & loan repaid set to ${formatINR(nextRepaid)}`
          : "";
      showToast(`Updated ${cm.short} to ${nextStatus}${repayMsg}.`);
      render();
    });
  }
}

function render() {
  const summary = computeGroupSummary(state.data.members);
  updateSidebarNav();

  const main = document.getElementById("main-content");
  if (!main) return;

  if (state.view === "members") {
    main.innerHTML = renderMembers(summary);
  } else if (state.view === "member-details") {
    main.innerHTML = renderMemberDetails(summary);
  } else if (state.view === "loan") {
    main.innerHTML = renderLoanManagement(summary);
  } else if (state.view === "reports") {
    main.innerHTML = renderReports(summary);
  } else {
    main.innerHTML = renderDashboard(summary);
  }

  hydrateLoanBadges(main);
  attachViewListeners(summary);
}

function initNavigation() {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebar-overlay");
  const openBtn = document.getElementById("mobile-menu-btn");
  const closeBtn = document.getElementById("sidebar-close-btn");

  const setDrawerOpen = (open) => {
    if (!sidebar || !overlay) return;
    if (open) {
      sidebar.classList.remove("-translate-x-full");
      overlay.classList.remove("hidden");
    } else {
      sidebar.classList.add("-translate-x-full");
      overlay.classList.add("hidden");
    }
  };

  openBtn?.addEventListener("click", () => setDrawerOpen(true));
  closeBtn?.addEventListener("click", () => setDrawerOpen(false));
  overlay?.addEventListener("click", () => setDrawerOpen(false));

  for (const btn of document.querySelectorAll("[data-nav-view]")) {
    btn.addEventListener("click", () => {
      state.view = btn.getAttribute("data-nav-view");
      setDrawerOpen(false);
      render();
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
  render();
});
