import { createSeedState } from "./seed.js";

const STORAGE_KEY = "our_group_fund_state_v1";

/**
 * Loads persisted state from localStorage, falling back to seeded data.
 */
export function loadFundState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedState();
      saveFundState(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.members) ||
      !Array.isArray(parsed.transactions)
    ) {
      const seeded = createSeedState();
      saveFundState(seeded);
      return seeded;
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

/**
 * Persists state to localStorage.
 * @param {object} state
 */
export function saveFundState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browser contexts
  }
}

/**
 * Resets localStorage back to the initial seeded dataset.
 */
export function resetFundState() {
  const seeded = createSeedState();
  saveFundState(seeded);
  return seeded;
}

/**
 * Generates a unique sequential transaction ID for the given prefix.
 * Prevents duplicate IDs even if earlier transactions were removed.
 *
 * @param {string} prefix
 * @param {Array<{id: string}>} transactions
 * @param {number} minSeq
 * @returns {string}
 */
export function generateUniqueTxnId(prefix, transactions, minSeq = 1) {
  const existing = new Set((transactions || []).map((t) => t.id));
  let maxSeq = 0;
  for (const id of existing) {
    if (!id.startsWith(prefix)) continue;
    const suffix = id.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      maxSeq = Math.max(maxSeq, Number(suffix));
    }
  }
  let seq = Math.max(minSeq, maxSeq + 1);
  let candidate = `${prefix}${String(seq).padStart(2, "0")}`;
  while (existing.has(candidate)) {
    seq += 1;
    candidate = `${prefix}${String(seq).padStart(2, "0")}`;
  }
  return candidate;
}
