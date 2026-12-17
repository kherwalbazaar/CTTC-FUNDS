import {
  CYCLE_MONTHS,
  DEFAULT_MEMBER_MOBILE,
  allocateInterestAcrossLoans,
  computeFundMetrics,
  computeMonthlyInterest,
  getCycleMonth,
  getMemberBillingForMonth,
  getMemberInterestDueForMonth,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import type { CreateLoanPayload } from "@/components/CreateLoanView";

export interface FundStateSnapshot {
  members: Member[];
  loans: Loan[];
  transactions: Transaction[];
}

function nextNumericSequenceForPrefix(
  ids: Iterable<string>,
  prefix: string,
  minSequence = 1
): number {
  let maxSeq = 0;
  for (const id of ids) {
    if (!id.startsWith(prefix)) continue;
    const suffix = id.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      maxSeq = Math.max(maxSeq, Number(suffix));
    }
  }
  return Math.max(minSequence, maxSeq + 1);
}

function generateUniquePrefixedId(
  prefix: string,
  existingIds: Set<string>,
  minSequence = 1
): string {
  let seq = nextNumericSequenceForPrefix(existingIds, prefix, minSequence);
  let candidate = `${prefix}${String(seq).padStart(2, "0")}`;
  while (existingIds.has(candidate)) {
    seq += 1;
    candidate = `${prefix}${String(seq).padStart(2, "0")}`;
  }
  return candidate;
}

function generateNextLoanId(loans: Pick<Loan, "id">[]): string {
  const existingIds = new Set(loans.map((loan) => loan.id));
  return generateUniquePrefixedId("LOAN-", existingIds, loans.length + 1);
}

function generateNextShareTransactionId(
  monthCode: string,
  transactions: Pick<Transaction, "id">[]
): string {
  const existingIds = new Set(transactions.map((tx) => tx.id));
  return generateUniquePrefixedId(
    `TXN-${monthCode}-`,
    existingIds,
    transactions.length + 1
  );
}

function generateNextLoanIssueTransactionId(
  monthCode: string,
  loanId: string,
  transactions: Pick<Transaction, "id">[]
): string {
  const existingIds = new Set(transactions.map((tx) => tx.id));
  const loanSuffix = loanId.replace(/^LOAN-/, "");
  const parsedSuffix = /^\d+$/.test(loanSuffix) ? Number(loanSuffix) : 1;
  return generateUniquePrefixedId(
    `TXN-LOAN-${monthCode}-`,
    existingIds,
    parsedSuffix
  );
}

function generateNextLoanSettlementTransactionId(
  transactions: Pick<Transaction, "id">[]
): string {
  const existingIds = new Set(transactions.map((tx) => tx.id));
  return generateUniquePrefixedId(
    "TXN-LOAN-SET-",
    existingIds,
    transactions.length + 1
  );
}

function getTransactionIdPrefix(tx: Transaction): string {
  const cm = getCycleMonth(tx.monthIndex);
  if (tx.kind === "loan_issue") return `TXN-LOAN-${cm.code}-`;
  if (tx.kind === "loan_settlement") return "TXN-LOAN-SET-";
  return `TXN-${cm.code}-`;
}

function hasDuplicateIds<T extends { id: string }>(items: T[]): boolean {
  const seen = new Set<string>();
  for (const item of items) {
    if (!item.id || seen.has(item.id)) return true;
    seen.add(item.id);
  }
  return false;
}

/**
 * Repairs any duplicate loan or transaction IDs in persisted/cached state
 * while preserving oldest entries and all financial amounts.
 */
export function normalizeFundState<T extends FundStateSnapshot>(state: T): T {
  const loansHaveDuplicates = hasDuplicateIds(state.loans);
  const txsHaveDuplicates = hasDuplicateIds(state.transactions);
  if (!loansHaveDuplicates && !txsHaveDuplicates) {
    return state;
  }

  let nextLoans = state.loans;
  const renamedLoans: Array<{ oldId: string; newId: string; loan: Loan }> = [];

  if (loansHaveDuplicates) {
    const reservedLoanIds = new Set(
      state.loans.map((l) => l.id).filter(Boolean)
    );
    const seenLoanIds = new Set<string>();
    const repaired = [...state.loans];

    // Walk oldest-to-newest (array is newest-first) so original records keep their ID.
    for (let i = repaired.length - 1; i >= 0; i -= 1) {
      const loan = repaired[i];
      if (loan.id && !seenLoanIds.has(loan.id)) {
        seenLoanIds.add(loan.id);
        continue;
      }
      const oldId = loan.id;
      const newId = generateUniquePrefixedId("LOAN-", reservedLoanIds, 1);
      reservedLoanIds.add(newId);
      seenLoanIds.add(newId);
      repaired[i] = { ...loan, id: newId };
      if (oldId) {
        renamedLoans.push({ oldId, newId, loan });
      }
    }
    nextLoans = repaired;
  }

  let nextTransactions = state.transactions;
  if (txsHaveDuplicates || renamedLoans.length > 0) {
    const reservedTxIds = new Set(
      state.transactions.map((t) => t.id).filter(Boolean)
    );
    const seenTxIds = new Set<string>();
    const repairedTxs = [...state.transactions];
    const pendingRenames = [...renamedLoans].reverse();

    if (pendingRenames.length > 0) {
      for (let i = 0; i < repairedTxs.length; i += 1) {
        const tx = repairedTxs[i];
        if (tx.kind !== "loan_issue") continue;
        const matchIdx = pendingRenames.findIndex(
          (entry) =>
            tx.memberId === entry.loan.memberId &&
            tx.monthIndex === entry.loan.issueMonthIndex &&
            tx.principalAmount === entry.loan.principal &&
            tx.note.startsWith(`Loan ${entry.oldId} `)
        );
        if (matchIdx !== -1) {
          const [matched] = pendingRenames.splice(matchIdx, 1);
          repairedTxs[i] = {
            ...tx,
            note: `Loan ${matched.newId}${tx.note.slice(`Loan ${matched.oldId}`.length)}`,
          };
        }
      }
    }

    for (let i = repairedTxs.length - 1; i >= 0; i -= 1) {
      const tx = repairedTxs[i];
      if (tx.id && !seenTxIds.has(tx.id)) {
        seenTxIds.add(tx.id);
        continue;
      }
      const prefix = getTransactionIdPrefix(tx);
      const newId = generateUniquePrefixedId(prefix, reservedTxIds, 1);
      reservedTxIds.add(newId);
      seenTxIds.add(newId);
      repairedTxs[i] = { ...tx, id: newId };
    }
    nextTransactions = repairedTxs;
  }

  return {
    ...state,
    loans: nextLoans,
    transactions: nextTransactions,
  };
}

/**
 * Re-synchronizes a member's existing monthly share transactions and loan
 * interest counters whenever one of their loans is created, approved, edited, or deleted.
 */
function resyncMemberLoanInterestState(
  state: FundStateSnapshot,
  memberId: number
): FundStateSnapshot {
  const member = state.members.find((m) => m.id === memberId);
  if (!member) return state;

  const loanMap = new Map<string, Loan>();
  const nextLoans = state.loans.map((l) => {
    if (l.memberId !== memberId) return l;
    const resetLoan: Loan = {
      ...l,
      monthsInterestPaid: 0,
      interestPaidTotal: 0,
      paidInterestMonths: [],
    };
    loanMap.set(l.id, resetLoan);
    return resetLoan;
  });

  const nextTransactions = state.transactions.map((t) => ({ ...t }));

  for (const cm of CYCLE_MONTHS) {
    const expectedInterest = getMemberBillingForMonth(
      member,
      cm.index,
      nextLoans
    ).loanInterest;

    const settlementInterest = nextTransactions
      .filter(
        (t) =>
          t.memberId === memberId &&
          t.monthIndex === cm.index &&
          t.kind === "loan_settlement"
      )
      .reduce((sum, t) => sum + t.interestAmount, 0);

    const shareTx = nextTransactions.find(
      (t) =>
        t.kind === "share" &&
        t.memberId === memberId &&
        t.monthIndex === cm.index
    );

    let shareInterestPaid = 0;
    if (shareTx) {
      shareInterestPaid = Math.max(0, expectedInterest - settlementInterest);
      shareTx.interestAmount = shareInterestPaid;
      shareTx.amount = shareTx.shareAmount + shareInterestPaid;
      if (shareInterestPaid > 0) {
        shareTx.note = "Monthly share + 1% interest";
      } else if (shareTx.note.toLowerCase().includes("interest")) {
        shareTx.note = "Monthly share settled in full";
      }
    }

    const totalPaidMonthInterest = shareInterestPaid + settlementInterest;
    if (totalPaidMonthInterest > 0) {
      const bearingLoans = nextLoans.filter((loan) => {
        if (
          loan.memberId !== memberId ||
          cm.index < loan.interestStartMonthIndex
        ) {
          return false;
        }
        const settledMonthIndex =
          loan.settledMonthIndex ??
          CYCLE_MONTHS.find((month) => month.short === loan.settledMonth)?.index;
        return (
          loan.status === "Active" ||
          (settledMonthIndex !== undefined && cm.index <= settledMonthIndex)
        );
      });
      const allocations = allocateInterestAcrossLoans(
        totalPaidMonthInterest,
        bearingLoans
      );
      for (const bearing of bearingLoans) {
        const target = loanMap.get(bearing.id);
        if (target && !target.paidInterestMonths.includes(cm.index)) {
          target.paidInterestMonths.push(cm.index);
          target.monthsInterestPaid += 1;
          target.interestPaidTotal += allocations.get(bearing.id) ?? 0;
        }
      }
    }
  }

  return {
    members: state.members,
    loans: nextLoans,
    transactions: nextTransactions,
  };
}

export function addMemberMutation(
  state: FundStateSnapshot,
  payload: { name: string; mobile?: string; amount: number; note: string }
): FundStateSnapshot {
  const nextId =
    state.members.reduce((maxId, m) => Math.max(maxId, m.id), 0) + 1;
  const newMember: Member = {
    id: nextId,
    name: payload.name.trim(),
    mobile: payload.mobile?.trim() || DEFAULT_MEMBER_MOBILE,
    amount: payload.amount,
    status: "Pending",
    note: payload.note.trim() || "Group fund member",
  };
  return {
    members: [...state.members, newMember],
    loans: state.loans,
    transactions: state.transactions,
  };
}

export function updateMemberMutation(
  state: FundStateSnapshot,
  payload: {
    id: number;
    name: string;
    mobile?: string;
    amount: number;
    note: string;
    status: Member["status"];
  }
): FundStateSnapshot {
  return {
    members: state.members.map((m) =>
      m.id === payload.id
        ? {
            ...m,
            name: payload.name,
            mobile: payload.mobile?.trim() || m.mobile?.trim() || DEFAULT_MEMBER_MOBILE,
            amount: payload.amount,
            note: payload.note,
            status: payload.status,
          }
        : m
    ),
    loans: state.loans.map((l) =>
      l.memberId === payload.id ? { ...l, memberName: payload.name } : l
    ),
    transactions: state.transactions.map((t) =>
      t.memberId === payload.id ? { ...t, memberName: payload.name } : t
    ),
  };
}

export function deleteMemberMutation(
  state: FundStateSnapshot,
  memberId: number
): FundStateSnapshot {
  return {
    members: state.members.filter((m) => m.id !== memberId),
    loans: state.loans.filter((l) => l.memberId !== memberId),
    transactions: state.transactions.filter((t) => t.memberId !== memberId),
  };
}

export function addPaymentMutation(
  state: FundStateSnapshot,
  payload: {
    memberId: number;
    monthIndex: number;
    shareAmount: number;
    interestAmount: number;
    method: PaymentMethod;
    note: string;
  }
): FundStateSnapshot | null {
  const member = state.members.find((m) => m.id === payload.memberId);
  if (!member) return null;
  if (
    state.transactions.some(
      (transaction) =>
        transaction.kind === "share" &&
        transaction.memberId === payload.memberId &&
        transaction.monthIndex === payload.monthIndex
    )
  ) {
    return null;
  }

  const cm = getCycleMonth(payload.monthIndex);
  const interestDue = getMemberInterestDueForMonth(
    member,
    payload.monthIndex,
    state.loans,
    state.transactions
  );
  const interestBearingLoans = state.loans.filter((loan) => {
    if (
      loan.memberId !== payload.memberId ||
      payload.monthIndex < loan.interestStartMonthIndex
    ) {
      return false;
    }
    const settledMonthIndex =
      loan.settledMonthIndex ??
      CYCLE_MONTHS.find((month) => month.short === loan.settledMonth)?.index;
    return (
      loan.status === "Active" ||
      (settledMonthIndex !== undefined && payload.monthIndex <= settledMonthIndex)
    );
  });
  const interestAllocations = allocateInterestAcrossLoans(
    interestDue,
    interestBearingLoans
  );
  const newTx: Transaction = {
    id: generateNextShareTransactionId(cm.code, state.transactions),
    kind: "share",
    memberId: member.id,
    memberName: member.name,
    monthIndex: payload.monthIndex,
    month: cm.short,
    shareAmount: payload.shareAmount,
    interestAmount: interestDue,
    principalAmount: 0,
    amount: payload.shareAmount + interestDue,
    date: `12 ${cm.short}`,
    method: payload.method,
    status: "Paid",
    note: payload.note,
  };

  const nextTransactions = [newTx, ...state.transactions];
  const nextLoans =
    interestDue > 0
      ? state.loans.map((loan) => {
          if (
            !interestBearingLoans.some(
              (bearingLoan) => bearingLoan.id === loan.id
            )
          ) {
            return loan;
          }
          if (loan.paidInterestMonths.includes(payload.monthIndex)) return loan;
          return {
            ...loan,
            monthsInterestPaid: loan.monthsInterestPaid + 1,
            interestPaidTotal:
              loan.interestPaidTotal + (interestAllocations.get(loan.id) ?? 0),
            paidInterestMonths: [...loan.paidInterestMonths, payload.monthIndex],
          };
        })
      : state.loans;

  return {
    members: state.members,
    loans: nextLoans,
    transactions: nextTransactions,
  };
}

export function upsertMonthPaymentMutation(
  state: FundStateSnapshot,
  payload: {
    memberId: number;
    monthIndex: number;
    shareAmount: number;
    interestAmount: number;
    method: PaymentMethod;
    note: string;
  }
): FundStateSnapshot | null {
  const member = state.members.find((m) => m.id === payload.memberId);
  if (!member) return null;
  const cm = getCycleMonth(payload.monthIndex);
  const existing = state.transactions.find(
    (t) =>
      t.kind === "share" &&
      t.memberId === payload.memberId &&
      t.monthIndex === payload.monthIndex
  );

  const nextTransactions = existing
    ? state.transactions.map((t) =>
        t.id === existing.id
          ? {
              ...t,
              shareAmount: payload.shareAmount,
              interestAmount: payload.interestAmount,
              amount: payload.shareAmount + payload.interestAmount,
              method: payload.method,
              note: payload.note,
            }
          : t
      )
    : [
        {
          id: generateNextShareTransactionId(cm.code, state.transactions),
          kind: "share" as const,
          memberId: member.id,
          memberName: member.name,
          monthIndex: payload.monthIndex,
          month: cm.short,
          shareAmount: payload.shareAmount,
          interestAmount: payload.interestAmount,
          principalAmount: 0,
          amount: payload.shareAmount + payload.interestAmount,
          date: `12 ${cm.short}`,
          method: payload.method,
          status: "Paid" as const,
          note: payload.note,
        },
        ...state.transactions,
      ];

  return {
    members: state.members,
    loans: state.loans,
    transactions: nextTransactions,
  };
}

export function updateTransactionMutation(
  state: FundStateSnapshot,
  payload: {
    id: string;
    shareAmount: number;
    interestAmount: number;
    principalAmount: number;
    method: PaymentMethod;
    date: string;
    status: Transaction["status"];
    note: string;
  }
): FundStateSnapshot {
  return {
    members: state.members,
    loans: state.loans,
    transactions: state.transactions.map((t) =>
      t.id === payload.id
        ? {
            ...t,
            shareAmount: payload.shareAmount,
            interestAmount: payload.interestAmount,
            principalAmount: payload.principalAmount,
            amount:
              payload.shareAmount +
              payload.interestAmount +
              payload.principalAmount,
            method: payload.method,
            date: payload.date,
            status: payload.status,
            note: payload.note,
          }
        : t
    ),
  };
}

export function deleteTransactionMutation(
  state: FundStateSnapshot,
  txId: string
): FundStateSnapshot | null {
  const target = state.transactions.find((t) => t.id === txId);
  if (!target) return null;
  const nextTransactions = state.transactions.filter((t) => t.id !== txId);

  let nextLoans = state.loans;
  if (target.kind === "loan_settlement") {
    nextLoans = state.loans.map((l) =>
      target.note.includes(l.id)
        ? {
            ...l,
            status: "Active" as const,
            settledMonth: undefined,
            settledMonthIndex: undefined,
            settledDate: undefined,
          }
        : l
    );
  } else if (target.kind === "share" && target.interestAmount > 0) {
    const hasOtherMonthInterest = nextTransactions.some(
      (t) =>
        t.memberId === target.memberId &&
        t.monthIndex === target.monthIndex &&
        (t.kind === "share" || t.kind === "loan_settlement") &&
        t.interestAmount > 0
    );
    if (!hasOtherMonthInterest) {
      nextLoans = state.loans.map((l) => {
        if (
          l.memberId !== target.memberId ||
          !l.paidInterestMonths.includes(target.monthIndex)
        ) {
          return l;
        }
        const updatedMonths = l.paidInterestMonths.filter(
          (m) => m !== target.monthIndex
        );
        return {
          ...l,
          paidInterestMonths: updatedMonths,
          monthsInterestPaid: updatedMonths.length,
          interestPaidTotal: Math.max(
            0,
            l.interestPaidTotal - computeMonthlyInterest(l.principal)
          ),
        };
      });
    }
  }

  return resyncMemberLoanInterestState(
    {
      members: state.members,
      loans: nextLoans,
      transactions: nextTransactions,
    },
    target.memberId
  );
}

export function createLoanMutation(
  state: FundStateSnapshot,
  payload: CreateLoanPayload,
  options?: { initialStatus?: "Active" | "Pending Approval" }
): FundStateSnapshot | null {
  const metrics = computeFundMetrics(state.transactions, state.loans);
  if (payload.principal <= 0 || payload.principal > metrics.availableCashBalance) {
    return null;
  }

  const member = state.members.find((m) => m.id === payload.memberId);
  if (!member) return null;
  if (
    payload.issueMonthIndex < 1 ||
    payload.issueMonthIndex > CYCLE_MONTHS.length
  ) {
    return null;
  }

  const status = options?.initialStatus ?? "Active";
  const issueCm = getCycleMonth(payload.issueMonthIndex);
  const interestStartIdx = payload.issueMonthIndex + 1;
  const interestStartCm =
    interestStartIdx <= CYCLE_MONTHS.length
      ? getCycleMonth(interestStartIdx)
      : null;
  const monthlyInterest = computeMonthlyInterest(payload.principal);
  const loanId = generateNextLoanId(state.loans);

  const newLoan: Loan = {
    id: loanId,
    memberId: member.id,
    memberName: member.name,
    principal: payload.principal,
    issueMonthIndex: payload.issueMonthIndex,
    issueMonth: issueCm.short,
    issueDate: payload.issueDate,
    interestStartMonthIndex: interestStartIdx,
    interestStartMonth: interestStartCm?.short ?? "After cycle",
    monthlyInterest,
    method: "UPI",
    note: payload.note,
    status,
    monthsInterestPaid: 0,
    interestPaidTotal: 0,
    paidInterestMonths: [],
  };

  if (status === "Pending Approval") {
    return {
      members: state.members,
      loans: [newLoan, ...state.loans],
      transactions: state.transactions,
    };
  }

  const loanTx: Transaction = {
    id: generateNextLoanIssueTransactionId(
      issueCm.code,
      loanId,
      state.transactions
    ),
    kind: "loan_issue",
    memberId: member.id,
    memberName: member.name,
    monthIndex: payload.issueMonthIndex,
    month: issueCm.short,
    shareAmount: 0,
    interestAmount: 0,
    principalAmount: payload.principal,
    amount: payload.principal,
    date: payload.issueDate,
    method: "UPI",
    status: "Disbursed",
    note: `Loan ${loanId} issued (${payload.note})`,
  };

  return resyncMemberLoanInterestState(
    {
      members: state.members,
      loans: [newLoan, ...state.loans],
      transactions: [loanTx, ...state.transactions],
    },
    member.id
  );
}

export function approveLoanMutation(
  state: FundStateSnapshot,
  loanId: string
): FundStateSnapshot | null {
  const loan = state.loans.find(
    (l) => l.id === loanId && l.status === "Pending Approval"
  );
  if (!loan) return null;
  const metrics = computeFundMetrics(state.transactions, state.loans);
  if (loan.principal > metrics.availableCashBalance) {
    return null;
  }
  const issueCm = getCycleMonth(loan.issueMonthIndex);
  const loanTx: Transaction = {
    id: generateNextLoanIssueTransactionId(
      issueCm.code,
      loan.id,
      state.transactions
    ),
    kind: "loan_issue",
    memberId: loan.memberId,
    memberName: loan.memberName,
    monthIndex: loan.issueMonthIndex,
    month: issueCm.short,
    shareAmount: 0,
    interestAmount: 0,
    principalAmount: loan.principal,
    amount: loan.principal,
    date: loan.issueDate,
    method: "UPI",
    status: "Disbursed",
    note: `Loan ${loan.id} issued (${loan.note})`,
  };
  return resyncMemberLoanInterestState(
    {
      members: state.members,
      loans: state.loans.map((l) =>
        l.id === loanId ? { ...l, status: "Active" as const, method: "UPI" } : l
      ),
      transactions: [loanTx, ...state.transactions],
    },
    loan.memberId
  );
}

export function rejectLoanMutation(
  state: FundStateSnapshot,
  loanId: string
): FundStateSnapshot | null {
  const loan = state.loans.find(
    (l) => l.id === loanId && l.status === "Pending Approval"
  );
  if (!loan) return null;
  return {
    members: state.members,
    loans: state.loans.map((l) =>
      l.id === loanId ? { ...l, status: "Rejected" as const } : l
    ),
    transactions: state.transactions,
  };
}

export function updateLoanMutation(
  state: FundStateSnapshot,
  payload: {
    loanId: string;
    principal: number;
    issueMonthIndex?: number;
    method: PaymentMethod;
    note: string;
  }
): FundStateSnapshot {
  const targetLoan = state.loans.find((l) => l.id === payload.loanId);
  const monthlyInterest = computeMonthlyInterest(payload.principal);
  const nextIssueMonthIndex =
    payload.issueMonthIndex !== undefined &&
    payload.issueMonthIndex >= 1 &&
    payload.issueMonthIndex <= CYCLE_MONTHS.length
      ? payload.issueMonthIndex
      : targetLoan?.issueMonthIndex;
  const monthChanged =
    targetLoan !== undefined &&
    nextIssueMonthIndex !== undefined &&
    nextIssueMonthIndex !== targetLoan.issueMonthIndex;
  const issueCm =
    nextIssueMonthIndex !== undefined
      ? getCycleMonth(nextIssueMonthIndex)
      : null;
  const nextInterestStartIdx =
    nextIssueMonthIndex !== undefined ? nextIssueMonthIndex + 1 : undefined;
  const interestStartCm =
    nextInterestStartIdx !== undefined &&
    nextInterestStartIdx <= CYCLE_MONTHS.length
      ? getCycleMonth(nextInterestStartIdx)
      : null;

  const nextState: FundStateSnapshot = {
    members: state.members,
    loans: state.loans.map((l) =>
      l.id === payload.loanId
        ? {
            ...l,
            principal: payload.principal,
            monthlyInterest,
            ...(monthChanged && issueCm && nextInterestStartIdx !== undefined
              ? {
                  issueMonthIndex: nextIssueMonthIndex,
                  issueMonth: issueCm.short,
                  issueDate: `12 ${issueCm.short}`,
                  interestStartMonthIndex: nextInterestStartIdx,
                  interestStartMonth:
                    interestStartCm?.short ?? "After cycle",
                }
              : {}),
            method: "UPI",
            note: payload.note,
          }
        : l
    ),
    transactions: state.transactions.map((t) =>
      t.kind === "loan_issue" && t.note.startsWith(`Loan ${payload.loanId} `)
        ? {
            ...t,
            ...(monthChanged && issueCm && nextIssueMonthIndex !== undefined
              ? {
                  monthIndex: nextIssueMonthIndex,
                  month: issueCm.short,
                  date: `12 ${issueCm.short}`,
                }
              : {}),
            principalAmount: payload.principal,
            amount: payload.principal,
            method: "UPI",
            note: `Loan ${payload.loanId} issued (${payload.note})`,
          }
        : t
    ),
  };
  return targetLoan
    ? resyncMemberLoanInterestState(nextState, targetLoan.memberId)
    : nextState;
}

export function deleteLoanMutation(
  state: FundStateSnapshot,
  loanId: string
): FundStateSnapshot {
  const targetLoan = state.loans.find((l) => l.id === loanId);
  const nextState: FundStateSnapshot = {
    members: state.members,
    loans: state.loans.filter((l) => l.id !== loanId),
    transactions: state.transactions.filter(
      (t) => !(t.kind === "loan_issue" && t.note.startsWith(`Loan ${loanId} `))
    ),
  };
  return targetLoan
    ? resyncMemberLoanInterestState(nextState, targetLoan.memberId)
    : nextState;
}

export function recordLoanMonthlyPaymentMutation(
  state: FundStateSnapshot,
  payload: { loanId: string; monthIndex: number; method: PaymentMethod }
): FundStateSnapshot | null {
  const loan = state.loans.find(
    (l) => l.id === payload.loanId && l.status === "Active"
  );
  if (!loan) return null;
  const member = state.members.find((m) => m.id === loan.memberId);
  if (!member) return null;
  if (
    payload.monthIndex <= loan.issueMonthIndex ||
    payload.monthIndex > CYCLE_MONTHS.length ||
    state.transactions.some(
      (transaction) =>
        transaction.kind === "share" &&
        transaction.memberId === member.id &&
        transaction.monthIndex === payload.monthIndex
    )
  ) {
    return null;
  }

  const cm = getCycleMonth(payload.monthIndex);
  const interestDue = getMemberInterestDueForMonth(
    member,
    payload.monthIndex,
    state.loans,
    state.transactions
  );
  const interestBearingLoans = state.loans.filter(
    (candidate) =>
      candidate.memberId === member.id &&
      candidate.status === "Active" &&
      payload.monthIndex >= candidate.interestStartMonthIndex
  );
  const interestAllocations = allocateInterestAcrossLoans(
    interestDue,
    interestBearingLoans
  );

  const paymentTx: Transaction = {
    id: generateNextShareTransactionId(cm.code, state.transactions),
    kind: "share",
    memberId: member.id,
    memberName: member.name,
    monthIndex: payload.monthIndex,
    month: cm.short,
    shareAmount: member.amount,
    interestAmount: interestDue,
    principalAmount: 0,
    amount: member.amount + interestDue,
    date: `12 ${cm.short}`,
    method: payload.method,
    status: "Paid",
    note: "Monthly share + 1% interest",
  };

  const nextTransactions = [paymentTx, ...state.transactions];
  const nextLoans = state.loans.map((l) => {
    if (!interestBearingLoans.some((bearingLoan) => bearingLoan.id === l.id)) {
      return l;
    }
    if (l.paidInterestMonths.includes(payload.monthIndex)) return l;
    const interestAmount = interestAllocations.get(l.id) ?? 0;
    return {
      ...l,
      monthsInterestPaid: l.monthsInterestPaid + 1,
      interestPaidTotal: l.interestPaidTotal + interestAmount,
      paidInterestMonths: [...l.paidInterestMonths, payload.monthIndex],
    };
  });

  return {
    members: state.members,
    loans: nextLoans,
    transactions: nextTransactions,
  };
}

export function settleLoanMutation(
  state: FundStateSnapshot,
  payload: { loanId: string; monthIndex: number; method: PaymentMethod }
): FundStateSnapshot | null {
  const loan = state.loans.find(
    (l) => l.id === payload.loanId && l.status === "Active"
  );
  if (!loan) return null;
  if (
    payload.monthIndex < loan.issueMonthIndex ||
    payload.monthIndex < 1 ||
    payload.monthIndex > CYCLE_MONTHS.length
  ) {
    return null;
  }

  const cm = getCycleMonth(payload.monthIndex);
  const settleDate = `25 ${cm.short}`;
  const memberActiveLoans = state.loans.filter(
    (candidate) =>
      candidate.memberId === loan.memberId &&
      candidate.status === "Active" &&
      payload.monthIndex >= candidate.interestStartMonthIndex
  );
  const interestAlreadyPaid = memberActiveLoans.some((candidate) =>
    candidate.paidInterestMonths.includes(payload.monthIndex)
  );
  const interestDue = interestAlreadyPaid
    ? 0
    : computeMonthlyInterest(
        memberActiveLoans.reduce(
          (sum, candidate) => sum + candidate.principal,
          0
        )
      );
  const interestAllocations = allocateInterestAcrossLoans(
    interestDue,
    memberActiveLoans
  );

  const settleTx: Transaction = {
    id: generateNextLoanSettlementTransactionId(state.transactions),
    kind: "loan_settlement",
    memberId: loan.memberId,
    memberName: loan.memberName,
    monthIndex: payload.monthIndex,
    month: cm.short,
    shareAmount: 0,
    interestAmount: interestDue,
    principalAmount: loan.principal,
    amount: loan.principal + interestDue,
    date: settleDate,
    method: payload.method,
    status: "Settled",
    note: `Full settlement of ${loan.id} (Principal + final 1% interest)`,
  };

  const nextTransactions = [settleTx, ...state.transactions];
  const nextLoans = state.loans.map((l) => {
    const interestPaid = interestAllocations.get(l.id) ?? 0;
    const bearsInterestThisMonth = memberActiveLoans.some(
      (activeLoan) => activeLoan.id === l.id
    );
    const interestNotPreviouslyPaid =
      bearsInterestThisMonth &&
      interestDue > 0 &&
      !l.paidInterestMonths.includes(payload.monthIndex);
    if (l.id === payload.loanId) {
      return {
        ...l,
        status: "Settled" as const,
        monthsInterestPaid:
          l.monthsInterestPaid + (interestNotPreviouslyPaid ? 1 : 0),
        interestPaidTotal: l.interestPaidTotal + interestPaid,
        paidInterestMonths: interestNotPreviouslyPaid
          ? [...l.paidInterestMonths, payload.monthIndex]
          : l.paidInterestMonths,
        settledMonth: cm.short,
        settledMonthIndex: payload.monthIndex,
        settledDate: settleDate,
      };
    }
    if (!interestNotPreviouslyPaid) return l;
    return {
      ...l,
      monthsInterestPaid: l.monthsInterestPaid + 1,
      interestPaidTotal: l.interestPaidTotal + interestPaid,
      paidInterestMonths: [...l.paidInterestMonths, payload.monthIndex],
    };
  });

  return resyncMemberLoanInterestState(
    {
      members: state.members,
      loans: nextLoans,
      transactions: nextTransactions,
    },
    loan.memberId
  );
}
