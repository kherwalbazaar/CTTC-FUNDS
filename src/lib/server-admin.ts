import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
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
const RULES_DOC_PATH = "cttc_funds/rules";
const ATTEMPTS_COLLECTION = "_fund_write_pin_attempts";
const SESSIONS_COLLECTION = "_fund_admin_sessions";
const ACCOUNTS_COLLECTION = "_fund_admin_accounts";
const ACTIVITY_COLLECTION = "_fund_admin_activity_logs";
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;
export const ADMIN_COOKIE_NAME = "cttc_admin_session";

export interface AdminIdentity {
  loginId: string;
  displayName: string;
  role: "Super Admin" | "Admin";
}

export interface ServerAdminSession extends AdminIdentity {
  expiresAt: number;
}

export interface AdminAccountRecord extends AdminIdentity {
  active: boolean;
  createdAt: number;
  isPrimary?: boolean;
}

export interface AdminActivityLog {
  id: string;
  loginId: string;
  action: string;
  summary: string;
  createdAt: number;
}

export interface FundRulesConfig {
  interestRatePct: number;
  maxLoanRatioPct: number;
  monthlyCycleLabel: string;
  requireLoanApproval: boolean;
  updatedAt?: number;
  updatedBy?: string;
}

export const DEFAULT_FUND_RULES: FundRulesConfig = {
  interestRatePct: 1,
  maxLoanRatioPct: 100,
  monthlyCycleLabel: "Oct 2026 – Sep 2027",
  requireLoanApproval: false,
};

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

function getPrimaryAdminConfig(): { loginId: string; password: string } {
  const loginId = (process.env.FUND_ADMIN_LOGIN_ID || "admin").trim().toLowerCase();
  const password = process.env.FUND_ADMIN_PASSWORD || process.env.FUND_ADMIN_PIN || "";
  if (!loginId || password.length < 6) {
    throw new ServerConfigError(
      "Administrator credentials must be configured with at least 6 characters."
    );
  }
  return { loginId, password };
}

function timingSafeMatch(candidate: string, expected: string): boolean {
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

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash: derived };
}

function verifyScryptPassword(
  password: string,
  salt: string,
  storedHashHex: string
): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(storedHashHex, "hex");
    return (
      derived.length === stored.length &&
      crypto.timingSafeEqual(derived, stored)
    );
  } catch {
    return false;
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

async function runWithRateLimit<T>(
  ipAddress: string,
  verifyFn: (db: Firestore) => Promise<T | null>,
  invalidMessage: string
): Promise<T> {
  const db = getAdminDb();
  const attemptRef = db
    .collection(ATTEMPTS_COLLECTION)
    .doc(hashValue(ipAddress || "unknown"));
  const now = Date.now();

  const preSnap = await attemptRef.get();
  if (preSnap.exists) {
    const blockedUntil = Number(preSnap.get("blockedUntil")) || 0;
    if (blockedUntil > now) {
      throw new ApiError(
        429,
        "Too many failed login attempts. Try again in 15 minutes."
      );
    }
  }

  const verified = await verifyFn(db);
  if (verified) {
    await attemptRef.delete().catch(() => {});
    return verified;
  }

  await db.runTransaction(async (transaction) => {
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
    const nextAttempts = attempts + 1;
    transaction.set(attemptRef, {
      windowStart,
      attempts: nextAttempts,
      blockedUntil:
        nextAttempts >= MAX_ATTEMPTS ? now + ATTEMPT_WINDOW_MS : 0,
    });
  });

  throw new ApiError(401, invalidMessage);
}

export async function requireValidAdminCredentials(
  loginIdCandidate: unknown,
  passwordCandidate: unknown,
  ipAddress: string
): Promise<AdminIdentity> {
  const loginId =
    typeof loginIdCandidate === "string"
      ? loginIdCandidate.trim().toLowerCase()
      : "";
  const password =
    typeof passwordCandidate === "string" ? passwordCandidate : "";

  if (
    !loginId ||
    loginId.length > 120 ||
    !password ||
    password.length > 128
  ) {
    throw new ApiError(400, "Enter a valid Login ID and Password.");
  }

  const primary = getPrimaryAdminConfig();

  return runWithRateLimit<AdminIdentity>(
    ipAddress,
    async (db) => {
      if (
        timingSafeMatch(loginId, primary.loginId) &&
        timingSafeMatch(password, primary.password)
      ) {
        return {
          loginId: primary.loginId,
          displayName: "Primary Administrator",
          role: "Super Admin",
        };
      }

      const accountSnap = await db
        .collection(ACCOUNTS_COLLECTION)
        .doc(hashValue(loginId))
        .get();
      if (!accountSnap.exists || accountSnap.get("active") !== true) {
        return null;
      }
      const salt = String(accountSnap.get("salt") || "");
      const passwordHash = String(accountSnap.get("passwordHash") || "");
      if (!salt || !passwordHash || !verifyScryptPassword(password, salt, passwordHash)) {
        return null;
      }
      return {
        loginId: String(accountSnap.get("loginId") || loginId),
        displayName: String(accountSnap.get("displayName") || loginId),
        role: accountSnap.get("role") === "Super Admin" ? "Super Admin" : "Admin",
      };
    },
    "Invalid Login ID or Password."
  );
}

export async function createAdminSessionForUser(
  identity: AdminIdentity
): Promise<{ token: string; expiresAt: number } & AdminIdentity> {
  const db = getAdminDb();
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  await db.collection(SESSIONS_COLLECTION).doc(hashValue(token)).set({
    loginId: identity.loginId,
    displayName: identity.displayName,
    role: identity.role,
    createdAt: now,
    expiresAt,
    revoked: false,
  });
  return {
    token,
    expiresAt,
    loginId: identity.loginId,
    displayName: identity.displayName,
    role: identity.role,
  };
}

export function attachAdminSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: number
): void {
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export function clearAdminSessionCookie(response: NextResponse): void {
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function verifySessionToken(
  token: unknown
): Promise<ServerAdminSession | null> {
  if (typeof token !== "string" || token.length < 32 || token.length > 256) {
    return null;
  }
  const db = getAdminDb();
  const sessionRef = db.collection(SESSIONS_COLLECTION).doc(hashValue(token));
  const snap = await sessionRef.get();
  if (!snap.exists || snap.get("revoked") === true) {
    return null;
  }
  const expiresAt = Number(snap.get("expiresAt")) || 0;
  if (expiresAt <= Date.now()) {
    await sessionRef.delete().catch(() => {});
    return null;
  }
  return {
    loginId: String(snap.get("loginId") || "admin"),
    displayName: String(snap.get("displayName") || "Administrator"),
    role: snap.get("role") === "Super Admin" ? "Super Admin" : "Admin",
    expiresAt,
  };
}

export async function getServerAdminSession(): Promise<ServerAdminSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    if (!token) return null;
    return await verifySessionToken(token);
  } catch {
    return null;
  }
}

export async function requireAdminFromRequest(
  fallbackToken?: unknown
): Promise<ServerAdminSession> {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const session =
    (await verifySessionToken(cookieToken)) ??
    (await verifySessionToken(fallbackToken));

  if (!session) {
    throw new ApiError(401, "Administrator login required.");
  }
  return session;
}

export async function revokeAdminSessionByToken(
  sessionToken?: unknown
): Promise<string | null> {
  const cookieStore = await cookies();
  const token =
    (typeof sessionToken === "string" && sessionToken.length >= 32
      ? sessionToken
      : cookieStore.get(ADMIN_COOKIE_NAME)?.value) ?? "";
  if (!token || token.length < 32 || token.length > 256) {
    return null;
  }
  const db = getAdminDb();
  const ref = db.collection(SESSIONS_COLLECTION).doc(hashValue(token));
  const snap = await ref.get().catch(() => null);
  const loginId = snap?.exists ? String(snap.get("loginId") || "admin") : null;
  await ref.delete().catch(() => {});
  return loginId;
}

export async function logAdminActivity(entry: {
  loginId: string;
  action: string;
  summary: string;
}): Promise<void> {
  try {
    const db = getAdminDb();
    await db.collection(ACTIVITY_COLLECTION).add({
      loginId: entry.loginId,
      action: entry.action,
      summary: entry.summary,
      createdAt: Date.now(),
    });
  } catch (error) {
    console.error("Failed to record activity log:", error);
  }
}

export async function listAdminActivityLogs(
  limitCount = 40
): Promise<AdminActivityLog[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(ACTIVITY_COLLECTION)
    .orderBy("createdAt", "desc")
    .limit(limitCount)
    .get();
  return snap.docs.map((docSnap) => ({
    id: docSnap.id,
    loginId: String(docSnap.get("loginId") || "admin"),
    action: String(docSnap.get("action") || "update"),
    summary: String(docSnap.get("summary") || ""),
    createdAt: Number(docSnap.get("createdAt")) || 0,
  }));
}

export async function listAdminAccounts(): Promise<AdminAccountRecord[]> {
  const primary = getPrimaryAdminConfig();
  const db = getAdminDb();
  const snap = await db
    .collection(ACCOUNTS_COLLECTION)
    .orderBy("createdAt", "desc")
    .get();
  const secondaryAccounts: AdminAccountRecord[] = snap.docs.map((docSnap) => ({
    loginId: String(docSnap.get("loginId") || ""),
    displayName: String(docSnap.get("displayName") || ""),
    role: docSnap.get("role") === "Super Admin" ? "Super Admin" : "Admin",
    active: docSnap.get("active") === true,
    createdAt: Number(docSnap.get("createdAt")) || 0,
    isPrimary: false,
  }));

  return [
    {
      loginId: primary.loginId,
      displayName: "Primary Administrator",
      role: "Super Admin",
      active: true,
      createdAt: 0,
      isPrimary: true,
    },
    ...secondaryAccounts.filter((acc) => acc.loginId !== primary.loginId),
  ];
}

export async function createOrUpdateAdminAccount(input: {
  loginId: string;
  displayName: string;
  password: string;
  role: "Super Admin" | "Admin";
}): Promise<AdminAccountRecord> {
  const loginId = input.loginId.trim().toLowerCase();
  const displayName = input.displayName.trim() || loginId;
  const primary = getPrimaryAdminConfig();
  if (!loginId || loginId.length < 3 || loginId.length > 80) {
    throw new ApiError(400, "Login ID must be between 3 and 80 characters.");
  }
  if (loginId === primary.loginId) {
    throw new ApiError(
      400,
      "The primary server-configured administrator cannot be modified here."
    );
  }
  if (!input.password || input.password.length < 6 || input.password.length > 128) {
    throw new ApiError(400, "Password must be at least 6 characters.");
  }

  const { salt, hash } = hashPassword(input.password);
  const now = Date.now();
  const db = getAdminDb();
  await db
    .collection(ACCOUNTS_COLLECTION)
    .doc(hashValue(loginId))
    .set({
      loginId,
      displayName,
      role: input.role === "Super Admin" ? "Super Admin" : "Admin",
      salt,
      passwordHash: hash,
      active: true,
      createdAt: now,
    });

  return {
    loginId,
    displayName,
    role: input.role === "Super Admin" ? "Super Admin" : "Admin",
    active: true,
    createdAt: now,
    isPrimary: false,
  };
}

export async function deleteSecondaryAdminAccount(
  loginIdInput: string
): Promise<void> {
  const loginId = loginIdInput.trim().toLowerCase();
  const primary = getPrimaryAdminConfig();
  if (!loginId || loginId === primary.loginId) {
    throw new ApiError(400, "Cannot remove the primary administrator.");
  }
  const db = getAdminDb();
  await db.collection(ACCOUNTS_COLLECTION).doc(hashValue(loginId)).delete();
}

export async function getFundRules(): Promise<FundRulesConfig> {
  try {
    const db = getAdminDb();
    const snap = await db.doc(RULES_DOC_PATH).get();
    if (!snap.exists) return DEFAULT_FUND_RULES;
    const d = snap.data() as Partial<FundRulesConfig>;
    return {
      interestRatePct:
        typeof d.interestRatePct === "number"
          ? d.interestRatePct
          : DEFAULT_FUND_RULES.interestRatePct,
      maxLoanRatioPct:
        typeof d.maxLoanRatioPct === "number"
          ? d.maxLoanRatioPct
          : DEFAULT_FUND_RULES.maxLoanRatioPct,
      monthlyCycleLabel:
        typeof d.monthlyCycleLabel === "string" && d.monthlyCycleLabel.trim()
          ? d.monthlyCycleLabel
          : DEFAULT_FUND_RULES.monthlyCycleLabel,
      requireLoanApproval: Boolean(d.requireLoanApproval),
      updatedAt: typeof d.updatedAt === "number" ? d.updatedAt : undefined,
      updatedBy: typeof d.updatedBy === "string" ? d.updatedBy : undefined,
    };
  } catch {
    return DEFAULT_FUND_RULES;
  }
}

export async function saveFundRules(
  rules: Partial<FundRulesConfig>,
  loginId: string
): Promise<FundRulesConfig> {
  const interestRatePct = Number(rules.interestRatePct);
  const maxLoanRatioPct = Number(rules.maxLoanRatioPct);
  if (!Number.isFinite(interestRatePct) || interestRatePct < 0 || interestRatePct > 25) {
    throw new ApiError(400, "Interest rate must be between 0% and 25%.");
  }
  if (!Number.isFinite(maxLoanRatioPct) || maxLoanRatioPct < 10 || maxLoanRatioPct > 100) {
    throw new ApiError(400, "Max loan ratio must be between 10% and 100%.");
  }
  const nextRules: FundRulesConfig = {
    interestRatePct,
    maxLoanRatioPct,
    monthlyCycleLabel:
      typeof rules.monthlyCycleLabel === "string" && rules.monthlyCycleLabel.trim()
        ? rules.monthlyCycleLabel.trim().slice(0, 60)
        : DEFAULT_FUND_RULES.monthlyCycleLabel,
    requireLoanApproval: Boolean(rules.requireLoanApproval),
    updatedAt: Date.now(),
    updatedBy: loginId,
  };
  const db = getAdminDb();
  await db.doc(RULES_DOC_PATH).set(nextRules);
  return nextRules;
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
