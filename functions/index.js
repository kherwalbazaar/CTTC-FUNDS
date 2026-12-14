import crypto from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";

initializeApp();

const db = getFirestore();
const adminPin = defineSecret("FUND_ADMIN_PIN");
const stateRef = db.doc("cttc_funds/state");
const sessionsCollection = db.collection("_fund_admin_sessions");
const maxAttempts = 5;
const attemptWindowMs = 15 * 60 * 1000;
const sessionTtlMs = 4 * 60 * 60 * 1000;

function getConfiguredPin() {
  const pin = adminPin.value();
  if (pin.length < 6) {
    throw new HttpsError(
      "failed-precondition",
      "The server write PIN must be configured with at least 6 characters."
    );
  }
  return pin;
}

function pinMatches(candidate, expected) {
  const candidateBuffer = Buffer.from(candidate, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return (
    candidateBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(candidateBuffer, expectedBuffer)
  );
}

function getAttemptDocument(ipAddress) {
  const ipHash = crypto
    .createHash("sha256")
    .update(ipAddress || "unknown")
    .digest("hex");
  return db.collection("_fund_write_pin_attempts").doc(ipHash);
}

async function requireValidPin(candidate, ipAddress) {
  if (typeof candidate !== "string" || candidate.length > 128) {
    throw new HttpsError("permission-denied", "Invalid security PIN.");
  }

  const expectedPin = getConfiguredPin();
  const attemptRef = getAttemptDocument(ipAddress);
  const now = Date.now();
  const valid = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(attemptRef);
    const storedWindowStart = snapshot.exists
      ? Number(snapshot.get("windowStart"))
      : now;
    const windowExpired = now - storedWindowStart >= attemptWindowMs;
    const windowStart = windowExpired ? now : storedWindowStart;
    const attempts =
      snapshot.exists && !windowExpired
        ? Number(snapshot.get("attempts")) || 0
        : 0;
    const blockedUntil = snapshot.exists
      ? Number(snapshot.get("blockedUntil")) || 0
      : 0;

    if (blockedUntil > now) {
      throw new HttpsError(
        "resource-exhausted",
        "Too many incorrect PIN attempts. Try again in 15 minutes."
      );
    }

    if (!pinMatches(candidate, expectedPin)) {
      const nextAttempts = attempts + 1;
      transaction.set(attemptRef, {
        windowStart,
        attempts: nextAttempts,
        blockedUntil:
          nextAttempts >= maxAttempts ? now + attemptWindowMs : 0,
      });
      return false;
    }

    if (snapshot.exists) transaction.delete(attemptRef);
    return true;
  });

  if (!valid) {
    throw new HttpsError("permission-denied", "Invalid security PIN.");
  }
}

function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

async function requireValidAdminSession(sessionToken) {
  if (
    typeof sessionToken !== "string" ||
    sessionToken.length < 32 ||
    sessionToken.length > 256
  ) {
    throw new HttpsError(
      "permission-denied",
      "Admin authorization required. Please enter your security PIN."
    );
  }

  const sessionRef = sessionsCollection.doc(hashSessionToken(sessionToken));
  const snap = await sessionRef.get();
  if (!snap.exists || snap.get("revoked") === true) {
    throw new HttpsError(
      "permission-denied",
      "Admin session is no longer valid. Please authorize again."
    );
  }
  const expiresAt = Number(snap.get("expiresAt")) || 0;
  if (expiresAt <= Date.now()) {
    await sessionRef.delete().catch(() => {});
    throw new HttpsError(
      "permission-denied",
      "Admin session expired. Please enter the security PIN again."
    );
  }
}

function validateState(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) return false;
  const keys = Object.keys(state).sort();
  if (
    keys.some(
      (key) => !["members", "loans", "transactions", "updatedAt"].includes(key)
    )
  ) {
    return false;
  }
  return (
    Array.isArray(state.members) &&
    state.members.length <= 500 &&
    Array.isArray(state.loans) &&
    state.loans.length <= 1000 &&
    Array.isArray(state.transactions) &&
    state.transactions.length <= 5000
  );
}

export const verifyWritePin = onCall(
  { region: "us-central1", secrets: [adminPin], maxInstances: 5 },
  async (request) => {
    const { pin } = request.data || {};
    await requireValidPin(pin, request.rawRequest.ip);
    return { valid: true };
  }
);

export const authorizeAdminSession = onCall(
  { region: "us-central1", secrets: [adminPin], maxInstances: 5 },
  async (request) => {
    const { pin } = request.data || {};
    await requireValidPin(pin, request.rawRequest.ip);
    const token = crypto.randomBytes(32).toString("hex");
    const now = Date.now();
    const expiresAt = now + sessionTtlMs;
    await sessionsCollection.doc(hashSessionToken(token)).set({
      createdAt: now,
      expiresAt,
      revoked: false,
    });
    return { token, expiresAt };
  }
);

export const revokeAdminSession = onCall(
  { region: "us-central1", maxInstances: 5 },
  async (request) => {
    const { sessionToken } = request.data || {};
    if (
      typeof sessionToken === "string" &&
      sessionToken.length >= 32 &&
      sessionToken.length <= 256
    ) {
      await sessionsCollection.doc(hashSessionToken(sessionToken)).delete();
    }
    return { locked: true };
  }
);

export const saveGroupFundState = onCall(
  { region: "us-central1", secrets: [adminPin], maxInstances: 5 },
  async (request) => {
    const { state, pin, sessionToken, expectedUpdatedAt } = request.data || {};
    if (!validateState(state)) {
      throw new HttpsError("invalid-argument", "Invalid group fund state.");
    }
    if (
      expectedUpdatedAt !== null &&
      (!Number.isSafeInteger(expectedUpdatedAt) || expectedUpdatedAt < 0)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid state version."
      );
    }

    if (typeof sessionToken === "string" && sessionToken.length > 0) {
      await requireValidAdminSession(sessionToken);
    } else if (typeof pin === "string" && pin.length > 0) {
      await requireValidPin(pin, request.rawRequest.ip);
    } else {
      throw new HttpsError(
        "permission-denied",
        "Admin authorization required."
      );
    }

    const updatedAt = Date.now();
    await db.runTransaction(async (transaction) => {
      const current = await transaction.get(stateRef);
      if (expectedUpdatedAt === null) {
        if (current.exists) {
          throw new HttpsError(
            "aborted",
            "Fund data changed elsewhere. Reload before trying again."
          );
        }
      } else if (
        !current.exists ||
        current.get("updatedAt") !== expectedUpdatedAt
      ) {
        throw new HttpsError(
          "aborted",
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

    return { updatedAt };
  }
);
