"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_ACTIVE_MONTH_INDEX,
  type Loan,
  type Member,
  type PaymentMethod,
  type Transaction,
} from "@/data/members";
import {
  ApiRequestError,
  saveGroupFundState,
  subscribeGroupFundState,
  type GroupFundPersistedState,
} from "@/lib/firebase";
import {
  addMemberMutation,
  addPaymentMutation,
  approveLoanMutation,
  createLoanMutation,
  deleteLoanMutation,
  deleteMemberMutation,
  deleteTransactionMutation,
  normalizeFundState,
  recordLoanMonthlyPaymentMutation,
  rejectLoanMutation,
  settleLoanMutation,
  updateLoanMutation,
  updateMemberMutation,
  updateTransactionMutation,
  upsertMonthPaymentMutation,
  type FundStateSnapshot,
} from "@/lib/fund-mutations";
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
} from "@/components/ActionFeedbackProvider";
import type { CreateLoanPayload } from "@/components/CreateLoanView";

interface AdminWorkspaceContextValue {
  adminLoginId: string;
  adminRole: "Super Admin" | "Admin";
  members: Member[];
  sortedMembers: Member[];
  loans: Loan[];
  transactions: Transaction[];
  activeMonthIndex: number;
  isOnline: boolean;
  isSaving: boolean;
  lastSyncedAt: number | null;
  queuedWrite: PendingGroupFundWrite | null;
  hasSyncConflict: boolean;
  dataError: string;
  saveError: string;
  handleAddMember: (
    payload: { name: string; mobile?: string; amount: number; note: string },
    onSaved?: () => void
  ) => void;
  handleUpdateMember: (payload: {
    id: number;
    name: string;
    mobile?: string;
    amount: number;
    note: string;
    status: Member["status"];
  }) => void;
  handleDeleteMember: (memberId: number) => void;
  handleAddPayment: (
    payload: {
      memberId: number;
      monthIndex: number;
      shareAmount: number;
      interestAmount: number;
      method: PaymentMethod;
      note: string;
    },
    onSaved?: () => void
  ) => void;
  handleUpsertMonthPayment: (payload: {
    memberId: number;
    monthIndex: number;
    shareAmount: number;
    interestAmount: number;
    method: PaymentMethod;
    note: string;
  }) => void;
  handleUpdateTransaction: (payload: {
    id: string;
    shareAmount: number;
    interestAmount: number;
    principalAmount: number;
    method: PaymentMethod;
    date: string;
    status: Transaction["status"];
    note: string;
  }) => void;
  handleDeleteTransaction: (txId: string) => void;
  handleCreateLoan: (
    payload: CreateLoanPayload,
    onSaved?: () => void,
    options?: { initialStatus?: "Active" | "Pending Approval" }
  ) => void;
  handleApproveLoan: (loanId: string) => void;
  handleRejectLoan: (loanId: string) => void;
  handleUpdateLoan: (payload: {
    loanId: string;
    principal: number;
    issueMonthIndex?: number;
    method: PaymentMethod;
    note: string;
  }) => void;
  handleDeleteLoan: (loanId: string) => void;
  handleRecordLoanMonthlyPayment: (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => void;
  handleSettleLoan: (payload: {
    loanId: string;
    monthIndex: number;
    method: PaymentMethod;
  }) => void;
  syncQueuedChanges: () => void;
}

const AdminWorkspaceContext = createContext<AdminWorkspaceContextValue | null>(
  null
);

export function AdminWorkspaceProvider({
  children,
  adminLoginId,
  adminRole,
}: {
  children: ReactNode;
  adminLoginId: string;
  adminRole: "Super Admin" | "Admin";
}) {
  return (
    <PermissionProvider mode="admin" adminLoginId={adminLoginId}>
      <AdminWorkspaceInner adminLoginId={adminLoginId} adminRole={adminRole}>
        {children}
      </AdminWorkspaceInner>
    </PermissionProvider>
  );
}

function AdminWorkspaceInner({
  children,
  adminLoginId,
  adminRole,
}: {
  children: ReactNode;
  adminLoginId: string;
  adminRole: "Super Admin" | "Admin";
}) {
  const { invalidateAdminSession } = usePermissions();
  const { startProcessing, clearProcessing, showSuccess, showError } =
    useActionFeedback();
  const [members, setMembers] = useState<Member[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [remoteUpdatedAt, setRemoteUpdatedAt] = useState<number | null>(null);
  const [queuedWrite, setQueuedWrite] = useState<PendingGroupFundWrite | null>(
    null
  );
  const [hasSyncConflict, setHasSyncConflict] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [dataError, setDataError] = useState("");
  const [saveError, setSaveError] = useState("");

  const saveInProgress = useRef(false);
  const queuedWriteRef = useRef<PendingGroupFundWrite | null>(null);
  const lastSyncedAtRef = useRef<number | null>(null);
  const activeMonthIndex = DEFAULT_ACTIVE_MONTH_INDEX;
  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);

  useEffect(() => {
    const updateOnline = () => setIsOnline(navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};

    void loadLocalGroupFundData().then(({ cached, pending }) => {
      if (cancelled) return;
      if (cached) {
        const normalizedCached = normalizeFundState(cached.state);
        setMembers(normalizedCached.members);
        setLoans(normalizedCached.loans);
        setTransactions(normalizedCached.transactions);
        setRemoteUpdatedAt(cached.updatedAt);
        if (cached.lastSyncedAt) {
          lastSyncedAtRef.current = cached.lastSyncedAt;
          setLastSyncedAt(cached.lastSyncedAt);
        }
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
      }

      unsubscribe = subscribeGroupFundState(
        (remote, isFromCache) => {
          if (cancelled || !remote) return;
          const nextRemoteVersion =
            typeof remote.updatedAt === "number" ? remote.updatedAt : null;
          setRemoteUpdatedAt(nextRemoteVersion);

          const pendingNow = queuedWriteRef.current;
          if (pendingNow) {
            if (
              !isFromCache &&
              nextRemoteVersion !== null &&
              pendingNow.expectedUpdatedAt !== null &&
              nextRemoteVersion !== pendingNow.expectedUpdatedAt
            ) {
              setHasSyncConflict(true);
            }
            return;
          }

          const normalizedRemote = normalizeFundState(remote);
          setMembers(normalizedRemote.members);
          setLoans(normalizedRemote.loans);
          setTransactions(normalizedRemote.transactions);
          setDataError("");

          const syncedAt = isFromCache ? lastSyncedAtRef.current : Date.now();
          if (!isFromCache && syncedAt) {
            lastSyncedAtRef.current = syncedAt;
            setLastSyncedAt(syncedAt);
          }
          void cacheGroupFundData({
            state: normalizedRemote,
            updatedAt: nextRemoteVersion,
            lastSyncedAt: syncedAt,
          });
        },
        (err) => setDataError(err.message)
      );
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const executeCloudSave = useCallback(
    async (
      state: GroupFundPersistedState,
      expectedUpdatedAt: number | null,
      onAfterWrite?: () => void,
      feedback?: ActionFeedbackMessages
    ) => {
      if (hasSyncConflict) {
        const msg =
          "Cloud data changed while offline. Review queued changes before syncing.";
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
        const hadQueued = Boolean(queuedWriteRef.current);
        const [newVersion] = await Promise.all([
          saveGroupFundState(state, {}, expectedUpdatedAt),
          minDelay,
        ]);
        const syncedAt = Date.now();
        const versioned: GroupFundPersistedState = {
          ...state,
          updatedAt: newVersion,
        };
        if (hadQueued) {
          await completeQueuedGroupFundWrite({
            state: versioned,
            updatedAt: newVersion,
            lastSyncedAt: syncedAt,
          });
          queuedWriteRef.current = null;
          setQueuedWrite(null);
          setHasSyncConflict(false);
        } else {
          await cacheGroupFundData({
            state: versioned,
            updatedAt: newVersion,
            lastSyncedAt: syncedAt,
          });
        }
        setRemoteUpdatedAt(newVersion);
        lastSyncedAtRef.current = syncedAt;
        setLastSyncedAt(syncedAt);
        setMembers(state.members);
        setLoans(state.loans);
        setTransactions(state.transactions);
        setDataError("");
        onAfterWrite?.();
        showSuccess(
          feedback?.successTitle ?? "Saved Successfully",
          feedback?.successDetail ?? "All changes have been synced."
        );
      } catch (error) {
        await minDelay;
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const pending: PendingGroupFundWrite = {
            state,
            expectedUpdatedAt,
          };
          await queueGroupFundWrite(pending, {
            state,
            updatedAt: expectedUpdatedAt,
            lastSyncedAt: lastSyncedAtRef.current,
          });
          queuedWriteRef.current = pending;
          setQueuedWrite(pending);
          setMembers(state.members);
          setLoans(state.loans);
          setTransactions(state.transactions);
          onAfterWrite?.();
          showSuccess(
            feedback?.successTitle ?? "Saved on Device",
            "Saved offline and queued to sync when online."
          );
          return;
        }
        if (
          error instanceof ApiRequestError &&
          (error.status === 401 || error.status === 403)
        ) {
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
    },
    [
      clearProcessing,
      hasSyncConflict,
      invalidateAdminSession,
      showError,
      showSuccess,
      startProcessing,
    ]
  );

  const persistState = useCallback(
    (
      next: FundStateSnapshot | null,
      onSaved?: () => void,
      feedback?: ActionFeedbackMessages
    ) => {
      if (!next || saveInProgress.current) return;
      const expectedUpdatedAt =
        queuedWriteRef.current?.expectedUpdatedAt ?? remoteUpdatedAt;
      void executeCloudSave(next, expectedUpdatedAt, onSaved, feedback);
    },
    [executeCloudSave, remoteUpdatedAt]
  );

  const currentSnapshot = (): FundStateSnapshot => ({
    members,
    loans,
    transactions,
  });

  const value: AdminWorkspaceContextValue = {
    adminLoginId,
    adminRole,
    members,
    sortedMembers,
    loans,
    transactions,
    activeMonthIndex,
    isOnline,
    isSaving,
    lastSyncedAt,
    queuedWrite,
    hasSyncConflict,
    dataError,
    saveError,
    handleAddMember: (payload, onSaved) =>
      persistState(addMemberMutation(currentSnapshot(), payload), onSaved, {
        processing: "Adding Member...",
        successTitle: "Member Added",
        successDetail: `${payload.name.trim()} has been added to the fund.`,
      }),
    handleUpdateMember: (payload) =>
      persistState(updateMemberMutation(currentSnapshot(), payload), undefined, {
        processing: "Updating Member...",
        successTitle: "Member Updated",
        successDetail: `${payload.name.trim()} details updated successfully.`,
      }),
    handleDeleteMember: (memberId) =>
      persistState(deleteMemberMutation(currentSnapshot(), memberId), undefined, {
        processing: "Deleting Member...",
        successTitle: "Member Deleted",
        successDetail: "Member and associated records removed.",
      }),
    handleAddPayment: (payload, onSaved) =>
      persistState(addPaymentMutation(currentSnapshot(), payload), onSaved, {
        processing: "Saving Payment...",
        successTitle: "Payment Saved",
        successDetail: "Contribution recorded and synced successfully.",
      }),
    handleUpsertMonthPayment: (payload) =>
      persistState(
        upsertMonthPaymentMutation(currentSnapshot(), payload),
        undefined,
        {
          processing: "Updating Month Payment...",
          successTitle: "Payment Updated",
          successDetail: "Monthly share & interest record saved.",
        }
      ),
    handleUpdateTransaction: (payload) =>
      persistState(
        updateTransactionMutation(currentSnapshot(), payload),
        undefined,
        {
          processing: "Updating Transaction...",
          successTitle: "Transaction Updated",
          successDetail: `${payload.id} updated successfully.`,
        }
      ),
    handleDeleteTransaction: (txId) =>
      persistState(
        deleteTransactionMutation(currentSnapshot(), txId),
        undefined,
        {
          processing: "Deleting Transaction...",
          successTitle: "Transaction Deleted",
          successDetail: `${txId} removed from ledger.`,
        }
      ),
    handleCreateLoan: (payload, onSaved, options) =>
      persistState(
        createLoanMutation(currentSnapshot(), payload, options),
        onSaved,
        {
          processing: "Creating Loan...",
          successTitle: "Loan Created",
          successDetail: "Loan disbursement saved and synced.",
        }
      ),
    handleApproveLoan: (loanId) =>
      persistState(approveLoanMutation(currentSnapshot(), loanId), undefined, {
        processing: "Approving Loan...",
        successTitle: "Loan Approved",
        successDetail: `${loanId} is now active.`,
      }),
    handleRejectLoan: (loanId) =>
      persistState(rejectLoanMutation(currentSnapshot(), loanId), undefined, {
        processing: "Updating Loan...",
        successTitle: "Loan Rejected",
        successDetail: `${loanId} marked as rejected.`,
      }),
    handleUpdateLoan: (payload) =>
      persistState(updateLoanMutation(currentSnapshot(), payload), undefined, {
        processing: "Updating Loan...",
        successTitle: "Loan Updated",
        successDetail: `${payload.loanId} updated successfully.`,
      }),
    handleDeleteLoan: (loanId) =>
      persistState(deleteLoanMutation(currentSnapshot(), loanId), undefined, {
        processing: "Deleting Loan...",
        successTitle: "Loan Deleted",
        successDetail: `${loanId} removed from records.`,
      }),
    handleRecordLoanMonthlyPayment: (payload) =>
      persistState(
        recordLoanMonthlyPaymentMutation(currentSnapshot(), payload),
        undefined,
        {
          processing: "Recording Payment...",
          successTitle: "Monthly Payment Recorded",
          successDetail: `Interest & share recorded for ${payload.loanId}.`,
        }
      ),
    handleSettleLoan: (payload) =>
      persistState(settleLoanMutation(currentSnapshot(), payload), undefined, {
        processing: "Settling Loan...",
        successTitle: "Loan Settled",
        successDetail: `${payload.loanId} marked as settled.`,
      }),
    syncQueuedChanges: () => {
      if (!queuedWriteRef.current) return;
      void executeCloudSave(
        queuedWriteRef.current.state,
        queuedWriteRef.current.expectedUpdatedAt,
        undefined,
        {
          processing: "Syncing Queued Changes...",
          successTitle: "Sync Complete",
          successDetail: "All offline changes synced to cloud.",
        }
      );
    },
  };

  return (
    <AdminWorkspaceContext.Provider value={value}>
      {children}
    </AdminWorkspaceContext.Provider>
  );
}

export function useAdminWorkspace(): AdminWorkspaceContextValue {
  const ctx = useContext(AdminWorkspaceContext);
  if (!ctx) {
    throw new Error("useAdminWorkspace must be used inside AdminWorkspaceProvider");
  }
  return ctx;
}
