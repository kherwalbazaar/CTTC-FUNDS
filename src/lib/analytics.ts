import {
  CYCLE_MONTHS,
  computeFundMetrics,
  computeMemberEntitlement,
  getMemberBillingForMonth,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";

export interface MonthlyCollectionPoint {
  index: number;
  short: string;
  full: string;
  code: string;
  shares: number;
  interest: number;
  total: number;
  loanIssued: number;
  loanSettled: number;
  sharePool: number;
}

export interface MemberContributionRow {
  member: Member;
  monthlyShare: number;
  totalPaid: number;
  accumulatedShare: number;
  interestShare: number;
  activeLoanAmount: number;
  monthlyInterestDue: number;
  netEntitlement: number;
  activeLoanCount: number;
}

export function buildMonthlyCollectionSeries(
  members: Member[],
  transactions: Transaction[]
): MonthlyCollectionPoint[] {
  const sharePool = members.reduce((sum, m) => sum + m.amount, 0);

  return CYCLE_MONTHS.map((cm) => {
    const monthTx = transactions.filter((t) => t.monthIndex === cm.index);
    const shares = monthTx.reduce((sum, t) => sum + t.shareAmount, 0);
    const interest = monthTx.reduce((sum, t) => sum + t.interestAmount, 0);
    const loanIssued = monthTx
      .filter((t) => t.kind === "loan_issue")
      .reduce((sum, t) => sum + t.principalAmount, 0);
    const loanSettled = monthTx
      .filter((t) => t.kind === "loan_settlement")
      .reduce((sum, t) => sum + t.principalAmount, 0);

    return {
      index: cm.index,
      short: cm.short,
      full: cm.full,
      code: cm.code,
      shares,
      interest,
      total: shares + interest,
      loanIssued,
      loanSettled,
      sharePool,
    };
  });
}

export function buildMemberContributionRows(
  members: Member[],
  transactions: Transaction[],
  loans: Loan[],
  activeMonthIndex: number
): MemberContributionRow[] {
  return [...members]
    .sort((a, b) => b.amount - a.amount)
    .map((member) => {
      const entitlement = computeMemberEntitlement(member, transactions, loans);
      const billing = getMemberBillingForMonth(member, activeMonthIndex, loans);
      const totalPaid = transactions
        .filter((t) => t.memberId === member.id && t.kind !== "loan_issue")
        .reduce(
          (sum, t) => sum + t.shareAmount + t.interestAmount + t.principalAmount,
          0
        );

      return {
        member,
        monthlyShare: member.amount,
        totalPaid,
        accumulatedShare: entitlement.accumulatedShare,
        interestShare: entitlement.accumulatedInterestShare,
        activeLoanAmount: entitlement.activeLoanAmount,
        monthlyInterestDue: billing.loanInterest,
        netEntitlement: entitlement.youWillGet,
        activeLoanCount: billing.activeLoans.length,
      };
    });
}

export function buildLoanDistributionSummary(
  transactions: Transaction[],
  loans: Loan[]
) {
  const metrics = computeFundMetrics(transactions, loans);
  const settledPrincipalTotal = loans
    .filter((l) => l.status === "Settled")
    .reduce((sum, l) => sum + l.principal, 0);
  const totalLoansIssuedPrincipal = loans.reduce(
    (sum, l) => sum + l.principal,
    0
  );
  const totalFundCollection =
    metrics.totalCollectedShares + metrics.totalInterestEarned;

  return {
    ...metrics,
    totalFundCollection,
    settledPrincipalTotal,
    totalLoansIssuedPrincipal,
    totalLoansCount: loans.length,
    activeLoansCount: loans.filter((l) => l.status === "Active").length,
    settledLoansCount: loans.filter((l) => l.status === "Settled").length,
  };
}
