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

export async function saveGroupFundState(
  state: GroupFundPersistedState,
  pin: string,
  expectedUpdatedAt: number | null
): Promise<number> {
  const save = httpsCallable<
    {
      state: GroupFundPersistedState;
      pin: string;
      expectedUpdatedAt: number | null;
    },
    { updatedAt: number }
  >(functions, "saveGroupFundState");
  const result = await save({ state, pin, expectedUpdatedAt });
  return result.data.updatedAt;
}

export function subscribeGroupFundState(
  onRemoteState: (state: GroupFundPersistedState | null) => void,
  onError: (error: Error) => void
): () => void {
  try {
    return onSnapshot(
      GROUP_FUND_DOC,
      (snap) => {
        if (!snap.exists()) {
          onRemoteState(null);
          return;
        }
        const data = snap.data() as Partial<GroupFundPersistedState>;
        if (
          Array.isArray(data.members) &&
          Array.isArray(data.loans) &&
          Array.isArray(data.transactions)
        ) {
          onRemoteState({
            members: data.members,
            loans: data.loans,
            transactions: data.transactions,
            updatedAt: data.updatedAt,
          });
          return;
        }
        onError(new Error("Firestore group fund state has an invalid shape."));
      },
      onError
    );
  } catch (error) {
    onError(
      error instanceof Error
        ? error
        : new Error("Unable to subscribe to Firestore group fund state.")
    );
    return () => {};
  }
}
