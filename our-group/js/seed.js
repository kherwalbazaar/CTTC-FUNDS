import { CYCLE_MONTHS, calculateMemberFundSchedule } from "./calculations.js";

const SEED_MEMBER_PROFILES = [
  {
    id: 1,
    name: "Satyabadi Pradhan",
    phone: "+91 7788995624",
    monthlyShareFee: 6000,
    method: "UPI",
    settlementNote: "Monthly share settled in full",
    loansByMonth: { 2: 20000, 3: 17000 },
  },
  {
    id: 2,
    name: "Yudhishthir Behera",
    phone: "+91 9777057438",
    monthlyShareFee: 5000,
    method: "Bank Transfer",
    settlementNote: "Monthly share settled in full",
    loansByMonth: {},
  },
  {
    id: 3,
    name: "Chandan Sahu",
    phone: "+91 7682041960",
    monthlyShareFee: 4000,
    method: "Cash",
    settlementNote: "Monthly share settled in full",
    loansByMonth: {},
  },
  {
    id: 4,
    name: "Niranjan Pradhan",
    phone: "+91 7504801196",
    monthlyShareFee: 3000,
    method: "UPI",
    settlementNote: "Monthly share settled in full",
    loansByMonth: { 1: 10000 },
  },
  {
    id: 5,
    name: "Tofan Behera",
    phone: "+91 9178758553",
    monthlyShareFee: 3000,
    method: "Bank Transfer",
    settlementNote: "Monthly share settled in full",
    loansByMonth: {},
  },
  {
    id: 6,
    name: "Sudhanshu Sethi",
    phone: "+91 9583252920",
    monthlyShareFee: 3000,
    method: "Cash",
    settlementNote: "Monthly share settled in full",
    loansByMonth: {},
  },
  {
    id: 7,
    name: "Saikanta Mishra",
    phone: "+91 7894451222",
    monthlyShareFee: 3000,
    method: "UPI",
    settlementNote: "Monthly share settled in full",
    loansByMonth: {},
  },
  {
    id: 8,
    name: "Kamal Khan",
    phone: "+91 9777797281",
    monthlyShareFee: 3000,
    method: "Bank Transfer",
    settlementNote: "Monthly share settled in full",
    loansByMonth: { 2: 34000 },
  },
  {
    id: 9,
    name: "Saroj Kanta Nayak",
    phone: "+91 9124011593",
    monthlyShareFee: 3000,
    method: "Cash",
    settlementNote: "Monthly share settled in full",
    loansByMonth: {},
  },
  {
    id: 10,
    name: "Jitendra Mallick",
    phone: "+91 7750927159",
    monthlyShareFee: 3000,
    method: "UPI",
    settlementNote: "Monthly share settled in full",
    loansByMonth: { 3: 30000 },
  },
  {
    id: 11,
    name: "SK Saifullah",
    phone: "+91 9583492399",
    monthlyShareFee: 3000,
    method: "Bank Transfer",
    settlementNote: "Monthly share settled in full",
    loansByMonth: { 2: 15000 },
  },
  {
    id: 12,
    name: "Debabrata Nayak",
    phone: "+91 9658605089",
    monthlyShareFee: 2000,
    method: "Cash",
    settlementNote: "Monthly share settled in full",
    loansByMonth: {},
  },
  {
    id: 13,
    name: "Ritesh Sahu",
    phone: "+91 8658335870",
    monthlyShareFee: 2000,
    method: "UPI",
    settlementNote: "Monthly share settled in full",
    loansByMonth: {},
  },
  {
    id: 14,
    name: "Balakram Tudu",
    phone: "+91 9583252256",
    monthlyShareFee: 2000,
    method: "Bank Transfer",
    settlementNote: "Monthly share settled in full",
    loansByMonth: {},
  },
  {
    id: 15,
    name: "Sumanta Naik",
    phone: "+91 9178397124",
    monthlyShareFee: 2000,
    method: "Cash",
    settlementNote: "Monthly share settled in full",
    loansByMonth: { 2: 15000 },
  },
];

export const ACTIVE_COLLECTION_MONTH_INDEX = 3; // December 2026

export function createSeedState() {
  const members = SEED_MEMBER_PROFILES.map((profile) => {
    const schedule = CYCLE_MONTHS.map((cm) => ({
      month: cm.full,
      monthCode: cm.code,
      monthIndex: cm.index,
      loanTaken: profile.loansByMonth[cm.index] || 0,
      loanRepaid: 0,
      status: cm.index <= ACTIVE_COLLECTION_MONTH_INDEX ? "Paid" : "Pending",
    }));

    return {
      id: profile.id,
      name: profile.name,
      phone: profile.phone,
      monthlyShareFee: profile.monthlyShareFee,
      interestRate: 0.01,
      preferredMethod: profile.method,
      settlementNote: profile.settlementNote,
      schedule,
    };
  });

  // Build deterministic transactions matching paid months (e.g. TXN-202612-14 on 23 Dec 2026) and loans
  const transactions = [];
  let loanSeq = 1;

  for (const cm of CYCLE_MONTHS) {
    if (cm.index > ACTIVE_COLLECTION_MONTH_INDEX) continue;

    for (const member of members) {
      const sched = calculateMemberFundSchedule(member);
      const row = sched.rows[cm.index - 1];
      const day = String(9 + member.id).padStart(2, "0");
      const memberSeq = String(member.id).padStart(2, "0");

      transactions.push({
        id: `TXN-${cm.code}-${memberSeq}`,
        kind: "share",
        memberId: member.id,
        memberName: member.name,
        monthIndex: cm.index,
        month: cm.short,
        date: `${day} ${cm.short}`,
        method: member.preferredMethod,
        shareAmount: member.monthlyShareFee,
        interestAmount: row.monthlyInterest,
        principalAmount: 0,
        amount: row.payable,
        status: "Paid",
        note:
          row.monthlyInterest > 0
            ? "Monthly share + 1% interest"
            : member.settlementNote,
      });

      if (row.loanTaken > 0) {
        const loanCode = String(loanSeq).padStart(2, "0");
        loanSeq += 1;
        transactions.push({
          id: `TXN-LOAN-${cm.code}-${loanCode}`,
          kind: "loan_issue",
          memberId: member.id,
          memberName: member.name,
          monthIndex: cm.index,
          month: cm.short,
          date: `12 ${cm.short}`,
          method: "Bank Transfer",
          shareAmount: 0,
          interestAmount: 0,
          principalAmount: row.loanTaken,
          amount: row.loanTaken,
          status: "Disbursed",
          note: `Loan issued (${cm.short})`,
        });
      }
    }
  }

  // Sort newest month first, then loan disbursements & member order
  transactions.sort((a, b) => {
    if (b.monthIndex !== a.monthIndex) return b.monthIndex - a.monthIndex;
    if (a.kind !== b.kind) {
      if (a.kind === "loan_issue") return -1;
      if (b.kind === "loan_issue") return 1;
    }
    return a.id.localeCompare(b.id);
  });

  return {
    activeMonthIndex: ACTIVE_COLLECTION_MONTH_INDEX,
    members,
    transactions,
  };
}
