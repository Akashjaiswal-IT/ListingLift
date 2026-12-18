/**
 * "Pick a photo first, sign up second": keeps ONE photo a visitor chose before having an account,
 * on their own device only, until the generator picks it up after sign-in.
 *
 * Stored in IndexedDB (not localStorage: phone photos are several MB and Web Storage holds ~5 MB
 * of text). Nothing is uploaded here - the photo goes to our servers only later, through the normal
 * signed-in upload. A photo is handed over at most once and expires after 24 hours, so on a shared
 * phone it can't show up for the next person.
 */

export const PENDING_PHOTO_TTL_MS = 24 * 60 * 60 * 1000;

const DB_NAME = "peshkar-handoff";
const STORE = "pending";
const KEY = "photo";

/** Where the visitor picked the photo (for analytics). */
export type HandoffSource = "hero" | "checker" | (string & {});

interface StoredPhoto {
  blob: Blob;
  name: string;
  type: string;
  source: HandoffSource;
  savedAt: number;
}

export interface PendingPhoto {
  file: File;
  source: HandoffSource;
  ageSeconds: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
    req.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
}

/** Runs `work` in one transaction and resolves with its result once the transaction commits. */
async function withStore<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore, done: (value: T) => void) => void
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      let result: T;
      work(tx.objectStore(STORE), (value) => {
        result = value;
      });
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    });
  } finally {
    db.close();
  }
}

/** Saves (replacing any earlier one) the visitor's photo. Throws if on-device storage is unavailable. */
export async function savePendingPhoto(file: File, source: HandoffSource, now = Date.now()): Promise<void> {
  const record: StoredPhoto = { blob: file, name: file.name, type: file.type, source, savedAt: now };
  await withStore<void>("readwrite", (store, done) => {
    store.put(record, KEY);
    done(undefined);
  });
}

/**
 * Returns the pending photo and deletes it in the SAME transaction, so it is handed over at most
 * once. Expired or malformed entries are deleted and ignored. Never throws: storage problems just
 * mean "nothing pending".
 */
export async function takePendingPhoto(now = Date.now()): Promise<PendingPhoto | null> {
  try {
    const record = await withStore<StoredPhoto | undefined>("readwrite", (store, done) => {
      const get = store.get(KEY);
      get.onsuccess = () => {
        done(get.result as StoredPhoto | undefined);
        store.delete(KEY);
      };
    });
    if (!record || !(record.blob instanceof Blob) || typeof record.savedAt !== "number") return null;
    const age = now - record.savedAt;
    if (age < 0 || age > PENDING_PHOTO_TTL_MS) return null;
    const file = new File([record.blob], record.name || "photo.jpg", { type: record.type || record.blob.type || "image/jpeg" });
    return { file, source: record.source, ageSeconds: Math.round(age / 1000) };
  } catch {
    return null;
  }
}

/** Removes any pending photo (e.g. the visitor cancelled). Never throws. */
export async function clearPendingPhoto(): Promise<void> {
  try {
    await withStore<void>("readwrite", (store, done) => {
      store.delete(KEY);
      done(undefined);
    });
  } catch {
    // nothing stored or storage unavailable - nothing to clear
  }
}
