// Helper IndexedDB murni browser untuk fitur Auto-Save Offline & Antrean Sinkronisasi PWA
// Menjaga zero-drop data saat sinyal Wi-Fi sekolah putus-nyambung atau saat Guru BK melakukan Home Visit

const DB_NAME = "guru_bk_offline_db";
const DB_VERSION = 1;
const STORE_DRAFTS = "drafts";
const STORE_QUEUE = "sync_queue";

export interface OfflineSyncMutation {
  idempotencyKey: string;
  endpoint: string;
  method: "POST" | "PUT" | "PATCH";
  payload: unknown;
  createdAt: string;
  retryCount: number;
}

function isBrowserIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isBrowserIndexedDbAvailable()) {
      reject(new Error("IndexedDB hanya tersedia di lingkungan browser."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_DRAFTS)) {
        db.createObjectStore(STORE_DRAFTS, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "idempotencyKey" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Gagal membuka database lokal offline."));
  });
}

export async function saveOfflineDraft<T>(key: string, value: T): Promise<void> {
  if (!isBrowserIndexedDbAvailable()) return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DRAFTS, "readwrite");
    tx.objectStore(STORE_DRAFTS).put({
      key,
      value,
      updatedAt: new Date().toISOString(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Gagal menyimpan draft offline."));
  });
  db.close();
}

export async function loadOfflineDraft<T>(key: string): Promise<T | null> {
  if (!isBrowserIndexedDbAvailable()) return null;
  const db = await openOfflineDb();
  const result = await new Promise<T | null>((resolve, reject) => {
    const tx = db.transaction(STORE_DRAFTS, "readonly");
    const req = tx.objectStore(STORE_DRAFTS).get(key);
    req.onsuccess = () => {
      const record = req.result as { value?: T } | undefined;
      resolve(record?.value ?? null);
    };
    req.onerror = () => reject(req.error ?? new Error("Gagal membaca draft offline."));
  });
  db.close();
  return result;
}

export async function enqueueOfflineMutation(
  mutation: Omit<OfflineSyncMutation, "createdAt" | "retryCount">
): Promise<void> {
  if (!isBrowserIndexedDbAvailable()) return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    const record: OfflineSyncMutation = {
      ...mutation,
      createdAt: new Date().toISOString(),
      retryCount: 0,
    };
    tx.objectStore(STORE_QUEUE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Gagal menambahkan antrean sinkronisasi offline."));
  });
  db.close();
}

export async function listPendingOfflineMutations(): Promise<OfflineSyncMutation[]> {
  if (!isBrowserIndexedDbAvailable()) return [];
  const db = await openOfflineDb();
  const items = await new Promise<OfflineSyncMutation[]>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readonly");
    const req = tx.objectStore(STORE_QUEUE).getAll();
    req.onsuccess = () => resolve((req.result as OfflineSyncMutation[]) ?? []);
    req.onerror = () =>
      reject(req.error ?? new Error("Gagal membaca antrean sinkronisasi."));
  });
  db.close();
  return items;
}

export async function removeOfflineMutation(idempotencyKey: string): Promise<void> {
  if (!isBrowserIndexedDbAvailable()) return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    tx.objectStore(STORE_QUEUE).delete(idempotencyKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Gagal menghapus item antrean sinkronisasi."));
  });
  db.close();
}
