import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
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

export class ApiRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface AdminSessionGrant {
  token: string;
  expiresAt: number;
}

async function postJson<T>(
  url: string,
  payload: unknown,
  unavailableMessage: string
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(unavailableMessage);
  }

  let body: { error?: unknown } & Record<string, unknown> = {};
  try {
    body = (await response.json()) as { error?: unknown } & Record<
      string,
      unknown
    >;
  } catch {
    body = {};
  }

  if (!response.ok) {
    const serverMessage =
      typeof body.error === "string" && body.error.trim()
        ? body.error
        : unavailableMessage;
    if (response.status >= 500) {
      throw new ApiRequestError(response.status, unavailableMessage);
    }
    throw new ApiRequestError(response.status, serverMessage);
  }

  return body as T;
}

export async function authorizeAdminSession(
  pin: string
): Promise<AdminSessionGrant> {
  const result = await postJson<Partial<AdminSessionGrant>>(
    "/api/admin/authorize",
    { pin },
    "Unable to verify PIN. Please try again."
  );
  if (
    typeof result.token !== "string" ||
    !result.token ||
    typeof result.expiresAt !== "number"
  ) {
    throw new Error("Unable to verify PIN. Please try again.");
  }
  return { token: result.token, expiresAt: result.expiresAt };
}

export async function revokeAdminSession(sessionToken: string): Promise<void> {
  try {
    await fetch("/api/admin/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionToken }),
    });
  } catch {
    // Best-effort server revocation when locking Admin Mode
  }
}

export async function saveGroupFundState(
  state: GroupFundPersistedState,
  auth: { sessionToken?: string; pin?: string },
  expectedUpdatedAt: number | null
): Promise<number> {
  const result = await postJson<{ updatedAt?: unknown }>(
    "/api/group-fund/save",
    {
      state,
      sessionToken: auth.sessionToken,
      pin: auth.pin,
      expectedUpdatedAt,
    },
    "Unable to save changes. Please try again."
  );
  if (typeof result.updatedAt !== "number") {
    throw new Error("Unable to save changes. Please try again.");
  }
  return result.updatedAt;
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
