// Rate limiter sliding-window ringan di memori untuk rute sensitif (verifikasi NISN siswa & login)
// Mencegah brute-force pencocokan NISN + Tanggal Lahir tanpa menambah tabel log ke database Supabase

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  maxRequests = 10,
  windowMs = 60_000,
  nowMs = Date.now()
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const current = buckets.get(key) ?? { timestamps: [] };
  const validTimestamps = current.timestamps.filter((t) => t > cutoff);

  if (validTimestamps.length >= maxRequests) {
    const oldest = validTimestamps[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    buckets.set(key, { timestamps: validTimestamps });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  validTimestamps.push(nowMs);
  buckets.set(key, { timestamps: validTimestamps });

  // Pembersihan berkala agar Map memori tetap kecil di instance serverless
  if (buckets.size > 1000) {
    for (const [bucketKey, bucket] of buckets.entries()) {
      if (bucket.timestamps.every((t) => t <= cutoff)) {
        buckets.delete(bucketKey);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - validTimestamps.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitForTest(key?: string): void {
  if (key) {
    buckets.delete(key);
    return;
  }
  buckets.clear();
}
