// Cache memori sesi jangka pendek (in-memory only, tanpa penyimpanan disk) untuk mempercepat perpindahan menu Guru BK

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}

const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export const CLIENT_CACHE_TTL_MS = 60_000;

/**
 * Mengambil JSON dari endpoint GET dengan deduplikasi request bersamaan & cache memori singkat.
 * Hanya menyimpan respons sukses (`res.ok` dan `success !== false`) dan tidak pernah ditulis ke disk.
 */
export async function cachedFetchJson<T>(
  url: string,
  ttlMs = CLIENT_CACHE_TTL_MS
): Promise<T> {
  const now = Date.now();
  const existing = responseCache.get(url);
  if (existing && now < existing.expiresAt) {
    return existing.data as T;
  }

  const pending = inFlightRequests.get(url);
  if (pending) {
    return (await pending) as T;
  }

  const task = (async () => {
    const res = await fetch(url);
    const json = (await res.json()) as { success?: boolean } & T;
    if (res.ok && json?.success !== false) {
      responseCache.set(url, {
        expiresAt: Date.now() + ttlMs,
        data: json,
      });
    }
    return json;
  })().finally(() => {
    inFlightRequests.delete(url);
  });

  inFlightRequests.set(url, task);
  return (await task) as T;
}

/** Menghapus cache memori (seluruhnya atau sesuai prefiks URL) setelah mutasi, segarkan, atau logout/login. */
export function invalidateClientCache(urlPrefix?: string): void {
  if (!urlPrefix) {
    responseCache.clear();
    inFlightRequests.clear();
    return;
  }

  for (const key of responseCache.keys()) {
    if (key.startsWith(urlPrefix)) {
      responseCache.delete(key);
    }
  }
  for (const key of inFlightRequests.keys()) {
    if (key.startsWith(urlPrefix)) {
      inFlightRequests.delete(key);
    }
  }
}
