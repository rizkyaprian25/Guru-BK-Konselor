"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CloudUpload, Inbox, RefreshCw, WifiOff } from "lucide-react";
import {
  listPendingOfflineMutations,
  removeOfflineMutation,
} from "@/core/offline/idb-queue";

// 4 Keadaan Layar Standar (Tema Terang Bersih, Bebas AI-Slop)

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat data">
      <div className="h-20 animate-pulse rounded-2xl border border-slate-200/80 bg-white" />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-slate-200/80 bg-white"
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
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-bold text-slate-900">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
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
    <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center">
      <AlertCircle className="mx-auto h-8 w-8 text-rose-600" />
      <h3 className="mt-2 text-base font-bold text-rose-900">
        Kendala Memuat Data
      </h3>
      <p className="mt-1 text-sm text-rose-700">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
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
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
      <div className="flex items-center gap-2 font-medium">
        {!isOnline ? (
          <>
            <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Mode Offline Aktif — Perubahan tersimpan aman di perangkat ({pendingCount} antrean).
            </span>
          </>
        ) : (
          <>
            <CloudUpload className="h-4 w-4 shrink-0 text-amber-700" />
            <span>Koneksi pulih — {pendingCount} data offline siap disinkronkan.</span>
          </>
        )}
      </div>

      {isOnline && pendingCount > 0 && (
        <button
          type="button"
          disabled={syncing}
          onClick={() => void syncPendingQueue()}
          className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-amber-800 disabled:opacity-60"
        >
          {syncing ? "Menyinkronkan..." : "Sinkronkan Sekarang"}
        </button>
      )}
    </div>
  );
}
