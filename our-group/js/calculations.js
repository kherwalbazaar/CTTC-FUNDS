/**
 * Core financial calculations for the "Our Group" Group Fund Management App.
 * Implements:
 *  - Next-month (arrears) 1% loan interest rule with partial loan repayments
 *  - Loan eligibility limit & remaining available amount
 *  - Proportional group interest distribution ("You will Get")
 */

export const GROUP_SHARE_POOL_TARGET = 47000;
export const DEFAULT_INTEREST_RATE = 0.01;

export const CYCLE_MONTHS = [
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

/**
 * Formats a numeric rupee amount using the en-IN locale (e.g., ₹37,000 or -₹18,867).
 * @param {number} amount
 * @returns {string}
 */
export function formatINR(amount) {
  const num = Number(amount) || 0;
  if (num < 0) {
    return `-₹${Math.abs(Math.round(num)).toLocaleString("en-IN")}`;
  }
  return `₹${Math.round(num).toLocaleString("en-IN")}`;
}

/**
 * Computes a member's 12-month schedule and financial summary under the
 * Next-Month (Arrears) 1% Loan Interest Rule:
 *   1. Charge 1% interest on the loan balance CARRIED IN from previous months.
 *   2. Update runningLoanBalance with current month loanTaken - loanRepaid
 *      for NEXT month's interest (never retroactively applied to earlier months).
 *
 * @param {object} member
 * @returns {{ rows: Array<object>, summary: object }}
 */
export function calculateMemberFundSchedule(member) {
  const shareFee = Math.max(0, Number(member?.monthlyShareFee) || 0);
  const parsedRate =
    member?.interestRate !== undefined && member?.interestRate !== null
      ? Number(member.interestRate)
      : DEFAULT_INTEREST_RATE;
  const rate =
    Number.isFinite(parsedRate) && parsedRate >= 0
      ? parsedRate
      : DEFAULT_INTEREST_RATE;
  const interestShare = Number(member?.interestShare) || 0;

  let runningLoanBalance = 0;
  let totalPaid = 0;
  let totalSharePaid = 0;
  let totalInterestCharged = 0;
  let totalLoanRepaid = 0;

  const schedule = Array.isArray(member?.schedule) ? member.schedule : [];

  const rows = schedule.map((entry) => {
    const loanTaken = Math.max(0, Number(entry.loanTaken) || 0);
    const loanRepaid = Math.max(0, Number(entry.loanRepaid) || 0);

    // 1. Charge 1% interest on the balance CARRIED IN from previous months
    const monthlyInterest = Math.round(runningLoanBalance * rate);
    const payable = shareFee + monthlyInterest;

    if (entry.status === "Paid") {
      totalPaid += payable;
      totalSharePaid += shareFee;
      totalInterestCharged += monthlyInterest;
    }
    totalLoanRepaid += loanRepaid;

    // 2. THEN update the running balance for NEXT month's interest
    runningLoanBalance = Math.max(
      0,
      runningLoanBalance + loanTaken - loanRepaid
    );

    return {
      month: entry.month,
      monthCode: entry.monthCode || "",
      monthIndex: entry.monthIndex || 0,
      loanTaken,
      loanRepaid,
      runningLoanBalance,
      monthlyInterest,
      payable,
      status: entry.status === "Paid" ? "Paid" : "Pending",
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
      totalLoanRepaid,
      interestShare,
      youWillGet,
    },
  };
}

/**
 * Calculates a member's maximum loan limit and remaining available loan.
 * Rule: maxLoanLimit = (monthlyShareFee * 12) + 1000
 *
 * @param {number} monthlyShareFee
 * @param {number} currentLoanAmount
 * @returns {{ maxLoanLimit: number, currentLoanBalance: number, remainingLoanAvailable: number, isLimitReached: boolean }}
 */
export function getLoanEligibility(monthlyShareFee, currentLoanAmount = 0) {
  const shareFee = Math.max(0, Number(monthlyShareFee) || 0);
  const currentLoanBalance = Math.max(0, Number(currentLoanAmount) || 0);
  const maxLoanLimit = shareFee * 12 + 1000;
  const remainingLoanAvailable = Math.max(
    0,
    maxLoanLimit - currentLoanBalance
  );

  return {
    maxLoanLimit,
    currentLoanBalance,
    remainingLoanAvailable,
    isLimitReached: remainingLoanAvailable === 0,
  };
}

/**
 * Aggregates all 1% monthly loan interest collected across the group into the
 * Group Interest Pool and distributes it proportionally by each member's
 * monthly share fee:
 *   memberInterestShare = totalInterestPool * (memberShareFee / totalSharePool)
 *
 * @param {Array<object>} members
 * @returns {{
 *   totalInterestPool: number,
 *   totalSharePool: number,
 *   memberResults: Map<number, { schedule: object, eligibility: object, interestShare: number, youWillGet: number }>
 * }}
 */
export function distributeGroupInterest(members) {
  const list = Array.isArray(members) ? members : [];
  const totalSharePool =
    list.reduce((sum, m) => sum + (Number(m.monthlyShareFee) || 0), 0) ||
    GROUP_SHARE_POOL_TARGET;

  // First pass: calculate every member's base schedule to sum collected 1% interest
  const baseResults = list.map((member) => ({
    member,
    base: calculateMemberFundSchedule({ ...member, interestShare: 0 }),
  }));

  const totalInterestPool = baseResults.reduce(
    (sum, item) => sum + item.base.summary.totalInterestCharged,
    0
  );

  // Second pass: allocate proportional interest share and compute net payout
  const memberResults = new Map();
  for (const { member } of baseResults) {
    const shareFee = Math.max(0, Number(member.monthlyShareFee) || 0);
    const interestShare =
      totalSharePool > 0
        ? Math.round(totalInterestPool * (shareFee / totalSharePool))
        : 0;
    const schedule = calculateMemberFundSchedule({
      ...member,
      interestShare,
    });
    const eligibility = getLoanEligibility(
      shareFee,
      schedule.summary.loanAmount
    );

    memberResults.set(member.id, {
      schedule,
      eligibility,
      interestShare,
      youWillGet: schedule.summary.youWillGet,
    });
  }

  return {
    totalInterestPool,
    totalSharePool,
    memberResults,
  };
}

/**
 * Computes top-level Group Dashboard KPI totals.
 * @param {Array<object>} members
 * @returns {{ totalMembers: number, monthlyShareCollection: number, totalActiveLoans: number, totalInterestCollected: number, distribution: object }}
 */
export function computeGroupSummary(members) {
  const list = Array.isArray(members) ? members : [];
  const distribution = distributeGroupInterest(list);

  let monthlyShareCollection = 0;
  let totalActiveLoans = 0;

  for (const member of list) {
    monthlyShareCollection += Math.max(0, Number(member.monthlyShareFee) || 0);
    const result = distribution.memberResults.get(member.id);
    if (result) {
      totalActiveLoans += result.schedule.summary.loanAmount;
    }
  }

  return {
    totalMembers: list.length,
    monthlyShareCollection,
    totalActiveLoans,
    totalInterestCollected: distribution.totalInterestPool,
    distribution,
  };
}
