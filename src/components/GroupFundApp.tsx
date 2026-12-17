"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_ACTIVE_MONTH_INDEX,
  getCycleMonth,
  getMemberBillingForMonth,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import {
  addMemberMutation,
  addPaymentMutation,
  createLoanMutation,
  deleteLoanMutation,
  deleteMemberMutation,
  deleteTransactionMutation,
  normalizeFundState,
  recordLoanMonthlyPaymentMutation,
  settleLoanMutation,
  updateLoanMutation,
  updateMemberMutation,
  updateTransactionMutation,
  upsertMonthPaymentMutation,
} from "@/lib/fund-mutations";
import {
  ApiRequestError,
  initFirebaseAnalytics,
  saveGroupFundState,
  subscribeGroupFundState,
  type GroupFundPersistedState,
} from "@/lib/firebase";
import {
  cacheGroupFundData,
  completeQueuedGroupFundWrite,
  loadLocalGroupFundData,
  queueGroupFundWrite,
  type PendingGroupFundWrite,
} from "@/lib/local-store";
import { PermissionProvider, usePermissions } from "@/lib/permissions";
import {
  useActionFeedback,
  type ActionFeedbackMessages,
} from "./ActionFeedbackProvider";
import {
  type CttcHistoryState,
  commitCttcHistoryState,
  hasCttcSidebarOverlay,
  initCttcHistory,
  popCttcSidebarOverlay,
  pushCttcSidebarOverlay,
  stepCttcBack,
  syncCttcHistoryFromPopState,
} from "@/lib/app-history";
import { CreateLoanView, type CreateLoanPayload } from "./CreateLoanView";
import { DashboardView } from "./DashboardView";
import { CommunityEmblem, HamburgerIcon } from "./Icons";
import { LoanView } from "./LoanView";
import { MemberDetailsView } from "./MemberDetailsView";
import { MembersListView } from "./MembersListView";
import { NewPaymentView } from "./NewPaymentView";
import { PublicFundCollectionView } from "./PublicFundCollectionView";
import { ReportsView } from "./ReportsView";
import { SettingsView } from "./SettingsView";
import { Sidebar, type AppView } from "./Sidebar";
import { TransactionsView } from "./TransactionsView";
import { WhyJoinView } from "./WhyJoinView";
import { DesktopDashboardView } from "./desktop/DesktopDashboardView";
import { DesktopFundCollectionView } from "./desktop/DesktopFundCollectionView";
import { DesktopInterestView } from "./desktop/DesktopInterestView";
import { DesktopLoansView } from "./desktop/DesktopLoansView";
import { DesktopMemberDetailsView } from "./desktop/DesktopMemberDetailsView";
import { DesktopMembersView } from "./desktop/DesktopMembersView";
import { DesktopReportsView } from "./desktop/DesktopReportsView";
import { DesktopSettingsView } from "./desktop/DesktopSettingsView";
import { DesktopSidebar } from "./desktop/DesktopSidebar";
import { DesktopTopBar } from "./desktop/DesktopTopBar";
import { DesktopTransactionsView } from "./desktop/DesktopTransactionsView";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";
const TABLET_ONLY_MEDIA_QUERY = "(min-width: 768px) and (max-width: 1023px)";

function makeMediaStore(query: string) {
  return {
    subscribe: (callback: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", callback);
      return () => mql.removeEventListener("change", callback);
    },
    getSnapshot: () => window.matchMedia(query).matches,
  };
}

const desktopMediaStore = makeMediaStore(DESKTOP_MEDIA_QUERY);
const tabletMediaStore = makeMediaStore(TABLET_ONLY_MEDIA_QUERY);

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    desktopMediaStore.subscribe,
    desktopMediaStore.getSnapshot,
    () => false
  );
}

function useIsTablet(): boolean {
  return useSyncExternalStore(
    tabletMediaStore.subscribe,
    tabletMediaStore.getSnapshot,
    () => false
  );
}

async function syncStateToCloudAndCache(
  state: GroupFundPersistedState,
  sessionToken: string,
  expectedUpdatedAt: number | null,
  hasQueuedWrite: boolean
): Promise<{ newVersion: number; syncedAt: number }> {
  const newVersion = await saveGroupFundState(
    state,
    { sessionToken },
    expectedUpdatedAt
  );
  const syncedAt = Date.now();
  const cached = {
    state,
    updatedAt: newVersion,
    lastSyncedAt: syncedAt,
  };
  if (hasQueuedWrite) {
    await completeQueuedGroupFundWrite(cached);
  } else {
    await cacheGroupFundData(cached);
  }
  return { newVersion, syncedAt };
}

function isAuthError(error: unknown): boolean {
  if (error instanceof ApiRequestError) {
    return error.status === 401 || error.status === 403;
  }
  const msg = error instanceof Error ? error.message.toLowerCase() : "";
  return (
    msg.includes("admin authorization") ||
    msg.includes("admin session") ||
    msg.includes("invalid security pin")
  );
}

export function GroupFundApp({
  initialView = "dashboard",
}: {
  initialView?: AppView;
} = {}) {
  return (
    <PermissionProvider mode="public">
      <GroupFundAppInner initialView={initialView} />
    </PermissionProvider>
  );
}

function GroupFundAppInner({
  initialView = "dashboard",
}: {
  initialView?: AppView;
}) {
  const {
    isAdmin,
    requireAdmin,
    closeAdminAuthorization,
    lockAdminMode,
    invalidateAdminSession,
  } = usePermissions();
  const { startProcessing, clearProcessing, showSuccess, showError } =
    useActionFeedback();

  const [dataError, setDataError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const saveInProgress = useRef(false);
  const [remoteUpdatedAt, setRemoteUpdatedAt] = useState<number | null>(null);
  const [queuedWrite, setQueuedWrite] = useState<PendingGroupFundWrite | null>(
    null
  );
  const [hasSyncConflict, setHasSyncConflict] = useState(false);
  const isDesktop = useIsDesktop();
  const isTablet = useIsTablet();
  const [isOnline, setIsOnline] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const queuedWriteRef = useRef<PendingGroupFundWrite | null>(null);
  const lastSyncedAtRef = useRef<number | null>(null);
  const [view, setView] = useState<AppView | "member-details">(initialView);
  const [memberReturnView, setMemberReturnView] =
    useState<AppView>(initialView);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsedOverride, setSidebarCollapsedOverride] = useState<
    boolean | null
  >(null);
  const sidebarCollapsed = sidebarCollapsedOverride ?? isTablet;
  const [addMemberModalOpen, setAddMemberModalOpen] = useState(false);
  const activeMonthIndex = DEFAULT_ACTIVE_MONTH_INDEX;
  const [members, setMembers] = useState<Member[]>([]);
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const [selectedMemberId, setSelectedMemberId] = useState<number>(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [isEmpty, setIsEmpty] = useState(false);

  useEffect(() => {
    void initFirebaseAnalytics();
    let cancelled = false;
    let unsubscribe = () => {};

    void loadLocalGroupFundData()
      .then(({ cached, pending }) => {
        if (cancelled) return;
        const hasCachedData = cached !== null;
        if (cached) {
          const normalizedCached = normalizeFundState(cached.state);
          setMembers(normalizedCached.members);
          setLoans(normalizedCached.loans);
          setTransactions(normalizedCached.transactions);
          setRemoteUpdatedAt(cached.updatedAt);
          lastSyncedAtRef.current = cached.lastSyncedAt;
          setLastSyncedAt(cached.lastSyncedAt);
          setIsEmpty(false);
        }
        if (pending) {
          const normalizedPendingState = normalizeFundState(pending.state);
          const normalizedPending = {
            ...pending,
            state: normalizedPendingState,
          };
          queuedWriteRef.current = normalizedPending;
          setQueuedWrite(normalizedPending);
          setMembers(normalizedPendingState.members);
          setLoans(normalizedPendingState.loans);
          setTransactions(normalizedPendingState.transactions);
          setIsEmpty(false);
        }

        unsubscribe = subscribeGroupFundState(
          (remote, isFromCache) => {
            const queued = queuedWriteRef.current;
            if (queued) {
              if (
                !isFromCache &&
                (remote?.updatedAt ?? null) !== queued.expectedUpdatedAt
              ) {
                setHasSyncConflict(true);
                setDataError(
                  "Cloud data changed while offline. Your queued changes are stored locally and were not uploaded."
                );
              }
              return;
            }
            if (!remote) {
              if (!isFromCache && !hasCachedData) setIsEmpty(true);
              return;
            }

            const normalizedRemote = normalizeFundState(remote);
            setMembers(normalizedRemote.members);
            setLoans(normalizedRemote.loans);
            setTransactions(normalizedRemote.transactions);
            setRemoteUpdatedAt(remote.updatedAt ?? null);
            setIsEmpty(false);
            setDataError("");
            const syncTime = isFromCache
              ? lastSyncedAtRef.current
              : Date.now();
            if (!isFromCache) {
              lastSyncedAtRef.current = syncTime;
              setLastSyncedAt(syncTime);
            }
            void cacheGroupFundData({
              state: normalizedRemote,
              updatedAt: remote.updatedAt ?? null,
              lastSyncedAt: syncTime,
            }).catch((error: unknown) => {
              setDataError(
                error instanceof Error
                  ? `Cloud data loaded, but the local cache could not be updated: ${error.message}`
                  : "Cloud data loaded, but the local cache could not be updated."
              );
            });
          },
          (error) => setDataError(error.message)
        );
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setDataError(
            error instanceof Error
              ? `Unable to read local data: ${error.message}`
              : "Unable to read local data."
          );
          unsubscribe = subscribeGroupFundState(
            (remote, isFromCache) => {
              if (!remote || isFromCache) return;
              const normalizedRemote = normalizeFundState(remote);
              setMembers(normalizedRemote.members);
              setLoans(normalizedRemote.loans);
              setTransactions(normalizedRemote.transactions);
              setRemoteUpdatedAt(remote.updatedAt ?? null);
              setIsEmpty(false);
            },
            (syncError) => setDataError(syncError.message)
          );
        }
      });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const updateOnlineStatus = () => {
      setIsOnline(navigator.onLine);
    };
    updateOnlineStatus();
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
    };
  }, []);

  useEffect(() => {
    initCttcHistory(initialView);

    const handlePopState = (event: PopStateEvent) => {
      const state =
        event.state && typeof event.state === "object"
          ? (event.state as CttcHistoryState)
          : null;

      const { nextView, sidebarOpen: nextSidebarOpen, preserveDialogs } =
        syncCttcHistoryFromPopState(state);
      if (!preserveDialogs) {
        setAddMemberModalOpen(false);
        closeAdminAuthorization();
      }
      setSidebarOpen(nextSidebarOpen);

      if (typeof state?.cttcSelectedMemberId === "number") {
        setSelectedMemberId(state.cttcSelectedMemberId);
      }
      if (state?.cttcMemberReturnView) {
        setMemberReturnView(state.cttcMemberReturnView);
      }
      setView(nextView);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [closeAdminAuthorization, initialView]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let active = true;

    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((registration) => registration.unregister()))
        )
        .then(() => {
          if (typeof caches !== "undefined") {
            return caches
              .keys()
              .then((keys) =>
                Promise.all(
                  keys
                    .filter((key) => key.startsWith("cttc-funds-shell-"))
                    .map((key) => caches.delete(key))
                )
              );
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }

    void navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((error: unknown) => {
        if (!active) return;
        setDataError(
          error instanceof Error
            ? `Offline app caching could not be enabled: ${error.message}`
            : "Offline app caching could not be enabled."
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const queueStateOffline = async (
    state: GroupFundPersistedState,
    expectedUpdatedAt: number | null,
    onAfterWrite?: () => void
  ) => {
    const pending = { state, expectedUpdatedAt };
    await queueGroupFundWrite(pending, {
      state,
      updatedAt: remoteUpdatedAt,
      lastSyncedAt: lastSyncedAtRef.current,
    });
    queuedWriteRef.current = pending;
    setQueuedWrite(pending);
    setMembers(state.members);
    setLoans(state.loans);
    setTransactions(state.transactions);
    setIsEmpty(false);
    setSaveError("");
    onAfterWrite?.();
  };

  const executeCloudSave = async (
    state: GroupFundPersistedState,
    sessionToken: string,
    expectedUpdatedAt: number | null,
    onAfterWrite?: () => void,
    feedback?: ActionFeedbackMessages
  ) => {
    if (saveInProgress.current) return;

    if (!navigator.onLine) {
      startProcessing(feedback?.processing ?? "Saving on device...");
      await new Promise((resolve) => setTimeout(resolve, 350));
      await queueStateOffline(state, expectedUpdatedAt, onAfterWrite);
      showSuccess(
        feedback?.successTitle ?? "Saved on Device",
        "Saved offline and queued to sync when online."
      );
      return;
    }

    if (hasSyncConflict) {
      const msg =
        "Cloud data changed while offline. Your queued changes remain on this device and need to be reviewed before syncing.";
      setSaveError(msg);
      showError("Sync Conflict", msg);
      return;
    }

    saveInProgress.current = true;
    setIsSaving(true);
    setSaveError("");
    startProcessing(feedback?.processing ?? "Processing...");
    const minDelay = new Promise((resolve) => setTimeout(resolve, 350));
    try {
      const hadQueuedWrite = Boolean(queuedWriteRef.current);
      const [{ newVersion, syncedAt }] = await Promise.all([
        syncStateToCloudAndCache(
          state,
          sessionToken,
          expectedUpdatedAt,
          hadQueuedWrite
        ),
        minDelay,
      ]);
      if (hadQueuedWrite) {
        queuedWriteRef.current = null;
        setQueuedWrite(null);
        setHasSyncConflict(false);
      }
      setRemoteUpdatedAt(newVersion);
      lastSyncedAtRef.current = syncedAt;
      setLastSyncedAt(syncedAt);
      setMembers(state.members);
      setLoans(state.loans);
      setTransactions(state.transactions);
      setIsEmpty(false);
      setDataError("");
      onAfterWrite?.();
      showSuccess(
        feedback?.successTitle ?? "Saved Successfully",
        feedback?.successDetail ?? "All changes have been synced."
      );
    } catch (error) {
      await minDelay;
      if (!navigator.onLine) {
        await queueStateOffline(state, expectedUpdatedAt, onAfterWrite);
        showSuccess(
          feedback?.successTitle ?? "Saved on Device",
          "Saved offline and queued to sync when online."
        );
        return;
      }
      if (isAuthError(error)) {
        clearProcessing();
        invalidateAdminSession();
        return;
      }
      const errMsg =
        error instanceof Error ? error.message : "Save failed. Please retry.";
      setSaveError(errMsg);
      showError("Action Failed", errMsg);
    } finally {
      saveInProgress.current = false;
      setIsSaving(false);
    }
  };

  const persistGroupFundState = (
    state: {
      members: Member[];
      loans: Loan[];
      transactions: Transaction[];
    },
    onAfterWrite?: () => void,
    feedback?: ActionFeedbackMessages
  ) => {
    if (saveInProgress.current) return;
    requireAdmin((token) => {
      const expectedUpdatedAt =
        queuedWriteRef.current?.expectedUpdatedAt ?? remoteUpdatedAt;
      void executeCloudSave(
        state,
        token,
        expectedUpdatedAt,
        onAfterWrite,
        feedback
      );
    });
  };

  const commitHistoryState = (
    nextView: AppView | "member-details",
    nextSelectedMemberId: number,
    nextReturnView: AppView,
    replace = false
  ) => {
    commitCttcHistoryState(
      nextView,
      nextSelectedMemberId,
      nextReturnView,
      replace
    );
  };

  const openMobileSidebar = () => {
    if (sidebarOpen) {
      if (!popCttcSidebarOverlay()) {
        setSidebarOpen(false);
      }
      return;
    }
    pushCttcSidebarOverlay(view, selectedMemberId, memberReturnView);
    setSidebarOpen(true);
  };

  const closeMobileSidebar = (preserveDialogs = false) => {
    if (!popCttcSidebarOverlay(preserveDialogs)) {
      setSidebarOpen(false);
    }
  };

  const openView = (nextView: AppView, options?: { replace?: boolean }) => {
    setAddMemberModalOpen(false);
    setSidebarOpen(false);
    if (nextView === view && !options?.replace && !hasCttcSidebarOverlay()) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    commitHistoryState(
      nextView,
      selectedMemberId,
      memberReturnView,
      options?.replace ?? false
    );
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBack = (fallbackView: AppView) => {
    setAddMemberModalOpen(false);
    setSidebarOpen(false);
    if (stepCttcBack()) {
      return;
    }
    openView(fallbackView, { replace: true });
  };

  const navigateTo = (nextView: AppView) => {
    if (nextView === "new-payment") {
      requireAdmin(() => openView("new-payment"));
      return;
    }
    if (nextView === "create-loan") {
      requireAdmin(() => openView("create-loan"));
      return;
    }
    openView(nextView);
  };

  const handleAddMember = (
    payload: {
      name: string;
      mobile?: string;
      amount: number;
      note: string;
    },
    onSaved?: () => void
  ) => {
    const nextState = addMemberMutation(
      { members, loans, transactions },
      payload
    );
    persistGroupFundState(nextState, onSaved, {
      processing: "Adding Member...",
      successTitle: "Member Added",
      successDetail: `${payload.name.trim()} has been added to the fund.`,
    });
  };

  const handleUpdateMember = (payload: {
    id: number;
    name: string;
    mobile?: string;
    amount: number;
    note: string;
    status: Member["status"];
  }) => {
    const nextState = updateMemberMutation(
      { members, loans, transactions },
      payload
    );
    persistGroupFundState(nextState, undefined, {
      processing: "Updating Member...",
      successTitle: "Member Updated",
      successDetail: `${payload.name.trim()} details updated successfully.`,
    });
  };

  const handleDeleteMember = (memberId: number) => {
    const nextState = deleteMemberMutation(
      { members, loans, transactions },
      memberId
    );
    persistGroupFundState(nextState, () => openView("members"), {
      processing: "Deleting Member...",
      successTitle: "Member Deleted",
      successDetail: "Member and associated records removed.",
    });
  };

  const openMemberDetails = (
    memberId: number,
    returnTo: AppView = "dashboard"
  ) => {
    if (view === "member-details" && selectedMemberId === memberId) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    commitHistoryState("member-details", memberId, returnTo);
    setSelectedMemberId(memberId);
    setMemberReturnView(returnTo);
    setView("member-details");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAddPayment = (
    payload: {
      memberId: number;
      monthIndex: number;
      shareAmount: number;
      interestAmount: number;
      method: PaymentMethod;
      note: string;
    },
    onSaved?: () => void
  ) => {
    const nextState = addPaymentMutation(
      { members, loans, transactions },
      payload
    );
    if (!nextState) return;
    const member = members.find((m) => m.id === payload.memberId);
    persistGroupFundState(nextState, onSaved, {
      processing: "Saving Payment...",
      successTitle: "Payment Saved",
      successDetail: `Recorded contribution for ${member?.name ?? "member"}.`,
    });
  };

  const handleUpsertMonthPayment = (payload: {
    memberId: number;
    monthIndex: number;
    shareAmount: number;
    interestAmount: number;
    method: PaymentMethod;
    note: string;
  }) => {
    const nextState = upsertMonthPaymentMutation(
      { members, loans, transactions },
      payload
    );
    if (!nextState) return;
    const member = members.find((m) => m.id === payload.memberId);
    const cm = getCycleMonth(payload.monthIndex);
    persistGroupFundState(nextState, undefined, {
      processing: "Updating Month Payment...",
      successTitle: "Payment Updated",
      successDetail: `${member?.name ?? "Member"} (${cm.short}) saved successfully.`,
    });
  };

  const handleUpdateTransaction = (payload: {
    id: string;
    shareAmount: number;
    interestAmount: number;
    principalAmount: number;
    method: PaymentMethod;
    date: string;
    status: Transaction["status"];
    note: string;
  }) => {
    const nextState = updateTransactionMutation(
      { members, loans, transactions },
      payload
    );
    persistGroupFundState(nextState, undefined, {
      processing: "Updating Transaction...",
      successTitle: "Transaction Updated",
      successDetail: `${payload.id} updated successfully.`,
    });
  };

  const handleDeleteTransaction = (txId: string) => {
    const nextState = deleteTransactionMutation(
      { members, loans, transactions },
      txId
    );
    if (!nextState) return;
    persistGroupFundState(nextState, undefined, {
      processing: "Deleting Transaction...",
      successTitle: "Transaction Deleted",
      successDetail: `${txId} removed from ledger.`,
    });
  };

  const handleCreateLoan = (
    payload: CreateLoanPayload,
    onSaved?: () => void
  ) => {
    const nextState = createLoanMutation(
      { members, loans, transactions },
      payload
    );
    if (!nextState) return;
    const createdLoan = nextState.loans[0];
    const member = members.find((m) => m.id === payload.memberId);
    persistGroupFundState(nextState, onSaved, {
      processing: "Creating Loan...",
      successTitle: "Loan Created",
      successDetail: `${createdLoan?.id ?? "Loan"} issued to ${member?.name ?? "member"}.`,
    });
  };

  const handleUpdateLoan = (payload: {
    loanId: string;
    principal: number;
    issueMonthIndex?: number;
    method: PaymentMethod;
    note: string;
  }) => {
    const nextState = updateLoanMutation(
      { members, loans, transactions },
      payload
    );
    persistGroupFundState(nextState, undefined, {
      processing: "Updating Loan...",
      successTitle: "Loan Updated",
      successDetail: `${payload.loanId} updated successfully.`,
    });
  };

  const handleDeleteLoan = (loanId: string) => {
    const nextState = deleteLoanMutation(
      { members, loans, transactions },
      loanId
    );
    persistGroupFundState(nextState, undefined, {
      processing: "Deleting Loan...",
      successTitle: "Loan Deleted",
      successDetail: `${loanId} removed from records.`,
    });
  };

  const handleRecordLoanMonthlyPayment = (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => {
    const nextState = recordLoanMonthlyPaymentMutation(
      { members, loans, transactions },
      payload
    );
    if (!nextState) return;
    const cm = getCycleMonth(payload.monthIndex);
    persistGroupFundState(nextState, undefined, {
      processing: "Recording Payment...",
      successTitle: "Monthly Payment Recorded",
      successDetail: `Recorded ${cm.short} payment for ${payload.loanId}.`,
    });
  };

  const handleSettleLoan = (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => {
    const nextState = settleLoanMutation(
      { members, loans, transactions },
      payload
    );
    if (!nextState) return;
    persistGroupFundState(nextState, undefined, {
      processing: "Settling Loan...",
      successTitle: "Loan Settled",
      successDetail: `${payload.loanId} marked as settled.`,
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
  const selectedMemberBilling = selectedMember
    ? getMemberBillingForMonth(selectedMember, activeMonthIndex, loans)
    : null;

  const subHeader = selectedMember
    ? {
        title: selectedMember.name,
        subtitle: `Member #${selectedMemberRank} • ${getCycleMonth(activeMonthIndex).short}`,
        onBack: () => goBack(memberReturnView),
      }
    : view === "members"
      ? {
          title: "Members",
          subtitle: `${members.length} Active Members • Oct 2026 – Sep 2027`,
          onBack: () => goBack("dashboard"),
        }
      : view === "loan"
        ? {
            title: "Loan Management",
            subtitle: "Member Support • Simple & Transparent",
            onBack: () => goBack("dashboard"),
          }
        : view === "create-loan"
          ? {
              title: "Create Loan Management",
              subtitle: "Issue & Manage Member Loans",
              onBack: () => goBack("loan"),
            }
          : view === "transactions"
            ? {
                title: "Transactions",
                subtitle: `${transactions.length} Entries • Shares & Loans`,
                onBack: () => goBack("dashboard"),
              }
            : view === "new-payment"
              ? {
                  title: "Fund Collection",
                  subtitle: "Monthly Share & Collection Records",
                  onBack: () => goBack("dashboard"),
                }
              : view === "reports"
                ? {
                    title: "Reports",
                    subtitle: "12-Month Summary & Interest Pool",
                    onBack: () => goBack("dashboard"),
                  }
                : view === "interest"
                  ? {
                      title: "Interest Management",
                      subtitle: "1% Monthly Loan Interest",
                      onBack: () => goBack("dashboard"),
                    }
                  : view === "why-join"
                    ? {
                        title: "Why Join CTTC FUNDS?",
                        subtitle: "Together We Grow, Together We Prosper.",
                        onBack: () => goBack("dashboard"),
                      }
                    : view === "settings"
                    ? {
                        title: "Settings",
                        subtitle: "Group Configuration & Alerts",
                        onBack: () => goBack("dashboard"),
                      }
                    : null;

  const desktopHeaderMeta: {
    title: string;
    breadcrumbs: Array<{ label: string; onClick?: () => void }>;
  } = selectedMember
    ? {
        title: selectedMember.name,
        breadcrumbs: [
          { label: "CTTC FUNDS", onClick: () => openView("dashboard") },
          { label: "Members", onClick: () => openView("members") },
          { label: selectedMember.name },
        ],
      }
    : view === "members"
      ? {
          title: "Members",
          breadcrumbs: [
            { label: "CTTC FUNDS", onClick: () => openView("dashboard") },
            { label: "Members" },
          ],
        }
      : view === "new-payment"
        ? {
            title: "Fund Collection",
            breadcrumbs: [
              { label: "CTTC FUNDS", onClick: () => openView("dashboard") },
              { label: "Fund Collection" },
            ],
          }
        : view === "transactions"
          ? {
              title: "Transactions",
              breadcrumbs: [
                { label: "CTTC FUNDS", onClick: () => openView("dashboard") },
                { label: "Transactions" },
              ],
            }
          : view === "loan"
            ? {
                title: "Loans",
                breadcrumbs: [
                  { label: "CTTC FUNDS", onClick: () => openView("dashboard") },
                  { label: "Loans" },
                ],
              }
            : view === "create-loan"
              ? {
                  title: "Create Loan Management",
                  breadcrumbs: [
                    {
                      label: "CTTC FUNDS",
                      onClick: () => openView("dashboard"),
                    },
                    { label: "Loans", onClick: () => openView("loan") },
                    { label: "Create Loan" },
                  ],
                }
              : view === "interest"
                ? {
                    title: "Interest Management",
                    breadcrumbs: [
                      {
                        label: "CTTC FUNDS",
                        onClick: () => openView("dashboard"),
                      },
                      { label: "Interest Management" },
                    ],
                  }
                : view === "reports"
                  ? {
                      title: "Reports & Analytics",
                      breadcrumbs: [
                        {
                          label: "CTTC FUNDS",
                          onClick: () => openView("dashboard"),
                        },
                        { label: "Reports" },
                      ],
                    }
                  : view === "why-join"
                    ? {
                        title: "Why Join CTTC FUNDS?",
                        breadcrumbs: [
                          {
                            label: "CTTC FUNDS",
                            onClick: () => openView("dashboard"),
                          },
                          { label: "Why Join?" },
                        ],
                      }
                    : view === "settings"
                    ? {
                        title: "Settings",
                        breadcrumbs: [
                          {
                            label: "CTTC FUNDS",
                            onClick: () => openView("dashboard"),
                          },
                          { label: "Settings" },
                        ],
                      }
                    : {
                        title: "Dashboard",
                        breadcrumbs: [
                          { label: "CTTC FUNDS" },
                          { label: "Dashboard" },
                        ],
                      };

  const statusBanners = (
    <>
      {isEmpty && (
        <div className="mx-3 mt-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-900 sm:mx-5">
          No group fund records found yet. Add a member to begin; subsequent
          data will be saved securely.
        </div>
      )}
      {!isOnline && (
        <div className="mx-3 mt-3 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 sm:mx-5">
          You are offline. Showing data saved on this device.
        </div>
      )}
      {queuedWrite && (
        <div className="mx-3 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-900 sm:mx-5">
          <span>
            {hasSyncConflict
              ? "Cloud data changed; offline changes are preserved on this device and need review."
              : "Changes are saved on this device and waiting to sync."}
          </span>
          {!hasSyncConflict && isOnline && (
            <button
              type="button"
              onClick={() =>
                requireAdmin((token) => {
                  void executeCloudSave(
                    queuedWrite.state,
                    token,
                    queuedWrite.expectedUpdatedAt
                  );
                })
              }
              className="rounded-lg border border-blue-300 bg-white px-3 py-1 font-bold hover:bg-blue-100 cursor-pointer"
            >
              Sync queued changes
            </button>
          )}
        </div>
      )}
      {dataError && (
        <div
          role="alert"
          className="mx-3 mt-3 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 sm:mx-5"
        >
          {dataError}
        </div>
      )}
      {saveError && (
        <div
          role="alert"
          className="mx-3 mt-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 sm:mx-5"
        >
          {saveError}
        </div>
      )}
      {isSaving && (
        <div className="mx-3 mt-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 sm:mx-5">
          Saving changes…
        </div>
      )}
    </>
  );

  return (
    <>
      {/* ==================== DESKTOP & TABLET SHELL (>= 768px) ==================== */}
      <div className="hidden md:flex min-h-screen w-full bg-slate-50 text-slate-900">
        <DesktopSidebar
          activeView={view}
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={() =>
            setSidebarCollapsedOverride((prev) => !(prev ?? isTablet))
          }
          onNavigate={openView}
          activeLoansCount={activeLoansCount}
          memberCount={members.length}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <DesktopTopBar
            title={desktopHeaderMeta.title}
            breadcrumbs={desktopHeaderMeta.breadcrumbs}
            members={sortedMembers}
            loans={loans}
            transactions={transactions}
            activeMonthIndex={activeMonthIndex}
            isOnline={isOnline}
            isSaving={isSaving}
            hasQueuedWrite={Boolean(queuedWrite)}
            lastSyncedAt={lastSyncedAt}
            onNavigate={openView}
            onOpenMemberDetails={(id) =>
              openMemberDetails(
                id,
                view === "member-details" ? memberReturnView : view
              )
            }
          />

          {statusBanners}

          <main className="flex-1 min-w-0">
            {view === "dashboard" && (
              <DesktopDashboardView
                members={sortedMembers}
                loans={loans}
                transactions={transactions}
                onNavigate={openView}
                onOpenMemberDetails={(id) => openMemberDetails(id, "dashboard")}
              />
            )}

            {view === "members" && (
              <DesktopMembersView
                members={sortedMembers}
                activeMonthIndex={activeMonthIndex}
                transactions={transactions}
                loans={loans}
                showAddModal={addMemberModalOpen && isDesktop}
                onOpenAddModal={() => setAddMemberModalOpen(true)}
                onCloseAddModal={() => setAddMemberModalOpen(false)}
                onAddMember={handleAddMember}
                onUpdateMember={handleUpdateMember}
                onDeleteMember={handleDeleteMember}
                onSelectMember={(id) => openMemberDetails(id, "members")}
              />
            )}

            {view === "member-details" && selectedMember && (
              <DesktopMemberDetailsView
                member={selectedMember}
                activeMonthIndex={activeMonthIndex}
                transactions={transactions}
                loans={loans}
                onBack={() => goBack(memberReturnView)}
                onUpdateMember={handleUpdateMember}
                onDeleteMember={handleDeleteMember}
                onUpsertMonthPayment={handleUpsertMonthPayment}
              />
            )}

            {view === "new-payment" &&
              (isAdmin ? (
                <DesktopFundCollectionView
                  key={activeMonthIndex}
                  members={sortedMembers}
                  activeMonthIndex={activeMonthIndex}
                  loans={loans}
                  transactions={transactions}
                  onAddPayment={handleAddPayment}
                  onDeleteTransaction={handleDeleteTransaction}
                />
              ) : (
                <PublicFundCollectionView
                  members={sortedMembers}
                  loans={loans}
                  transactions={transactions}
                  onSelectMember={(id) => openMemberDetails(id, "new-payment")}
                />
              ))}

            {view === "transactions" && (
              <DesktopTransactionsView
                transactions={transactions}
                loans={loans}
                onNewPayment={() => openView("new-payment")}
                onUpdateTransaction={handleUpdateTransaction}
                onDeleteTransaction={handleDeleteTransaction}
              />
            )}

            {view === "loan" && (
              <DesktopLoansView
                members={sortedMembers}
                activeMonthIndex={activeMonthIndex}
                loans={loans}
                transactions={transactions}
                onRequestCreateLoan={() =>
                  requireAdmin(() => openView("create-loan"))
                }
                onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
                onSettleLoan={handleSettleLoan}
                onUpdateLoan={handleUpdateLoan}
                onDeleteLoan={handleDeleteLoan}
              />
            )}

            {view === "create-loan" && (
              <CreateLoanView
                key={activeMonthIndex}
                members={sortedMembers}
                activeMonthIndex={activeMonthIndex}
                loans={loans}
                transactions={transactions}
                onBack={() => goBack("loan")}
                onViewLoans={() => openView("loan")}
                onCreateLoan={handleCreateLoan}
                onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
                onSettleLoan={handleSettleLoan}
                onUpdateLoan={handleUpdateLoan}
                onDeleteLoan={handleDeleteLoan}
              />
            )}

            {view === "interest" && (
              <DesktopInterestView
                members={sortedMembers}
                activeMonthIndex={activeMonthIndex}
                loans={loans}
                transactions={transactions}
                onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
                onOpenMemberDetails={(id) => openMemberDetails(id, "interest")}
              />
            )}

            {view === "reports" && (
              <DesktopReportsView
                members={sortedMembers}
                activeMonthIndex={activeMonthIndex}
                transactions={transactions}
                loans={loans}
                onOpenMemberDetails={(id) => openMemberDetails(id, "reports")}
              />
            )}

            {view === "why-join" && (
              <WhyJoinView onViewDashboard={() => openView("dashboard")} />
            )}

            {view === "settings" && <DesktopSettingsView />}
          </main>

          {view !== "why-join" && (
            <footer className="border-t border-slate-200 bg-white px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                <strong className="text-slate-700">CTTC FUNDS</strong> &bull;
                Together We Grow, Together We Prosper.
              </span>
            </footer>
          )}
        </div>
      </div>

      {/* ==================== EXISTING MOBILE SHELL (< 768px, PRESERVED) ==================== */}
      <div className="md:hidden min-h-screen w-full flex flex-col bg-[#eef5ff]">
      {/* Unified Sticky Top Header Bar */}
      <header className="sticky top-0 z-30 h-16 bg-gradient-to-r from-[#1e73f0] via-[#1258cf] to-[#0846b8] text-white px-3 sm:px-5 shadow-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {!subHeader && (
            <>
              {/* Mobile Drawer Toggle */}
              <button
                type="button"
                onClick={openMobileSidebar}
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
                onClick={() =>
                  setSidebarCollapsedOverride((prev) => !(prev ?? isTablet))
                }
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
              onClick={() => openView("dashboard")}
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full bg-white p-0.5 shadow-sm ring-2 ring-amber-300/70 shrink-0 flex items-center justify-center overflow-hidden">
                <CommunityEmblem />
              </div>
              <div className="leading-tight truncate">
                <h1 className="text-[15px] sm:text-[19px] font-black italic tracking-tight drop-shadow-sm truncate">
                  CTTC FUNDS
                </h1>
                <div className="text-[9px] sm:text-[10px] font-medium italic text-amber-300 tracking-wide truncate">
                  Savings &bull; Support &bull; Prosperity
                </div>
              </div>
            </button>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isAdmin && (
            <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-300/60 pl-2 pr-1 py-0.5 text-[10px] font-bold text-white">
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-300 shrink-0"
                aria-hidden="true"
              />
              <span className="hidden sm:inline whitespace-nowrap">
                Admin Mode
              </span>
              <span className="sm:hidden whitespace-nowrap">Admin</span>
              <button
                type="button"
                onClick={lockAdminMode}
                className="ml-0.5 rounded-full bg-white text-[#0a2c7a] hover:bg-blue-50 px-2 py-0.5 text-[10px] font-extrabold shadow-2xs transition cursor-pointer whitespace-nowrap"
              >
                Lock Admin Mode
              </button>
            </div>
          )}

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

          {isAdmin && view === "members" && (
            <button
              type="button"
              onClick={() => requireAdmin(() => setAddMemberModalOpen(true))}
              className="bg-white hover:bg-blue-50 text-[#0a2c7a] text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-sm inline-flex items-center gap-1 transition cursor-pointer"
            >
              <span>+Add Member</span>
            </button>
          )}

          {isAdmin && view === "loan" && (
            <button
              type="button"
              onClick={() => requireAdmin(() => openView("create-loan"))}
              className="bg-white hover:bg-blue-50 text-[#0a2c7a] text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-sm inline-flex items-center gap-1 transition cursor-pointer"
            >
              <span>+ Create Loan</span>
            </button>
          )}

          {view === "member-details" &&
            selectedMemberBilling &&
            (selectedMemberBilling.activeLoans.length > 0 ? (
              <span className="shrink-0 bg-amber-100 text-amber-900 border border-amber-300 text-[10.5px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full shadow-sm whitespace-nowrap">
                {`${selectedMemberBilling.activeLoans.length}Loans`}
              </span>
            ) : (
              <span className="shrink-0 bg-white/15 text-white border border-white/25 text-[10.5px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full shadow-sm whitespace-nowrap">
                No any Loans
              </span>
            ))}
        </div>
      </header>

      {statusBanners}

      {/* Body: Mobile Drawer + Active Content */}
      <div className="flex flex-1 min-w-0">
        <Sidebar
          activeView={view === "member-details" ? "members" : view}
          isOpen={sidebarOpen}
          isCollapsed={sidebarCollapsed}
          activeLoansCount={activeLoansCount}
          memberCount={members.length}
          onNavigate={navigateTo}
          onClose={() => closeMobileSidebar(false)}
          onCloseForModal={() => closeMobileSidebar(true)}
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
              showAddModal={addMemberModalOpen && !isDesktop}
              onOpenAddModal={() => setAddMemberModalOpen(true)}
              onCloseAddModal={() => setAddMemberModalOpen(false)}
              onAddMember={handleAddMember}
              onUpdateMember={handleUpdateMember}
              onDeleteMember={handleDeleteMember}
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
              onUpsertMonthPayment={handleUpsertMonthPayment}
            />
          )}

          {view === "loan" && (
            <LoanView
              members={sortedMembers}
              activeMonthIndex={activeMonthIndex}
              loans={loans}
              transactions={transactions}
              onRequestCreateLoan={() =>
                requireAdmin(() => openView("create-loan"))
              }
              onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
              onSettleLoan={handleSettleLoan}
              onUpdateLoan={handleUpdateLoan}
              onDeleteLoan={handleDeleteLoan}
            />
          )}

          {view === "create-loan" && (
            <CreateLoanView
              key={activeMonthIndex}
              members={sortedMembers}
              activeMonthIndex={activeMonthIndex}
              loans={loans}
              transactions={transactions}
              onBack={() => goBack("loan")}
              onViewLoans={() => openView("loan")}
              onCreateLoan={handleCreateLoan}
              onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
              onSettleLoan={handleSettleLoan}
              onUpdateLoan={handleUpdateLoan}
              onDeleteLoan={handleDeleteLoan}
            />
          )}

          {view === "interest" && (
            <DesktopInterestView
              members={sortedMembers}
              activeMonthIndex={activeMonthIndex}
              loans={loans}
              transactions={transactions}
              onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
              onOpenMemberDetails={(id) => openMemberDetails(id, "interest")}
            />
          )}

          {view === "new-payment" &&
            (isAdmin ? (
              <NewPaymentView
                key={activeMonthIndex}
                members={sortedMembers}
                activeMonthIndex={activeMonthIndex}
                loans={loans}
                transactions={transactions}
                onBack={() => goBack("dashboard")}
                onAddPayment={handleAddPayment}
                onViewTransactions={() => openView("transactions")}
              />
            ) : (
              <PublicFundCollectionView
                members={sortedMembers}
                loans={loans}
                transactions={transactions}
                onSelectMember={(id) => openMemberDetails(id, "new-payment")}
              />
            ))}

          {view === "transactions" && (
            <TransactionsView
              transactions={transactions}
              loans={loans}
              onNewPayment={() => navigateTo("new-payment")}
              onUpdateTransaction={handleUpdateTransaction}
              onDeleteTransaction={handleDeleteTransaction}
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

          {view === "why-join" && (
            <WhyJoinView onViewDashboard={() => openView("dashboard")} />
          )}

          {view === "settings" && <SettingsView />}
        </div>
      </div>
    </div>
    </>
  );
}
