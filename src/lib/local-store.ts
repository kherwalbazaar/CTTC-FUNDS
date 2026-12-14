import type { GroupFundPersistedState } from "./firebase";

const DATABASE_NAME = "cttc-funds";
const DATABASE_VERSION = 1;
const CACHE_STORE = "cache";
const OUTBOX_STORE = "outbox";
const STATE_KEY = "group-fund";

export interface CachedGroupFundData {
  state: GroupFundPersistedState;
  updatedAt: number | null;
  lastSyncedAt: number | null;
}

export interface PendingGroupFundWrite {
  state: GroupFundPersistedState;
  expectedUpdatedAt: number | null;
}

interface CacheRecord extends CachedGroupFundData {
  key: string;
}

interface OutboxRecord extends PendingGroupFundWrite {
  key: string;
}

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
  }
  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      database.createObjectStore(CACHE_STORE, { keyPath: "key" });
      database.createObjectStore(OUTBOX_STORE, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      databasePromise = null;
      reject(request.error ?? new Error("Unable to open the local data store."));
    };
    request.onblocked = () => {
      databasePromise = null;
      reject(new Error("The local data store is blocked by another tab."));
    };
  });

  return databasePromise;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Local data request failed."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Local data transaction was aborted."));
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Local data transaction failed."));
  });
}

export async function loadLocalGroupFundData(): Promise<{
  cached: CachedGroupFundData | null;
  pending: PendingGroupFundWrite | null;
}> {
  const database = await openDatabase();
  const transaction = database.transaction(
    [CACHE_STORE, OUTBOX_STORE],
    "readonly"
  );
  const cacheRequest = transaction
    .objectStore(CACHE_STORE)
    .get(STATE_KEY) as IDBRequest<CacheRecord | undefined>;
  const pendingRequest = transaction
    .objectStore(OUTBOX_STORE)
    .get(STATE_KEY) as IDBRequest<OutboxRecord | undefined>;
  const [cached, pending] = await Promise.all([
    requestResult(cacheRequest),
    requestResult(pendingRequest),
    transactionDone(transaction),
  ]);
  return {
    cached: cached
      ? {
          state: cached.state,
          updatedAt: cached.updatedAt,
          lastSyncedAt: cached.lastSyncedAt,
        }
      : null,
    pending: pending
      ? {
          state: pending.state,
          expectedUpdatedAt: pending.expectedUpdatedAt,
        }
      : null,
  };
}

export async function cacheGroupFundData(
  cached: CachedGroupFundData
): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(CACHE_STORE, "readwrite");
  transaction.objectStore(CACHE_STORE).put({ key: STATE_KEY, ...cached });
  await transactionDone(transaction);
}

export async function queueGroupFundWrite(
  pending: PendingGroupFundWrite,
  cached: CachedGroupFundData
): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(
    [CACHE_STORE, OUTBOX_STORE],
    "readwrite"
  );
  transaction.objectStore(CACHE_STORE).put({ key: STATE_KEY, ...cached });
  transaction.objectStore(OUTBOX_STORE).put({ key: STATE_KEY, ...pending });
  await transactionDone(transaction);
}

export async function clearQueuedGroupFundWrite(): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(OUTBOX_STORE, "readwrite");
  transaction.objectStore(OUTBOX_STORE).delete(STATE_KEY);
  await transactionDone(transaction);
}

export async function completeQueuedGroupFundWrite(
  cached: CachedGroupFundData
): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(
    [CACHE_STORE, OUTBOX_STORE],
    "readwrite"
  );
  transaction.objectStore(CACHE_STORE).put({ key: STATE_KEY, ...cached });
  transaction.objectStore(OUTBOX_STORE).delete(STATE_KEY);
  await transactionDone(transaction);
}
