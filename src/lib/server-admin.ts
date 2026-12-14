import crypto from "node:crypto";
import {
  cert,
  getApp,
  getApps,
  initializeApp,
  applicationDefault,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import type { GroupFundPersistedState } from "@/lib/firebase";

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "cttc-funds";
const STATE_DOC_PATH = "cttc_funds/state";
const ATTEMPTS_COLLECTION = "_fund_write_pin_attempts";
const SESSIONS_COLLECTION = "_fund_admin_sessions";
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export class ServerConfigError extends Error {
  constructor(message: string) {
    super(message);
  }
}

function getAdminApp(): App {
  if (getApps().length > 0) return getApp();

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (serviceAccountJson) {
    let parsed: ServiceAccount;
    try {
      parsed = JSON.parse(serviceAccountJson) as ServiceAccount;
    } catch {
      throw new ServerConfigError(
        "FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON."
      );
    }
    return initializeApp({
      credential: cert(parsed),
      projectId: parsed.projectId || PROJECT_ID,
    });
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (clientEmail && privateKey) {
    return initializeApp({
      credential: cert({
        projectId: PROJECT_ID,
        clientEmail,
        privateKey,
      }),
      projectId: PROJECT_ID,
    });
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return initializeApp({
      credential: applicationDefault(),
      projectId: PROJECT_ID,
    });
  }

  throw new ServerConfigError(
    "Firebase Admin credentials are not configured on the server."
  );
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}

function getConfiguredPin(): string {
  const pin = process.env.FUND_ADMIN_PIN;
  if (!pin || pin.length < 6) {
    throw new ServerConfigError(
      "FUND_ADMIN_PIN must be configured with at least 6 characters."
    );
  }
  return pin;
}

function pinMatches(candidate: string, expected: string): boolean {
  const candidateBuffer = Buffer.from(candidate, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return (
    candidateBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(candidateBuffer, expectedBuffer)
  );
}

function hashValue(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function requireValidPin(
  candidate: unknown,
  ipAddress: string
): Promise<void> {
  if (
    typeof candidate !== "string" ||
    candidate.length === 0 ||
    candidate.length > 128
  ) {
    throw new ApiError(403, "Invalid security PIN.");
  }

  const expectedPin = getConfiguredPin();
  const db = getAdminDb();
  const attemptRef = db
    .collection(ATTEMPTS_COLLECTION)
    .doc(hashValue(ipAddress || "unknown"));
  const now = Date.now();

  const valid = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(attemptRef);
    const storedWindowStart = snapshot.exists
      ? Number(snapshot.get("windowStart"))
      : now;
    const windowExpired = now - storedWindowStart >= ATTEMPT_WINDOW_MS;
    const windowStart = windowExpired ? now : storedWindowStart;
    const attempts =
      snapshot.exists && !windowExpired
        ? Number(snapshot.get("attempts")) || 0
        : 0;
    const blockedUntil = snapshot.exists
      ? Number(snapshot.get("blockedUntil")) || 0
      : 0;

    if (blockedUntil > now) {
      throw new ApiError(
        429,
        "Too many incorrect PIN attempts. Try again in 15 minutes."
      );
    }

    if (!pinMatches(candidate, expectedPin)) {
      const nextAttempts = attempts + 1;
      transaction.set(attemptRef, {
        windowStart,
        attempts: nextAttempts,
        blockedUntil:
          nextAttempts >= MAX_ATTEMPTS ? now + ATTEMPT_WINDOW_MS : 0,
      });
      return false;
    }

    if (snapshot.exists) transaction.delete(attemptRef);
    return true;
  });

  if (!valid) {
    throw new ApiError(403, "Invalid security PIN.");
  }
}

export async function createAdminSession(): Promise<{
  token: string;
  expiresAt: number;
}> {
  const db = getAdminDb();
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  await db.collection(SESSIONS_COLLECTION).doc(hashValue(token)).set({
    createdAt: now,
    expiresAt,
    revoked: false,
  });
  return { token, expiresAt };
}

export async function revokeAdminSessionByToken(
  sessionToken: unknown
): Promise<void> {
  if (
    typeof sessionToken !== "string" ||
    sessionToken.length < 32 ||
    sessionToken.length > 256
  ) {
    return;
  }
  const db = getAdminDb();
  await db
    .collection(SESSIONS_COLLECTION)
    .doc(hashValue(sessionToken))
    .delete();
}

export async function requireValidAdminSession(
  sessionToken: unknown
): Promise<void> {
  if (
    typeof sessionToken !== "string" ||
    sessionToken.length < 32 ||
    sessionToken.length > 256
  ) {
    throw new ApiError(
      401,
      "Admin authorization required. Enter the security PIN to continue."
    );
  }

  const db = getAdminDb();
  const sessionRef = db
    .collection(SESSIONS_COLLECTION)
    .doc(hashValue(sessionToken));
  const snap = await sessionRef.get();
  if (!snap.exists || snap.get("revoked") === true) {
    throw new ApiError(
      401,
      "Admin session is no longer valid. Please authorize again."
    );
  }
  const expiresAt = Number(snap.get("expiresAt")) || 0;
  if (expiresAt <= Date.now()) {
    await sessionRef.delete().catch(() => {});
    throw new ApiError(
      401,
      "Admin session expired. Enter the security PIN again."
    );
  }
}

function isValidPersistedState(state: unknown): state is GroupFundPersistedState {
  if (!state || typeof state !== "object" || Array.isArray(state)) return false;
  const record = state as Record<string, unknown>;
  const keys = Object.keys(record);
  if (
    keys.some(
      (key) => !["members", "loans", "transactions", "updatedAt"].includes(key)
    )
  ) {
    return false;
  }
  return (
    Array.isArray(record.members) &&
    record.members.length <= 500 &&
    Array.isArray(record.loans) &&
    record.loans.length <= 1000 &&
    Array.isArray(record.transactions) &&
    record.transactions.length <= 5000
  );
}

export async function saveGroupFundTransaction(
  state: unknown,
  expectedUpdatedAt: unknown
): Promise<number> {
  if (!isValidPersistedState(state)) {
    throw new ApiError(400, "Invalid group fund state.");
  }
  if (
    expectedUpdatedAt !== null &&
    (typeof expectedUpdatedAt !== "number" ||
      !Number.isSafeInteger(expectedUpdatedAt) ||
      expectedUpdatedAt < 0)
  ) {
    throw new ApiError(400, "Invalid state version.");
  }

  const db = getAdminDb();
  const stateRef = db.doc(STATE_DOC_PATH);
  const updatedAt = Date.now();

  await db.runTransaction(async (transaction) => {
    const current = await transaction.get(stateRef);
    if (expectedUpdatedAt === null) {
      if (current.exists) {
        throw new ApiError(
          409,
          "Fund data changed elsewhere. Reload before trying again."
        );
      }
    } else if (
      !current.exists ||
      current.get("updatedAt") !== expectedUpdatedAt
    ) {
      throw new ApiError(
        409,
        "Fund data changed elsewhere. Reload before trying again."
      );
    }

    transaction.set(stateRef, {
      members: state.members,
      loans: state.loans,
      transactions: state.transactions,
      updatedAt,
    });
  });

  return updatedAt;
}
