"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  getIdTokenResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import {
  CYCLE_MONTHS,
  DEFAULT_ACTIVE_MONTH_INDEX,
  allocateInterestAcrossLoans,
  computeFundMetrics,
  computeMonthlyInterest,
  getCycleMonth,
  getMemberInterestDueForMonth,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import {
  auth,
  initFirebaseAnalytics,
  saveGroupFundState,
  subscribeGroupFundState,
} from "@/lib/firebase";
import { DashboardView } from "./DashboardView";
import { CommunityEmblem, HamburgerIcon } from "./Icons";
import { LoanView } from "./LoanView";
import { MemberDetailsView } from "./MemberDetailsView";
import { MembersListView } from "./MembersListView";
import { NewPaymentPasswordModal } from "./NewPaymentPasswordModal";
import { NewPaymentView } from "./NewPaymentView";
import { ReportsView } from "./ReportsView";
import { SettingsView } from "./SettingsView";
import { Sidebar, type AppView } from "./Sidebar";
import { TransactionsView } from "./TransactionsView";

export function GroupFundApp() {
  const [authStatus, setAuthStatus] = useState<
    "checking" | "signed-out" | "authorized" | "not-admin" | "error"
  >("checking");
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [dataStatus, setDataStatus] = useState<
    "loading" | "ready" | "empty" | "error"
  >("loading");
  const [dataError, setDataError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const saveInProgress = useRef(false);
  const [view, setView] = useState<AppView | "member-details">("dashboard");
  const [memberReturnView, setMemberReturnView] = useState<AppView>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pendingPinView, setPendingPinView] = useState<
    "new-payment" | "loan" | null
  >(null);
  const [createLoanModalOpen, setCreateLoanModalOpen] = useState(false);
  const [addMemberModalOpen, setAddMemberModalOpen] = useState(false);
  const [activeMonthIndex, setActiveMonthIndex] = useState(
    DEFAULT_ACTIVE_MONTH_INDEX
  );
  const [members, setMembers] = useState<Member[]>([]);
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const [selectedMemberId, setSelectedMemberId] = useState<number>(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);

  useEffect(() => {
    let isMounted = true;
    void initFirebaseAnalytics();
    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        if (!isMounted) return;
        setFirebaseUser(user);
        setAuthError("");
        if (!user) {
          setAuthStatus("signed-out");
          return;
        }

        setAuthStatus("checking");
        try {
          const token = await getIdTokenResult(user, true);
          if (!isMounted) return;
          const isAdmin = token.claims.admin === true;
          if (isAdmin) setDataStatus("loading");
          setAuthStatus(isAdmin ? "authorized" : "not-admin");
        } catch (error) {
          if (!isMounted) return;
          setAuthError(
            error instanceof Error ? error.message : "Could not verify access."
          );
          setAuthStatus("error");
        }
      },
      (error) => {
        if (!isMounted) return;
        setAuthError(error.message);
        setAuthStatus("error");
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authStatus !== "authorized") return;
    const unsubscribe = subscribeGroupFundState(
      (remote) => {
        if (!remote) {
          setMembers([]);
          setLoans([]);
          setTransactions([]);
          setDataStatus("empty");
          return;
        }
        setMembers(remote.members);
        setLoans(remote.loans);
        setTransactions(remote.transactions);
        setDataError("");
        setDataStatus("ready");
      },
      (error) => {
        setDataError(error.message);
        setDataStatus("error");
      }
    );
    return unsubscribe;
  }, [authStatus]);

  const persistGroupFundState = async (state: {
    members: Member[];
    loans: Loan[];
    transactions: Transaction[];
  }) => {
    if (saveInProgress.current) return;
    saveInProgress.current = true;
    setIsSaving(true);
    setSaveError("");
    try {
      await saveGroupFundState(state);
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? `Firestore save failed: ${error.message}`
          : "Firestore save failed. Please retry."
      );
    } finally {
      saveInProgress.current = false;
      setIsSaving(false);
    }
  };

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsAuthenticating(true);
    setAuthError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword("");
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Firebase sign-in failed."
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleRefreshAdminClaim = async () => {
    if (!firebaseUser) return;
    setAuthError("");
    try {
      const token = await getIdTokenResult(firebaseUser, true);
      const isAdmin = token.claims.admin === true;
      if (isAdmin) setDataStatus("loading");
      setAuthStatus(isAdmin ? "authorized" : "not-admin");
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Could not verify access."
      );
      setAuthStatus("error");
    }
  };

  const handleSignOut = async () => {
    setAuthError("");
    try {
      await signOut(auth);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Firebase sign-out failed."
      );
    }
  };

  const navigateTo = (nextView: AppView) => {
    setCreateLoanModalOpen(false);
    setAddMemberModalOpen(false);
    if (nextView === "new-payment" || nextView === "loan") {
      setSidebarOpen(false);
      setPendingPinView(nextView);
      return;
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePinSuccess = () => {
    if (!pendingPinView) return;
    const targetView = pendingPinView;
    setPendingPinView(null);
    setCreateLoanModalOpen(false);
    setAddMemberModalOpen(false);
    setView(targetView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAddMember = ({
    name,
    amount,
    note,
  }: {
    name: string;
    amount: number;
    note: string;
  }) => {
    const nextId =
      members.reduce((maxId, m) => Math.max(maxId, m.id), 0) + 1;
    const newMember: Member = {
      id: nextId,
      name: name.trim(),
      amount,
      status: "Pending",
      note: note.trim() || "Group fund member",
    };
    const nextMembers = [...members, newMember];
    void persistGroupFundState({
      members: nextMembers,
      loans,
      transactions,
    });
  };

  const openMemberDetails = (
    memberId: number,
    returnTo: AppView = "dashboard"
  ) => {
    setSelectedMemberId(memberId);
    setMemberReturnView(returnTo);
    setView("member-details");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAddPayment = ({
    memberId,
    monthIndex,
    shareAmount,
    method,
    note,
  }: {
    memberId: number;
    monthIndex: number;
    shareAmount: number;
    interestAmount: number;
    method: PaymentMethod;
    note: string;
  }) => {
    const member = sortedMembers.find((m) => m.id === memberId);
    if (!member) return;
    if (
      transactions.some(
        (transaction) =>
          transaction.kind === "share" &&
          transaction.memberId === memberId &&
          transaction.monthIndex === monthIndex
      )
    ) {
      return;
    }

    const cm = getCycleMonth(monthIndex);
    const nextSeq = transactions.length + 1;
    const interestDue = getMemberInterestDueForMonth(
      member,
      monthIndex,
      loans,
      transactions
    );
    const interestBearingLoans = loans.filter((loan) => {
      if (
        loan.memberId !== memberId ||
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
    });
    const interestAllocations = allocateInterestAcrossLoans(
      interestDue,
      interestBearingLoans
    );
    const newTx: Transaction = {
      id: `TXN-${cm.code}-${String(nextSeq).padStart(2, "0")}`,
      kind: "share",
      memberId: member.id,
      memberName: member.name,
      monthIndex,
      month: cm.short,
      shareAmount,
      interestAmount: interestDue,
      principalAmount: 0,
      amount: shareAmount + interestDue,
      date: `12 ${cm.short}`,
      method,
      status: "Paid",
      note,
    };
    const nextTransactions = [newTx, ...transactions];
    const nextLoans = interestDue > 0
      ? loans.map((loan) => {
          if (!interestBearingLoans.some((bearingLoan) => bearingLoan.id === loan.id)) {
            return loan;
          }
          if (loan.paidInterestMonths.includes(monthIndex)) return loan;
          return {
            ...loan,
            monthsInterestPaid: loan.monthsInterestPaid + 1,
            interestPaidTotal:
              loan.interestPaidTotal + (interestAllocations.get(loan.id) ?? 0),
            paidInterestMonths: [...loan.paidInterestMonths, monthIndex],
          };
        })
      : loans;

    void persistGroupFundState({
      members,
      loans: nextLoans,
      transactions: nextTransactions,
    });
  };

  const handleCreateLoan = ({
    memberId,
    principal,
    issueMonthIndex,
    issueDate,
    method,
    note,
  }: {
    memberId: number;
    principal: number;
    issueMonthIndex: number;
    issueDate: string;
    method: PaymentMethod;
    note: string;
  }) => {
    const metrics = computeFundMetrics(transactions, loans);
    if (principal <= 0 || principal > metrics.availableCashBalance) return;

    const member = sortedMembers.find((m) => m.id === memberId);
    if (!member) return;

    if (
      issueMonthIndex < 1 ||
      issueMonthIndex > CYCLE_MONTHS.length ||
      principal > metrics.availableCashBalance
    ) {
      return;
    }

    const issueCm = getCycleMonth(issueMonthIndex);
    const interestStartIdx = issueMonthIndex + 1;
    const interestStartCm =
      interestStartIdx <= CYCLE_MONTHS.length
        ? getCycleMonth(interestStartIdx)
        : null;
    const monthlyInterest = computeMonthlyInterest(principal);
    const loanNum = loans.length + 1;
    const loanId = `LOAN-${String(loanNum).padStart(2, "0")}`;

    const newLoan: Loan = {
      id: loanId,
      memberId: member.id,
      memberName: member.name,
      principal,
      issueMonthIndex,
      issueMonth: issueCm.short,
      issueDate,
      interestStartMonthIndex: interestStartIdx,
      interestStartMonth: interestStartCm?.short ?? "After cycle",
      monthlyInterest,
      method,
      note,
      status: "Active",
      monthsInterestPaid: 0,
      interestPaidTotal: 0,
      paidInterestMonths: [],
    };

    const loanTx: Transaction = {
      id: `TXN-LOAN-${issueCm.code}-${String(loanNum).padStart(2, "0")}`,
      kind: "loan_issue",
      memberId: member.id,
      memberName: member.name,
      monthIndex: issueMonthIndex,
      month: issueCm.short,
      shareAmount: 0,
      interestAmount: 0,
      principalAmount: principal,
      amount: principal,
      date: issueDate,
      method,
      status: "Disbursed",
      note: `Loan ${loanId} issued (${note})`,
    };

    const nextLoans = [newLoan, ...loans];
    const nextTransactions = [loanTx, ...transactions];
    void persistGroupFundState({
      members,
      loans: nextLoans,
      transactions: nextTransactions,
    });
  };

  const handleRecordLoanMonthlyPayment = ({
    loanId,
    monthIndex,
    method,
  }: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => {
    const loan = loans.find((l) => l.id === loanId && l.status === "Active");
    if (!loan) return;

    const member = sortedMembers.find((m) => m.id === loan.memberId);
    if (!member) return;
    if (
      monthIndex <= loan.issueMonthIndex ||
      monthIndex > CYCLE_MONTHS.length ||
      transactions.some(
        (transaction) =>
          transaction.kind === "share" &&
          transaction.memberId === member.id &&
          transaction.monthIndex === monthIndex
      )
    ) {
      return;
    }

    const cm = getCycleMonth(monthIndex);
    const nextSeq = transactions.length + 1;
    const interestDue = getMemberInterestDueForMonth(
      member,
      monthIndex,
      loans,
      transactions
    );
    const interestBearingLoans = loans.filter(
      (candidate) =>
        candidate.memberId === member.id &&
        candidate.status === "Active" &&
        monthIndex >= candidate.interestStartMonthIndex
    );
    const interestAllocations = allocateInterestAcrossLoans(
      interestDue,
      interestBearingLoans
    );

    const paymentTx: Transaction = {
      id: `TXN-${cm.code}-${String(nextSeq).padStart(2, "0")}`,
      kind: "share",
      memberId: member.id,
      memberName: member.name,
      monthIndex,
      month: cm.short,
      shareAmount: member.amount,
      interestAmount: interestDue,
      principalAmount: 0,
      amount: member.amount + interestDue,
      date: `12 ${cm.short}`,
      method,
      status: "Paid",
      note: "Monthly share + 1% interest",
    };

    const nextTransactions = [paymentTx, ...transactions];
    const nextLoans = loans.map((l) => {
      if (!interestBearingLoans.some((bearingLoan) => bearingLoan.id === l.id)) {
        return l;
      }
      const alreadyPaid = l.paidInterestMonths.includes(monthIndex);
      if (alreadyPaid) return l;
      const interestAmount = interestAllocations.get(l.id) ?? 0;
      return {
        ...l,
        monthsInterestPaid: l.monthsInterestPaid + 1,
        interestPaidTotal: l.interestPaidTotal + interestAmount,
        paidInterestMonths: [...l.paidInterestMonths, monthIndex],
      };
    });

    void persistGroupFundState({
      members,
      loans: nextLoans,
      transactions: nextTransactions,
    });
  };

  const handleSettleLoan = ({
    loanId,
    monthIndex,
    method,
  }: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => {
    const loan = loans.find((l) => l.id === loanId && l.status === "Active");
    if (!loan) return;
    if (
      monthIndex < loan.issueMonthIndex ||
      monthIndex < 1 ||
      monthIndex > CYCLE_MONTHS.length
    ) {
      return;
    }

    const cm = getCycleMonth(monthIndex);
    const settleDate = `25 ${cm.short}`;
    const settleSeq = transactions.length + 1;
    const memberActiveLoans = loans.filter(
      (candidate) =>
        candidate.memberId === loan.memberId &&
        candidate.status === "Active" &&
        monthIndex >= candidate.interestStartMonthIndex
    );
    const interestAlreadyPaid = memberActiveLoans.some((candidate) =>
      candidate.paidInterestMonths.includes(monthIndex)
    );
    const interestDue = interestAlreadyPaid
      ? 0
      : computeMonthlyInterest(
          memberActiveLoans.reduce((sum, candidate) => sum + candidate.principal, 0)
        );
    const interestAllocations = allocateInterestAcrossLoans(
      interestDue,
      memberActiveLoans
    );

    const settleTx: Transaction = {
      id: `TXN-LOAN-SET-${String(settleSeq).padStart(2, "0")}`,
      kind: "loan_settlement",
      memberId: loan.memberId,
      memberName: loan.memberName,
      monthIndex,
      month: cm.short,
      shareAmount: 0,
      interestAmount: interestDue,
      principalAmount: loan.principal,
      amount: loan.principal + interestDue,
      date: settleDate,
      method,
      status: "Settled",
      note: `Full settlement of ${loan.id} (Principal + final 1% interest)`,
    };

    const nextTransactions = [settleTx, ...transactions];
    const nextLoans = loans.map((l) => {
      const interestPaid = interestAllocations.get(l.id) ?? 0;
      const bearsInterestThisMonth = memberActiveLoans.some(
        (activeLoan) => activeLoan.id === l.id
      );
      const interestNotPreviouslyPaid =
        bearsInterestThisMonth &&
        interestDue > 0 &&
        !l.paidInterestMonths.includes(monthIndex);
      if (l.id === loanId) {
        return {
          ...l,
          status: "Settled" as const,
          monthsInterestPaid:
            l.monthsInterestPaid + (interestNotPreviouslyPaid ? 1 : 0),
          interestPaidTotal: l.interestPaidTotal + interestPaid,
          paidInterestMonths:
            interestNotPreviouslyPaid
              ? [...l.paidInterestMonths, monthIndex]
              : l.paidInterestMonths,
          settledMonth: cm.short,
          settledMonthIndex: monthIndex,
          settledDate: settleDate,
        };
      }
      if (!interestNotPreviouslyPaid) {
        return l;
      }
      return {
        ...l,
        monthsInterestPaid: l.monthsInterestPaid + 1,
        interestPaidTotal: l.interestPaidTotal + interestPaid,
        paidInterestMonths: [...l.paidInterestMonths, monthIndex],
      };
    });

    void persistGroupFundState({
      members,
      loans: nextLoans,
      transactions: nextTransactions,
    });
  };

  const activeLoansCount = loans.filter((l) => l.status === "Active").length;
  const selectedMember =
    view === "member-details"
      ? sortedMembers.find((m) => m.id === selectedMemberId) ?? sortedMembers[0]
      : null;
  const selectedMemberRank = selectedMember
    ? sortedMembers.findIndex((m) => m.id === selectedMember.id) + 1
    : null;

  const subHeader = selectedMember
    ? {
        title: selectedMember.name,
        subtitle: `Member #${selectedMemberRank} • ${getCycleMonth(activeMonthIndex).short}`,
        onBack: () => navigateTo(memberReturnView),
      }
    : view === "members"
      ? {
          title: "Members",
          subtitle: `${members.length} Active Members • Oct 2026 – Sep 2027`,
          onBack: () => navigateTo("dashboard"),
        }
      : view === "loan"
        ? {
            title: "Loan Management",
            subtitle: "Member Support • Simple & Transparent",
            onBack: () => navigateTo("dashboard"),
          }
        : view === "transactions"
          ? {
              title: "Transactions",
              subtitle: `${transactions.length} Entries • Shares & Loans`,
              onBack: () => navigateTo("dashboard"),
            }
          : view === "new-payment"
            ? {
                title: "New Payment",
                subtitle: "Record Member Contribution",
                onBack: () => navigateTo("dashboard"),
              }
            : view === "reports"
              ? {
                  title: "Reports",
                  subtitle: "12-Month Summary & Interest Pool",
                  onBack: () => navigateTo("dashboard"),
                }
              : view === "settings"
                ? {
                    title: "Settings",
                    subtitle: "Group Configuration & Alerts",
                    onBack: () => navigateTo("dashboard"),
                  }
                : null;

  if (authStatus === "checking") {
    return (
      <main className="min-h-screen bg-[#eef5ff] flex items-center justify-center p-4">
        <p className="rounded-2xl bg-white border border-blue-200 px-5 py-4 text-sm font-bold text-[#0a2c7a] shadow-sm">
          Checking Firebase access…
        </p>
      </main>
    );
  }

  if (authStatus === "signed-out") {
    return (
      <main className="min-h-screen bg-[#eef5ff] flex items-center justify-center p-4">
        <form
          onSubmit={handleSignIn}
          className="w-full max-w-md rounded-3xl bg-white border border-blue-200 shadow-xl overflow-hidden"
        >
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-6 py-5">
            <h1 className="text-xl font-black italic">Our Group — Group Fund</h1>
            <p className="mt-1 text-xs font-medium text-blue-100">
              Sign in to load live fund data from Firestore.
            </p>
          </div>
          <div className="p-6 space-y-4">
            <div>
              <label htmlFor="firebase-email" className="block text-xs font-bold text-[#0c3582] mb-1.5">
                Admin email
              </label>
              <input
                id="firebase-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
            <div>
              <label htmlFor="firebase-password" className="block text-xs font-bold text-[#0c3582] mb-1.5">
                Password
              </label>
              <input
                id="firebase-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
            {authError && (
              <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full rounded-xl bg-gradient-to-b from-[#1e73f0] to-[#0846b8] px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-50"
            >
              {isAuthenticating ? "Signing in…" : "Sign in"}
            </button>
          </div>
        </form>
      </main>
    );
  }

  if (authStatus === "not-admin" || authStatus === "error") {
    return (
      <main className="min-h-screen bg-[#eef5ff] flex items-center justify-center p-4">
        <section className="w-full max-w-lg rounded-3xl bg-white border border-blue-200 p-6 shadow-xl space-y-4">
          <h1 className="text-lg font-black text-[#0a2c7a]">
            Firebase admin access required
          </h1>
          <p className="text-sm text-slate-600">
            Fund records are private. This account needs the Firebase custom
            claim <code className="font-bold">admin: true</code> to read or
            change the Firestore state.
          </p>
          {authError && (
            <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
              {authError}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleRefreshAdminClaim()}
              className="rounded-xl bg-[#1e73f0] px-4 py-2 text-xs font-bold text-white"
            >
              Refresh access
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
            >
              Sign out
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (dataStatus === "loading") {
    return (
      <main className="min-h-screen bg-[#eef5ff] flex items-center justify-center p-4">
        <p className="rounded-2xl bg-white border border-blue-200 px-5 py-4 text-sm font-bold text-[#0a2c7a] shadow-sm">
          Loading live fund data from Firestore…
        </p>
      </main>
    );
  }

  if (dataStatus === "error") {
    return (
      <main className="min-h-screen bg-[#eef5ff] flex items-center justify-center p-4">
        <section className="w-full max-w-lg rounded-3xl bg-white border border-red-200 p-6 shadow-xl space-y-3">
          <h1 className="text-lg font-black text-red-800">
            Could not load Firestore data
          </h1>
          <p role="alert" className="text-sm text-red-700">{dataError}</p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
          >
            Sign out
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#eef5ff]">
      {/* Unified Sticky Top Header Bar */}
      <header className="sticky top-0 z-30 h-16 bg-gradient-to-r from-[#1e73f0] via-[#1258cf] to-[#0846b8] text-white px-3 sm:px-5 shadow-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {!subHeader && (
            <>
              {/* Mobile Drawer Toggle */}
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label={
                  sidebarOpen ? "Close navigation menu" : "Open navigation menu"
                }
                aria-expanded={sidebarOpen}
                className="md:hidden p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer shrink-0"
              >
                <HamburgerIcon className="w-6 h-6" />
              </button>

              {/* Desktop Docked Sidebar Toggle */}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                aria-label={
                  sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
                }
                className="hidden md:inline-flex p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer shrink-0"
              >
                <HamburgerIcon className="w-6 h-6" />
              </button>
            </>
          )}

          {subHeader ? (
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={subHeader.onBack}
                aria-label="Go back"
                className="p-1.5 rounded-xl bg-white hover:bg-blue-50 text-[#0a2c7a] shadow-sm transition cursor-pointer shrink-0"
              >
                <svg
                  className="w-4 h-4 sm:w-5 sm:h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                >
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
              <div className="leading-tight truncate">
                <h1 className="text-[16px] sm:text-[19px] font-black italic tracking-tight drop-shadow-sm truncate">
                  {subHeader.title}
                </h1>
                <div className="text-[9px] sm:text-[10px] font-medium italic text-amber-300 tracking-wide truncate">
                  {subHeader.subtitle}
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigateTo("dashboard")}
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full bg-white p-0.5 shadow-sm ring-2 ring-amber-300/70 shrink-0 flex items-center justify-center overflow-hidden">
                <CommunityEmblem />
              </div>
              <div className="leading-tight truncate">
                <h1 className="text-[15px] sm:text-[19px] font-black italic tracking-tight drop-shadow-sm truncate">
                  Our Group &bull; Group Fund
                </h1>
                <div className="text-[9px] sm:text-[10px] font-medium italic text-amber-300 tracking-wide truncate">
                  Savings &bull; Support &bull; Prosperity
                </div>
              </div>
            </button>
          )}
        </div>

        {/* Right Controls: Notifications on Home only, "+ Create Loan" on Loan */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <label className="sr-only" htmlFor="active-cycle-month">
            Active fund month
          </label>
          <select
            id="active-cycle-month"
            value={activeMonthIndex}
            onChange={(event) => setActiveMonthIndex(Number(event.target.value))}
            className="max-w-[108px] sm:max-w-none rounded-lg border border-white/30 bg-white/10 px-2 py-1.5 text-[10px] sm:text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-300"
          >
            {CYCLE_MONTHS.map((month) => (
              <option key={month.index} value={month.index} className="text-slate-900">
                {month.short}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="rounded-lg border border-white/30 px-2 py-1.5 text-[10px] sm:text-xs font-bold text-white hover:bg-white/10"
          >
            Sign out
          </button>

          {!subHeader && (
            <button
              type="button"
              aria-label="Notifications"
              className="relative p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer shrink-0"
            >
              <svg className="w-6 h-6 fill-white" viewBox="0 0 24 24">
                <path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-1.7 1.7a1 1 0 0 0 .7 1.7h16a1 1 0 0 0 .7-1.7L19 16z" />
              </svg>
              <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-[#135cd4]">
                {activeLoansCount > 0 ? activeLoansCount : 2}
              </span>
            </button>
          )}

          {view === "members" && (
            <button
              type="button"
              onClick={() => setAddMemberModalOpen(true)}
              className="bg-white hover:bg-blue-50 text-[#0a2c7a] text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-sm inline-flex items-center gap-1 transition cursor-pointer"
            >
              <span>+Add Member</span>
            </button>
          )}

          {view === "loan" && (
            <button
              type="button"
              onClick={() => setCreateLoanModalOpen(true)}
              className="bg-white hover:bg-blue-50 text-[#0a2c7a] text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-sm inline-flex items-center gap-1 transition cursor-pointer"
            >
              <span>+ Create Loan</span>
            </button>
          )}
        </div>
      </header>

      {dataStatus === "empty" && (
        <div className="mx-3 mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 sm:mx-5">
          Firestore is connected, but the group state document is empty. Add a
          member to begin; subsequent data will be stored in Firestore.
        </div>
      )}
      {saveError && (
        <div role="alert" className="mx-3 mt-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 sm:mx-5">
          {saveError}
        </div>
      )}
      {isSaving && (
        <div className="mx-3 mt-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 sm:mx-5">
          Saving changes to Firestore…
        </div>
      )}

      {/* Body: Collapsible Desktop Sidebar + Mobile Drawer + Active Content */}
      <div className="flex flex-1 min-w-0">
        <Sidebar
          activeView={view === "member-details" ? "members" : view}
          isOpen={sidebarOpen}
          isCollapsed={sidebarCollapsed}
          activeLoansCount={activeLoansCount}
          memberCount={members.length}
          onNavigate={navigateTo}
          onClose={() => setSidebarOpen(false)}
        />

        <div className="flex-1 min-w-0">
          {view === "dashboard" && (
            <DashboardView
              members={sortedMembers}
              activeMonthIndex={activeMonthIndex}
              transactions={transactions}
              loans={loans}
              onOpenMemberDetails={(id) => openMemberDetails(id, "dashboard")}
              onNavigate={navigateTo}
            />
          )}

          {view === "members" && (
            <MembersListView
              members={sortedMembers}
              activeMonthIndex={activeMonthIndex}
              transactions={transactions}
              loans={loans}
              showAddModal={addMemberModalOpen}
              onCloseAddModal={() => setAddMemberModalOpen(false)}
              onAddMember={handleAddMember}
              onSelectMember={(id) => openMemberDetails(id, "members")}
            />
          )}

          {view === "member-details" && selectedMember && (
            <MemberDetailsView
              member={selectedMember}
              members={sortedMembers}
              activeMonthIndex={activeMonthIndex}
              transactions={transactions}
              loans={loans}
            />
          )}

          {view === "loan" && (
            <LoanView
              members={sortedMembers}
              activeMonthIndex={activeMonthIndex}
              loans={loans}
              transactions={transactions}
              showCreateModal={createLoanModalOpen}
              onOpenCreateModal={() => setCreateLoanModalOpen(true)}
              onCloseCreateModal={() => setCreateLoanModalOpen(false)}
              onCreateLoan={handleCreateLoan}
              onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
              onSettleLoan={handleSettleLoan}
            />
          )}

          {view === "new-payment" && (
            <NewPaymentView
              key={activeMonthIndex}
              members={sortedMembers}
              activeMonthIndex={activeMonthIndex}
              loans={loans}
              transactions={transactions}
              onBack={() => navigateTo("dashboard")}
              onAddPayment={handleAddPayment}
              onViewTransactions={() => navigateTo("transactions")}
            />
          )}

          {view === "transactions" && (
            <TransactionsView
              transactions={transactions}
              onNewPayment={() => navigateTo("new-payment")}
            />
          )}

          {view === "reports" && (
            <ReportsView
              members={sortedMembers}
              activeMonthIndex={activeMonthIndex}
              transactions={transactions}
              loans={loans}
            />
          )}

          {view === "settings" && <SettingsView />}
        </div>
      </div>

      {pendingPinView && (
        <NewPaymentPasswordModal
          title={
            pendingPinView === "loan"
              ? "Loan Management Access"
              : "New Payment Access"
          }
          onSuccess={handlePinSuccess}
          onClose={() => setPendingPinView(null)}
        />
      )}
    </div>
  );
}
