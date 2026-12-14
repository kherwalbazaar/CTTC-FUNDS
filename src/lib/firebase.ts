import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import { getFunctions, httpsCallable } from "firebase/functions";
import {
  doc,
  getFirestore,
  onSnapshot,
  type Firestore,
} from "firebase/firestore";
import type { Loan, Member, Transaction } from "@/data/members";

export const firebaseConfig = {
  apiKey: "AIzaSyD8EhauMwCHhytdjrHq9WqotzcF46IE-2Y",
  authDomain: "cttc-funds.firebaseapp.com",
  projectId: "cttc-funds",
  storageBucket: "cttc-funds.firebasestorage.app",
  messagingSenderId: "318237008912",
  appId: "1:318237008912:web:c1abf68b39ad9b2d915695",
  measurementId: "G-TBRCW8TQG4",
};

export const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db: Firestore = getFirestore(app);
export const functions = getFunctions(app);

let analyticsInstance: Analytics | null = null;

export async function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined") return null;
  if (analyticsInstance) return analyticsInstance;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    analyticsInstance = getAnalytics(app);
    return analyticsInstance;
  } catch {
    return null;
  }
}

export interface GroupFundPersistedState {
  members: Member[];
  loans: Loan[];
  transactions: Transaction[];
  updatedAt?: number;
}

const GROUP_FUND_DOC = doc(db, "cttc_funds", "state");

function normalizeCallableError(error: unknown, fallback: string): Error {
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    const code = (error as { code: string }).code;
    if (code === "functions/internal" || code === "functions/not-found") {
      return new Error(
        "PIN service is not deployed or unreachable. Deploy Cloud Functions and configure FUND_ADMIN_PIN."
      );
    }
  }
  return error instanceof Error ? error : new Error(fallback);
}

export interface AdminSessionGrant {
  token: string;
  expiresAt: number;
}

export async function authorizeAdminSession(
  pin: string
): Promise<AdminSessionGrant> {
  const authorize = httpsCallable<{ pin: string }, AdminSessionGrant>(
    functions,
    "authorizeAdminSession"
  );
  try {
    const result = await authorize({ pin });
    return result.data;
  } catch (error) {
    throw normalizeCallableError(
      error,
      "Incorrect security PIN. Please try again."
    );
  }
}

export async function revokeAdminSession(sessionToken: string): Promise<void> {
  const revoke = httpsCallable<{ sessionToken: string }, { locked: boolean }>(
    functions,
    "revokeAdminSession"
  );
  try {
    await revoke({ sessionToken });
  } catch {
    // Best-effort server revocation when locking Admin Mode
  }
}

export async function saveGroupFundState(
  state: GroupFundPersistedState,
  auth: { sessionToken?: string; pin?: string },
  expectedUpdatedAt: number | null
): Promise<number> {
  const save = httpsCallable<
    {
      state: GroupFundPersistedState;
      sessionToken?: string;
      pin?: string;
      expectedUpdatedAt: number | null;
    },
    { updatedAt: number }
  >(functions, "saveGroupFundState");
  try {
    const result = await save({
      state,
      sessionToken: auth.sessionToken,
      pin: auth.pin,
      expectedUpdatedAt,
    });
    return result.data.updatedAt;
  } catch (error) {
    throw normalizeCallableError(error, "Save failed. Please retry.");
  }
}

export function subscribeGroupFundState(
  onRemoteState: (
    state: GroupFundPersistedState | null,
    isFromCache: boolean
  ) => void,
  onError: (error: Error) => void
): () => void {
  try {
    return onSnapshot(
      GROUP_FUND_DOC,
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.exists()) {
          onRemoteState(null, snap.metadata.fromCache);
          return;
        }
        const data = snap.data() as Partial<GroupFundPersistedState>;
        if (
          Array.isArray(data.members) &&
          Array.isArray(data.loans) &&
          Array.isArray(data.transactions)
        ) {
          onRemoteState(
            {
              members: data.members,
              loans: data.loans,
              transactions: data.transactions,
              updatedAt: data.updatedAt,
            },
            snap.metadata.fromCache
          );
          return;
        }
        onError(new Error("Group fund state has an invalid shape."));
      },
      onError
    );
  } catch (error) {
    onError(
      error instanceof Error
        ? error
        : new Error("Unable to subscribe to group fund state.")
    );
    return () => {};
  }
}
