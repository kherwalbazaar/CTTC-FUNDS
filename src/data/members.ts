export interface Member {
  id: number;
  name: string;
  mobile?: string;
  amount: number;
  status: "Paid" | "Pending";
  note: string;
}

export const DEFAULT_MEMBER_MOBILE = "+91 xxxxxx1234";

export function formatMemberMobile(raw?: string): string {
  const cleaned = raw?.trim();
  if (!cleaned) return DEFAULT_MEMBER_MOBILE;
  if (cleaned.startsWith("+")) return cleaned;
  if (/^91\s*\d/.test(cleaned) && cleaned.replace(/\D/g, "").length === 12) {
    return `+91 ${cleaned.replace(/^91\s*/, "")}`;
  }
  return `+91 ${cleaned}`;
}

export function getMemberMobile(member: Pick<Member, "mobile">): string {
  return formatMemberMobile(member.mobile);
}

export type PaymentMethod = "UPI" | "Bank Transfer" | "Cash";

export type TransactionKind = "share" | "loan_issue" | "loan_settlement";

export interface CycleMonth {
  index: number; // 1..12
  short: string; // "Oct 2026" .. "Sep 2027"
  full: string;  // "October 2026" .. "September 2027"
  code: string;  // "202610" .. "202709"
}

export interface Transaction {
  id: string;
  kind: TransactionKind;
  memberId: number;
  memberName: string;
  monthIndex: number;
  month: string;
  shareAmount: number;
  interestAmount: number;
  principalAmount: number;
  amount: number;
  date: string;
  method: PaymentMethod;
  status: "Paid" | "Disbursed" | "Settled";
  note: string;
}

export interface Loan {
  id: string;
  memberId: number;
  memberName: string;
  principal: number;
  issueMonthIndex: number;
  issueMonth: string;
  issueDate: string;
  interestStartMonthIndex: number;
  interestStartMonth: string;
  monthlyInterest: number;
  method: PaymentMethod;
  note: string;
  status: "Active" | "Settled" | "Pending Approval" | "Rejected";
  monthsInterestPaid: number;
  interestPaidTotal: number;
  paidInterestMonths: number[];
  settledMonth?: string;
  settledMonthIndex?: number;
  settledDate?: string;
}

export const CYCLE_MONTHS: CycleMonth[] = [
  { index: 1, short: "Oct 2026", full: "October 2026", code: "202610" },
  { index: 2, short: "Nov 2026", full: "November 2026", code: "202611" },
  { index: 3, short: "Dec 2026", full: "December 2026", code: "202612" },
  { index: 4, short: "Jan 2027", full: "January 2027", code: "202701" },
  { index: 5, short: "Feb 2027", full: "February 2027", code: "202702" },
  { index: 6, short: "Mar 2027", full: "March 2027", code: "202703" },
  { index: 7, short: "Apr 2027", full: "April 2027", code: "202704" },
  { index: 8, short: "May 2027", full: "May 2027", code: "202705" },
  { index: 9, short: "Jun 2027", full: "June 2027", code: "202706" },
  { index: 10, short: "Jul 2027", full: "July 2027", code: "202707" },
  { index: 11, short: "Aug 2027", full: "August 2027", code: "202708" },
  { index: 12, short: "Sep 2027", full: "September 2027", code: "202709" },
];

export const DEFAULT_ACTIVE_MONTH_INDEX = 3; // December 2026 (Month 3)

export function getCycleMonth(index: number): CycleMonth {
  return (
    CYCLE_MONTHS.find((m) => m.index === index) ??
    CYCLE_MONTHS[DEFAULT_ACTIVE_MONTH_INDEX - 1]
  );
}

/**
 * Formats a cycle month label like "Oct 2026" as "Oct 2026" for reports.
 */
export function formatReportMonthLabel(shortMonth: string): string {
  const [mon = "", year = ""] = shortMonth.trim().split(/\s+/);
  const monthAbbr = mon.slice(0, 3);
  const formattedMonth = monthAbbr
    ? monthAbbr.charAt(0).toUpperCase() + monthAbbr.slice(1).toLowerCase()
    : "";
  return `${formattedMonth} ${year}`.trim();
}

/**
 * Returns the highest cycle month index whose pending "Record" action is active.
 * Past/current months remain active; once the 1st–10th collection window passes
 * (day > 10), the immediate next month opens while long-distance months stay locked.
 */
export function getMaxRecordableCycleMonthIndex(
  activeMonthIndex: number = DEFAULT_ACTIVE_MONTH_INDEX,
  now: Date = new Date()
): number {
  const code = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const calendarMatch = CYCLE_MONTHS.find((m) => m.code === code);
  const lastCode = CYCLE_MONTHS[CYCLE_MONTHS.length - 1].code;

  let currentCycleIndex = activeMonthIndex;
  if (calendarMatch) {
    currentCycleIndex = Math.max(activeMonthIndex, calendarMatch.index);
  } else if (code > lastCode) {
    currentCycleIndex = CYCLE_MONTHS.length;
  }

  const nextMonthUnlocked = now.getDate() > 10 ? 1 : 0;
  return Math.min(CYCLE_MONTHS.length, currentCycleIndex + nextMonthUnlocked);
}

export function computeMonthlyInterest(principal: number): number {
  return Math.round(principal * 0.01);
}

function parseLoanSequence(loanId: string): number {
  const match = /^LOAN-(\d+)$/.exec(loanId);
  return match ? Number(match[1]) : 0;
}

/**
 * Sorts loans from most recent issue month to oldest, breaking ties by
 * highest loan sequence number (most recently created first).
 */
export function sortLoansRecentFirst(loans: Loan[]): Loan[] {
  return [...loans].sort(
    (a, b) =>
      b.issueMonthIndex - a.issueMonthIndex ||
      parseLoanSequence(b.id) - parseLoanSequence(a.id)
  );
}

export function allocateInterestAcrossLoans(
  totalInterest: number,
  loans: Loan[]
): Map<string, number> {
  const totalPrincipal = loans.reduce((sum, loan) => sum + loan.principal, 0);
  if (totalInterest <= 0 || totalPrincipal <= 0) {
    return new Map(loans.map((loan) => [loan.id, 0]));
  }

  const allocations = loans.map((loan, index) => {
    const exactShare = (totalInterest * loan.principal) / totalPrincipal;
    return {
      id: loan.id,
      index,
      amount: Math.floor(exactShare),
      remainder: exactShare % 1,
    };
  });
  const undistributed = totalInterest - allocations.reduce(
    (sum, allocation) => sum + allocation.amount,
    0
  );
  const remainderOrder = [...allocations].sort(
    (a, b) => b.remainder - a.remainder || a.index - b.index
  );
  for (let index = 0; index < undistributed; index += 1) {
    remainderOrder[index % remainderOrder.length].amount += 1;
  }

  return new Map(allocations.map(({ id, amount }) => [id, amount]));
}

export function getMemberLoanEligibility(
  member: Member,
  loans: Loan[],
  availableCashBalance: number
): {
  activePrincipal: number;
  maxAllowedLoan: number;
} {
  const activePrincipal = loans
    .filter((l) => l.memberId === member.id && l.status === "Active")
    .reduce((sum, l) => sum + l.principal, 0);
  const maxAllowedLoan = Math.max(0, availableCashBalance);
  return {
    activePrincipal,
    maxAllowedLoan,
  };
}

export interface FundMetrics {
  totalCollectedShares: number;
  totalInterestEarned: number;
  activeUnpaidLoansTotal: number;
  activeBorrowersCount: number;
  availableCashBalance: number;
}

export function computeFundMetrics(
  transactions: Transaction[],
  loans: Loan[]
): FundMetrics {
  const totalCollectedShares = transactions.reduce(
    (sum, t) => sum + t.shareAmount,
    0
  );
  const totalInterestEarned = transactions.reduce(
    (sum, t) => sum + t.interestAmount,
    0
  );
  const activeLoans = loans.filter((l) => l.status === "Active");
  const activeUnpaidLoansTotal = activeLoans.reduce(
    (sum, l) => sum + l.principal,
    0
  );
  const availableCashBalance =
    totalCollectedShares + totalInterestEarned - activeUnpaidLoansTotal;

  const activeBorrowersCount = new Set(activeLoans.map((l) => l.memberId)).size;

  return {
    totalCollectedShares,
    totalInterestEarned,
    activeUnpaidLoansTotal,
    activeBorrowersCount,
    availableCashBalance,
  };
}

export interface MemberMonthBilling {
  shareFee: number;
  loanInterest: number;
  totalPayable: number;
  activeLoan: Loan | null;
  activeLoans: Loan[];
  activeLoanPrincipalTotal: number;
}

export function getMemberInterestDueForMonth(
  member: Member,
  monthIndex: number,
  loans: Loan[],
  transactions: Transaction[]
): number {
  const expectedInterest = getMemberBillingForMonth(
    member,
    monthIndex,
    loans
  ).loanInterest;
  const collectedInterest = transactions
    .filter(
      (transaction) =>
        transaction.memberId === member.id &&
        transaction.monthIndex === monthIndex &&
        (transaction.kind === "share" ||
          transaction.kind === "loan_settlement")
    )
    .reduce((sum, transaction) => sum + transaction.interestAmount, 0);
  return Math.max(0, expectedInterest - collectedInterest);
}

/**
 * Computes a member's monthly payable for a target cycle month.
 * 1% monthly interest starts the month immediately after loan issuance (M + 1)
 * and stops once the loan is Settled.
 */
export function getMemberBillingForMonth(
  member: Member,
  monthIndex: number,
  loans: Loan[]
): MemberMonthBilling {
  const activeLoans = loans.filter(
    (l) => l.memberId === member.id && l.status === "Active"
  );
  const activeLoan = activeLoans[0] ?? null;
  const activeLoanPrincipalTotal = activeLoans.reduce(
    (sum, l) => sum + l.principal,
    0
  );
  const interestBearingPrincipal = loans
    .filter((loan) => {
      if (
        loan.memberId !== member.id ||
        monthIndex < loan.interestStartMonthIndex
      ) {
        return false;
      }

      const settledMonthIndex =
        loan.settledMonthIndex ??
        CYCLE_MONTHS.find((month) => month.short === loan.settledMonth)?.index;
      return (
        loan.status === "Active" ||
        (settledMonthIndex !== undefined && monthIndex <= settledMonthIndex)
      );
    })
    .reduce((sum, loan) => sum + loan.principal, 0);
  const loanInterest = computeMonthlyInterest(interestBearingPrincipal);

  return {
    shareFee: member.amount,
    loanInterest,
    totalPayable: member.amount + loanInterest,
    activeLoan,
    activeLoans,
    activeLoanPrincipalTotal,
  };
}

export interface MemberScheduleEntryInput {
  month: string;
  loanTaken?: number;
  loanRepaid?: number;
  status: "Paid" | "Pending" | string;
  shareAmount?: number;
  interestAmount?: number;
}

export interface MemberScheduleInput {
  monthlyShareFee: number;
  interestRate?: number;
  interestShare?: number;
  schedule: MemberScheduleEntryInput[];
}

export interface MemberScheduleRow {
  month: string;
  loanTaken: number;
  loanRepaid: number;
  runningLoanBalance: number;
  monthlyInterest: number;
  shareAmount: number;
  payable: number;
  status: "Paid" | "Pending" | string;
}

export interface MemberFundScheduleSummary {
  monthlyShareFee: number;
  loanAmount: number;
  totalPaid: number;
  totalSharePaid: number;
  totalInterestCharged: number;
  interestShare: number;
  youWillGet: number;
}

export interface MemberFundScheduleResult {
  rows: MemberScheduleRow[];
  summary: MemberFundScheduleSummary;
}

/**
 * Calculates a member's month-by-month fund schedule and summary.
 * 1% interest is charged on the loan balance carried in from previous months,
 * then the running loan balance is updated with current-month loans taken/repaid.
 */
export function calculateMemberFundSchedule(
  member: MemberScheduleInput
): MemberFundScheduleResult {
  const shareFee = Math.max(0, Number(member.monthlyShareFee) || 0);
  const parsedRate =
    member.interestRate !== undefined && member.interestRate !== null
      ? Number(member.interestRate)
      : 0.01;
  const rate =
    Number.isFinite(parsedRate) && parsedRate >= 0 ? parsedRate : 0.01;
  const interestShare = Number(member.interestShare) || 0;

  let runningLoanBalance = 0;
  let totalPaid = 0;
  let totalSharePaid = 0;
  let totalInterestCharged = 0;

  const rows: MemberScheduleRow[] = (member.schedule ?? []).map((entry) => {
    const loanTaken = Math.max(0, Number(entry.loanTaken) || 0);
    const loanRepaid = Math.max(0, Number(entry.loanRepaid) || 0);

    // 1. Charge 1% interest on the balance CARRIED IN from previous months
    const defaultInterest = Math.round(runningLoanBalance * rate);
    const effectiveShare =
      entry.status === "Paid" && entry.shareAmount !== undefined
        ? Math.max(0, Number(entry.shareAmount) || 0)
        : shareFee;
    const monthlyInterest =
      entry.status === "Paid" && entry.interestAmount !== undefined
        ? Math.max(0, Number(entry.interestAmount) || 0)
        : defaultInterest;
    const payable = effectiveShare + monthlyInterest;

    if (entry.status === "Paid") {
      totalPaid += payable;
      totalSharePaid += effectiveShare;
      totalInterestCharged += monthlyInterest;
    }

    // 2. THEN update the running balance for NEXT month's interest
    runningLoanBalance = Math.max(
      0,
      runningLoanBalance + loanTaken - loanRepaid
    );

    return {
      month: entry.month,
      loanTaken,
      loanRepaid,
      runningLoanBalance,
      monthlyInterest,
      shareAmount: effectiveShare,
      payable,
      status: entry.status,
    };
  });

  const youWillGet = totalSharePaid + interestShare - runningLoanBalance;

  return {
    rows,
    summary: {
      monthlyShareFee: shareFee,
      loanAmount: runningLoanBalance,
      totalPaid,
      totalSharePaid,
      totalInterestCharged,
      interestShare,
      youWillGet,
    },
  };
}

export function buildMemberFundSchedule(
  member: Member,
  transactions: Transaction[],
  loans: Loan[]
): MemberFundScheduleResult {
  const entitlement = computeMemberEntitlement(member, transactions, loans);
  const memberTransactions = transactions.filter(
    (t) => t.memberId === member.id
  );
  const memberLoans = loans.filter(
    (l) =>
      l.memberId === member.id &&
      (l.status === "Active" || l.status === "Settled")
  );

  const schedule: MemberScheduleEntryInput[] = CYCLE_MONTHS.map((cm) => {
    const monthTx = memberTransactions.find(
      (t) => t.kind === "share" && t.monthIndex === cm.index
    );
    const loanTaken = memberLoans
      .filter((l) => l.issueMonthIndex === cm.index)
      .reduce((sum, l) => sum + l.principal, 0);
    const loanRepaid = memberLoans
      .filter((l) => {
        if (l.status !== "Settled") return false;
        const settledIndex =
          l.settledMonthIndex ??
          CYCLE_MONTHS.find((m) => m.short === l.settledMonth)?.index;
        return settledIndex === cm.index;
      })
      .reduce((sum, l) => sum + l.principal, 0);

    return {
      month: cm.full,
      loanTaken,
      loanRepaid,
      status: monthTx ? "Paid" : "Pending",
      shareAmount: monthTx?.shareAmount,
      interestAmount: monthTx?.interestAmount,
    };
  });

  return calculateMemberFundSchedule({
    monthlyShareFee: member.amount,
    interestRate: 0.01,
    interestShare: entitlement.accumulatedInterestShare,
    schedule,
  });
}

export interface MemberEntitlement {
  accumulatedShare: number;
  accumulatedInterestShare: number;
  grossEntitlement: number;
  activeLoanAmount: number;
  youWillGet: number;
}

/**
 * Computes a member's net entitlement ("You will Get"):
 * (Accumulated Share from October + Proportional Accumulated Interest Share) - Active Loan Amount.
 */
export function computeMemberEntitlement(
  member: Member,
  transactions: Transaction[],
  loans: Loan[]
): MemberEntitlement {
  const metrics = computeFundMetrics(transactions, loans);
  const accumulatedShare = transactions
    .filter((t) => t.memberId === member.id)
    .reduce((sum, t) => sum + t.shareAmount, 0);

  const accumulatedInterestShare =
    metrics.totalCollectedShares > 0
      ? Math.round(
          (metrics.totalInterestEarned * accumulatedShare) /
            metrics.totalCollectedShares
        )
      : 0;

  const grossEntitlement = accumulatedShare + accumulatedInterestShare;
  const activeLoanAmount = loans
    .filter((l) => l.memberId === member.id && l.status === "Active")
    .reduce((sum, l) => sum + l.principal, 0);

  return {
    accumulatedShare,
    accumulatedInterestShare,
    grossEntitlement,
    activeLoanAmount,
    youWillGet: grossEntitlement - activeLoanAmount,
  };
}

export function formatINR(num: number): string {
  if (num < 0) {
    return "-₹" + Math.abs(num).toLocaleString("en-IN");
  }
  return "₹" + num.toLocaleString("en-IN");
}

export function downloadMembersCSV(
  members: Member[] = [],
  loans: Loan[] = [],
  monthIndex: number = DEFAULT_ACTIVE_MONTH_INDEX
): void {
  const cm = getCycleMonth(monthIndex);
  const rows = [
    [
      "Sl. No.",
      "Member Name",
      "Mobile Number",
      "Monthly Share Fee (INR)",
      "Active Loan (INR)",
      "1% Monthly Interest (INR)",
      "Total Payable (INR)",
      "Status",
      "Month",
    ],
    ...members.map((m, idx) => {
      const billing = getMemberBillingForMonth(m, monthIndex, loans);
      return [
        idx + 1,
        `"${m.name}"`,
        `"${getMemberMobile(m)}"`,
        billing.shareFee,
        billing.activeLoanPrincipalTotal,
        billing.loanInterest,
        billing.totalPayable,
        m.status,
        cm.short,
      ];
    }),
  ];
  const csv = rows.map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `group-fund-${cm.code}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
