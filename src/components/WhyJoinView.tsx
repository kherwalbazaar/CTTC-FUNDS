"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { CommunityEmblem, HandshakeIcon } from "./Icons";
import { formatINR } from "@/data/members";

interface WhyJoinViewProps {
  onViewDashboard?: () => void;
}

interface BenefitCardItem {
  title: string;
  description: string;
  accent: "blue" | "green";
  icon: ReactNode;
}

const BENEFIT_CARDS: BenefitCardItem[] = [
  {
    title: "Collective Financial Strength",
    description:
      "Build a stronger common fund through regular member contributions.",
    accent: "blue",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" strokeLinecap="round" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Monthly Savings Discipline",
    description:
      "Encourage consistent financial contributions and responsible saving habits.",
    accent: "green",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: "Loan Opportunities",
    description:
      "Eligible members can request loans according to available fund balance and approved group policies.",
    accent: "blue",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
        <path d="M6 12h.01M18 12h.01" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Interest Income Participation",
    description:
      "Eligible members may participate in the distribution of net interest income according to approved group rules.",
    accent: "green",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 17l6-6 4 4 8-8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M17 7h4v4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: "Financial Transparency",
    description:
      "Access contribution records, loan details, repayments and financial reports.",
    accent: "blue",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M9 15l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: "Community Support",
    description:
      "Become part of a group that encourages mutual financial support and collective development.",
    accent: "green",
    icon: <HandshakeIcon className="w-5 h-5" />,
  },
];

const WORKFLOW_STEPS = [
  {
    step: "Step 1",
    title: "Member Contribution",
    description: "Members contribute their agreed monthly share.",
  },
  {
    step: "Step 2",
    title: "Fund Collection",
    description: "All contributions are recorded and added to the common fund.",
  },
  {
    step: "Step 3",
    title: "Responsible Lending",
    description:
      "Eligible members can request loans subject to approval and available funds.",
  },
  {
    step: "Step 4",
    title: "Interest Collection",
    description: "Interest from approved loans is collected and recorded.",
  },
  {
    step: "Step 5",
    title: "Shared Benefits",
    description:
      "Eligible net interest income may be distributed among members according to approved group policies.",
  },
];

const MEMBER_FEATURES = [
  {
    title: "Monthly Contribution Tracking",
    description: "Clear month-by-month visibility into share commitments.",
  },
  {
    title: "Personal Contribution History",
    description: "Complete record of cumulative shares contributed across the cycle.",
  },
  {
    title: "Loan Application Opportunities",
    description: "Structured process to request member support loans.",
  },
  {
    title: "Loan Repayment Tracking",
    description: "Track active principals, settled loans, and due schedules.",
  },
  {
    title: "Interest Records",
    description: "Documented monthly interest entries tied to each loan.",
  },
  {
    title: "Payment History",
    description: "Verifiable ledger of payment dates, modes, and statuses.",
  },
  {
    title: "Access to Financial Reports",
    description: "Inspect group-wide collection, cash balance, and annual summaries.",
  },
  {
    title: "Group Decision Participation",
    description: "Participate in group discussions according to approved rules.",
  },
];

const TRANSPARENCY_COMMITMENTS = [
  "Accurate contribution records",
  "Documented transactions",
  "Clear loan records",
  "Interest calculation transparency",
  "Repayment history",
  "Financial reporting",
  "Consistent application of group policies",
];

const MEMBER_RESPONSIBILITIES = [
  "Timely monthly share contributions within the cycle schedule",
  "Maintaining responsible borrowing within approved group limits",
  "Prompt payment of applicable monthly interest and principal settlements",
  "Respecting transparent documentation and approved group policies",
];

export function WhyJoinView({ onViewDashboard }: WhyJoinViewProps) {
  const [loanAmountInput, setLoanAmountInput] = useState("50000");
  const [monthlyRateInput, setMonthlyRateInput] = useState("2");
  const [durationMonthsInput, setDurationMonthsInput] = useState("12");
  const [interestMethod, setInterestMethod] = useState<"simple" | "reducing">(
    "simple"
  );

  const calculation = useMemo(() => {
    const principal = Math.max(0, Number(loanAmountInput) || 0);
    const monthlyRatePct = Math.max(0, Number(monthlyRateInput) || 0);
    const months = Math.max(1, Math.min(120, Math.round(Number(durationMonthsInput) || 1)));
    const r = monthlyRatePct / 100;

    if (interestMethod === "simple") {
      const monthlyInterest = principal * r;
      const totalInterest = monthlyInterest * months;
      const totalRepayment = principal + totalInterest;
      return {
        monthlyInterest: Math.round(monthlyInterest),
        totalInterest: Math.round(totalInterest),
        totalRepayment: Math.round(totalRepayment),
        firstMonthInterest: Math.round(monthlyInterest),
      };
    }

    // Reducing balance EMI calculation
    let emi = 0;
    if (r === 0) {
      emi = principal / months;
    } else {
      const factor = Math.pow(1 + r, months);
      emi = (principal * r * factor) / (factor - 1);
    }
    const totalRepayment = emi * months;
    const totalInterest = Math.max(0, totalRepayment - principal);
    const averageMonthlyInterest = totalInterest / months;
    const firstMonthInterest = principal * r;

    return {
      monthlyInterest: Math.round(averageMonthlyInterest),
      totalInterest: Math.round(totalInterest),
      totalRepayment: Math.round(totalRepayment),
      firstMonthInterest: Math.round(firstMonthInterest),
    };
  }, [loanAmountInput, monthlyRateInput, durationMonthsInput, interestMethod]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="w-full bg-slate-50 text-slate-900">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-8 sm:space-y-10">
        {/* Page Header Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-blue-200 p-1 shadow-xs flex items-center justify-center shrink-0">
              <CommunityEmblem />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Membership Prospectus &bull; CTTC Bhubaneswar
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Why Join CTTC FUNDS?
              </h1>
            </div>
          </div>

          {onViewDashboard ? (
            <button
              type="button"
              onClick={onViewDashboard}
              className="rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 text-xs font-semibold px-3.5 py-2 shadow-2xs transition cursor-pointer"
            >
              View Fund Dashboard
            </button>
          ) : (
            <Link
              href="/"
              className="rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 text-xs font-semibold px-3.5 py-2 shadow-2xs transition"
            >
              View Fund Dashboard
            </Link>
          )}
        </div>

        {/* 1. HERO SECTION */}
        <section
          aria-labelledby="why-join-hero-heading"
          className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 p-5 sm:p-8 lg:p-10">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-md bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-800">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                <span>CTTC Bhubaneswar Community Fund</span>
              </div>

              <div>
                <h2
                  id="why-join-hero-heading"
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0a2c7a]"
                >
                  CTTC FUNDS
                </h2>
                <p className="text-base sm:text-lg font-semibold text-emerald-700 mt-1">
                  Together We Grow, Together We Prosper.
                </p>
              </div>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                CTTC FUNDS is a community-based group fund initiative focused on
                financial discipline, collective savings, responsible lending and
                mutual support among members.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => scrollToSection("benefits")}
                  className="rounded-lg bg-[#1976f2] hover:bg-[#0e58cf] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 shadow-xs transition cursor-pointer"
                >
                  Explore Our Benefits
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("how-it-works")}
                  className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold px-4 py-2.5 transition cursor-pointer"
                >
                  How It Works
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center">
              <Image
                src="/images/why-join-hero.svg"
                alt="CTTC FUNDS community savings and financial growth illustration"
                width={640}
                height={440}
                unoptimized
                className="w-full max-w-md h-auto rounded-lg border border-slate-100"
              />
            </div>
          </div>
        </section>

        {/* 2. WHY CHOOSE CTTC FUNDS? */}
        <section id="benefits" className="space-y-4 scroll-mt-20">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
              Core Advantages
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              Why Choose CTTC FUNDS?
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Designed around disciplined savings, accountable records, and
              supportive group participation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {BENEFIT_CARDS.map((card) => (
              <div
                key={card.title}
                className="rounded-xl bg-white border border-slate-200 p-5 shadow-2xs hover:border-blue-300 transition flex flex-col gap-3"
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    card.accent === "green"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-blue-50 text-blue-700 border border-blue-200"
                  }`}
                >
                  {card.icon}
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. HOW CTTC FUNDS WORKS */}
        <section
          id="how-it-works"
          className="rounded-xl bg-white border border-slate-200 p-5 sm:p-7 shadow-xs space-y-6 scroll-mt-20"
        >
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Operational Cycle
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              How CTTC FUNDS Works
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              A clear 5-step cycle from monthly contribution to recorded lending
              and group benefit distribution.
            </p>
          </div>

          {/* Horizontal Timeline on Desktop */}
          <div className="hidden lg:grid lg:grid-cols-5 gap-4 relative">
            <div
              aria-hidden="true"
              className="absolute top-5 left-10 right-10 h-0.5 bg-blue-100"
            />
            {WORKFLOW_STEPS.map((item, idx) => (
              <div key={item.step} className="relative pt-1 space-y-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#1976f2] text-white font-bold text-sm flex items-center justify-center shadow-2xs relative z-10">
                  {idx + 1}
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 h-full">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-blue-700">
                    {item.step}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Vertical Timeline on Mobile / Tablet */}
          <div className="lg:hidden space-y-3 border-l-2 border-blue-200 pl-4 ml-2">
            {WORKFLOW_STEPS.map((item, idx) => (
              <div key={item.step} className="relative">
                <span className="absolute -left-[25px] top-2 w-4 h-4 rounded-full bg-[#1976f2] border-2 border-white flex items-center justify-center text-[9px] font-bold text-white">
                  {idx + 1}
                </span>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-blue-700">
                    {item.step}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. HOW MEMBERS CAN BENEFIT & EARN + ILLUSTRATION */}
        <section className="rounded-xl bg-white border border-slate-200 p-5 sm:p-7 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5">
            <Image
              src="/images/why-join-earning.svg"
              alt="Group lending ledger and shared interest distribution illustration"
              width={560}
              height={360}
              unoptimized
              className="w-full h-auto rounded-lg border border-slate-100"
            />
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Interest-Sharing Model
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                How Members Can Benefit &amp; Earn
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Interest collected from eligible loans contributes to the
              group&apos;s interest income. After applicable expenses and
              adjustments, the distributable amount may be shared equally among
              eligible members according to approved group rules.
            </p>

            {/* Illustrative Example Table */}
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 overflow-hidden">
              <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 text-xs font-bold text-[#0a2c7a]">
                Illustrative Example (Simple Constant Principal Model)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-blue-200/80 text-center">
                <div className="p-3">
                  <div className="text-[11px] text-slate-500">
                    Monthly Interest Rate
                  </div>
                  <div className="text-base font-bold text-[#0a2c7a] mt-0.5">
                    2%
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-slate-500">
                    Example Loan Amount
                  </div>
                  <div className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
                    ₹50,000
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-slate-500">
                    Monthly Interest
                  </div>
                  <div className="text-base font-bold text-emerald-700 mt-0.5 tabular-nums">
                    ₹1,000
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-slate-500">
                    Annual Interest
                  </div>
                  <div className="text-base font-bold text-emerald-700 mt-0.5 tabular-nums">
                    ₹12,000
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-[11px] sm:text-xs text-slate-600 leading-relaxed">
              <strong className="text-slate-800">Important Notice:</strong> All
              figures above are purely illustrative examples — not guaranteed
              income, fixed returns, or guaranteed loan approval. Actual
              distributions depend on repayments, expenses, available funds, and
              approved group policies.
            </div>
          </div>
        </section>

        {/* 5. INTERACTIVE INTEREST CALCULATOR */}
        <section
          id="calculator"
          className="rounded-xl bg-white border border-slate-200 p-5 sm:p-7 shadow-xs space-y-5 scroll-mt-20"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Interactive Estimator
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                Group Loan Interest Calculator
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Estimate group-level interest on a loan under simple interest or
                reducing balance schedules.
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs">
              <button
                type="button"
                onClick={() => setInterestMethod("simple")}
                className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                  interestMethod === "simple"
                    ? "bg-[#1976f2] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Simple Interest
              </button>
              <button
                type="button"
                onClick={() => setInterestMethod("reducing")}
                className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                  interestMethod === "reducing"
                    ? "bg-[#1976f2] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Reducing Balance
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Calculator Inputs */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <label
                  htmlFor="calc-loan-amount"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Loan Amount (₹)
                </label>
                <input
                  id="calc-loan-amount"
                  type="number"
                  min={0}
                  step={1000}
                  value={loanAmountInput}
                  onChange={(e) => setLoanAmountInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="calc-rate"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Monthly Rate (%)
                </label>
                <input
                  id="calc-rate"
                  type="number"
                  min={0}
                  max={25}
                  step={0.1}
                  value={monthlyRateInput}
                  onChange={(e) => setMonthlyRateInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="calc-duration"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Duration (Months)
                </label>
                <input
                  id="calc-duration"
                  type="number"
                  min={1}
                  max={120}
                  step={1}
                  value={durationMonthsInput}
                  onChange={(e) => setDurationMonthsInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 tabular-nums"
                />
              </div>

              <div className="sm:col-span-3 text-[11px] text-slate-600 pt-1">
                Active formula:{" "}
                <strong className="text-slate-900">
                  {interestMethod === "simple"
                    ? "Simple Interest (Principal × Monthly Rate × Months)"
                    : "Reducing Balance EMI Amortization"}
                </strong>
              </div>
            </div>

            {/* Calculator Outputs */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
              <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-900">
                  {interestMethod === "simple"
                    ? "Estimated Monthly Interest"
                    : "Est. Avg. Monthly Interest"}
                </span>
                <span className="text-base font-bold text-[#0a2c7a] tabular-nums">
                  {formatINR(calculation.monthlyInterest)}
                </span>
              </div>

              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-900">
                  Estimated Total Interest
                </span>
                <span className="text-base font-bold text-emerald-700 tabular-nums">
                  {formatINR(calculation.totalInterest)}
                </span>
              </div>

              <div className="rounded-lg bg-slate-100 border border-slate-200 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Estimated Total Repayment
                </span>
                <span className="text-base font-bold text-slate-900 tabular-nums">
                  {formatINR(calculation.totalRepayment)}
                </span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Disclaimer: Estimates are illustrative only and calculate total loan
            interest payable by a borrower to the group fund (not personal
            guaranteed member earnings). In reducing balance mode, first-month
            interest is {formatINR(calculation.firstMonthInterest)} and decreases
            as principal is repaid.
          </p>
        </section>

        {/* 6. MEMBER BENEFITS */}
        <section className="space-y-4">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Member Experience
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              Membership Benefits &amp; Tools
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {MEMBER_FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="rounded-xl bg-white border border-slate-200 p-4 shadow-2xs space-y-1.5"
              >
                <div className="flex items-center gap-2 text-blue-700">
                  <span className="w-5 h-5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center text-xs font-bold shrink-0">
                    ✓
                  </span>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    {feat.title}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed pl-7">
                  {feat.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. TRANSPARENCY & TRUST */}
        <section className="rounded-xl bg-white border border-slate-200 p-5 sm:p-7 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Governance &amp; Accountability
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                Transparency &amp; Trust
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                Every contribution, loan, repayment, and interest entry is
                documented so members can review group records with clarity.
              </p>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TRANSPARENCY_COMMITMENTS.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                >
                  <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                    ✓
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="pt-1">
              {onViewDashboard ? (
                <button
                  type="button"
                  onClick={onViewDashboard}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 shadow-xs transition cursor-pointer"
                >
                  View Fund Dashboard
                </button>
              ) : (
                <Link
                  href="/"
                  className="inline-block rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 shadow-xs transition"
                >
                  View Fund Dashboard
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <Image
              src="/images/why-join-trust.svg"
              alt="Transparent financial records and audit trust illustration"
              width={560}
              height={360}
              unoptimized
              className="w-full h-auto rounded-lg border border-slate-100"
            />
          </div>
        </section>

        {/* FUND LEADERSHIP (MEMBER-MANAGED GROUP FUND) */}
        <section
          aria-labelledby="fund-leadership-heading"
          className="rounded-xl bg-white border border-slate-200 p-5 sm:p-7 shadow-xs space-y-5"
        >
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Member-Managed Group Fund
            </span>
            <h2
              id="fund-leadership-heading"
              className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5"
            >
              Fund Leadership
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
              For a member-managed group fund, designated member leaders guide
              transparent operations, disciplined record keeping, and collective
              decision-making.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#0a2c7a] text-white font-bold text-base flex items-center justify-center shrink-0 shadow-2xs">
                SS
              </div>
              <div className="min-w-0">
                <span className="inline-block rounded-md bg-blue-100 text-blue-800 border border-blue-200 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide">
                  Fund Chairman
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1 truncate">
                  Sudhanshu Sekhar Sethy
                </h3>
                <p className="text-xs sm:text-sm font-medium text-slate-600">
                  Head of CTTC FUNDS
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-700 text-white font-bold text-base flex items-center justify-center shrink-0 shadow-2xs">
                SK
              </div>
              <div className="min-w-0">
                <span className="inline-block rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide">
                  Vice Chairman
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1 truncate">
                  SK Saifullah
                </h3>
                <p className="text-xs sm:text-sm font-medium text-slate-600">
                  Deputy Head of CTTC FUNDS
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 8. OUR VISION & MEMBER RESPONSIBILITIES */}
        <section className="rounded-xl bg-[#0a2c7a] text-white p-5 sm:p-8 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-block rounded-md bg-white/10 border border-white/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              Our Vision
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Stronger Together. Growing Together.
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed max-w-2xl">
              We believe collective financial discipline and mutual support can
              create meaningful opportunities. CTTC FUNDS aims to build a
              financially responsible community where members work together
              towards shared financial goals.
            </p>

            <div className="rounded-lg bg-white/10 border border-white/15 p-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wide text-emerald-300">
                Member Responsibilities
              </div>
              <ul className="space-y-1.5 text-xs text-blue-50">
                {MEMBER_RESPONSIBILITIES.map((resp) => (
                  <li key={resp} className="flex items-start gap-2">
                    <span className="text-emerald-300 font-bold">&bull;</span>
                    <span>{resp}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-sm sm:text-base font-bold text-emerald-300 pt-1">
              Your Contribution. Our Collective Strength. Our Shared Future.
            </p>
          </div>

          <div className="lg:col-span-5">
            <Image
              src="/images/why-join-vision.svg"
              alt="Stronger Together CTTC FUNDS collective vision illustration"
              width={560}
              height={320}
              unoptimized
              className="w-full h-auto rounded-lg border border-white/15"
            />
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-slate-200 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-white border border-slate-200 p-0.5 flex items-center justify-center">
              <CommunityEmblem />
            </div>
            <span className="font-semibold text-slate-700">CTTC FUNDS</span>
            <span>&bull; Together We Grow, Together We Prosper.</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => scrollToSection("calculator")}
              className="text-blue-700 hover:underline font-medium cursor-pointer"
            >
              Interest Calculator
            </button>
            {onViewDashboard ? (
              <button
                type="button"
                onClick={onViewDashboard}
                className="text-emerald-700 hover:underline font-semibold cursor-pointer"
              >
                View Fund Dashboard
              </button>
            ) : (
              <Link
                href="/"
                className="text-emerald-700 hover:underline font-semibold"
              >
                View Fund Dashboard
              </Link>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
