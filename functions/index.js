import crypto from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";

initializeApp();

const db = getFirestore();
const adminPin = defineSecret("FUND_ADMIN_PIN");
const stateRef = db.doc("cttc_funds/state");
const maxAttempts = 5;
const attemptWindowMs = 15 * 60 * 1000;

function getConfiguredPin() {
  const pin = adminPin.value();
  if (pin.length < 8) {
    throw new HttpsError(
      "failed-precondition",
      "The server write PIN must be configured with at least 8 characters."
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
    throw new HttpsError("permission-denied", "Incorrect write PIN.");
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
    throw new HttpsError("permission-denied", "Incorrect write PIN.");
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

export const saveGroupFundState = onCall(
  { secrets: [adminPin], maxInstances: 5 },
  async (request) => {
    const { state, pin, expectedUpdatedAt } = request.data || {};
    if (!validateState(state)) {
      throw new HttpsError("invalid-argument", "Invalid group fund state.");
    }
    if (
      expectedUpdatedAt !== null &&
      (!Number.isSafeInteger(expectedUpdatedAt) || expectedUpdatedAt < 0)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid Firestore state version."
      );
    }

    await requireValidPin(pin, request.rawRequest.ip);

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
