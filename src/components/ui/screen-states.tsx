"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Inbox, RefreshCw, WifiOff, CloudUpload } from "lucide-react";
import {
  listPendingOfflineMutations,
  removeOfflineMutation,
} from "@/core/offline/idb-queue";

// 4 Keadaan Layar Standar (Loading Skeleton, Empty State, Error State, + Offline Sync Banner)

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat data">
      <div className="h-24 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl bg-[var(--surface-muted)]"
          />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 text-center">
      <Inbox className="mx-auto h-9 w-9 text-[var(--text-secondary)]" />
      <h3 className="mt-3 text-base font-semibold">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-red-300 bg-red-50/70 p-6 text-center dark:border-red-900 dark:bg-red-950/30">
      <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
      <h3 className="mt-2 text-base font-semibold text-red-900 dark:text-red-200">
        Gagal Memuat Data
      </h3>
      <p className="mt-1 text-sm text-red-800 dark:text-red-300">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          <RefreshCw className="h-4 w-4" />
          Coba Lagi
        </button>
      )}
    </div>
  );
}

// Pemantau koneksi offline + auto-flush antrean IndexedDB saat kembali online
export function OfflineStatusBanner() {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [syncing, setSyncing] = useState<boolean>(false);

  async function syncPendingQueue() {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    setSyncing(true);
    try {
      const pending = await listPendingOfflineMutations();
      setPendingCount(pending.length);
      for (const item of pending) {
        try {
          const res = await fetch(item.endpoint, {
            method: item.method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload),
          });
          if (res.ok || res.status === 409) {
            await removeOfflineMutation(item.idempotencyKey);
          }
        } catch {
          // Biarkan tetap di antrean jika jaringan kembali terputus
          break;
        }
      }
      const remaining = await listPendingOfflineMutations();
      setPendingCount(remaining.length);
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    listPendingOfflineMutations()
      .then((items) => setPendingCount(items.length))
      .catch(() => {});

    const handleOnline = () => {
      setIsOnline(true);
      void syncPendingQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
      <div className="flex items-center gap-2 font-medium">
        {!isOnline ? (
          <>
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              Mode Offline Aktif — Perubahan &amp; draft tersimpan aman di perangkat ({pendingCount} antrean).
            </span>
          </>
        ) : (
          <>
            <CloudUpload className="h-4 w-4 shrink-0" />
            <span>Koneksi pulih — {pendingCount} data offline siap disinkronkan.</span>
          </>
        )}
      </div>

      {isOnline && pendingCount > 0 && (
        <button
          type="button"
          disabled={syncing}
          onClick={() => void syncPendingQueue()}
          className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
        >
          {syncing ? "Menyinkronkan..." : "Sinkronkan Sekarang"}
        </button>
      )}
    </div>
  );
}
