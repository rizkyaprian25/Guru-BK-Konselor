"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

// Error Boundary halaman yang aman (tidak membocorkan stack trace ke pengguna)
export default function RouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
        <h2 className="mt-4 text-lg font-bold">Terjadi Kendala Tampilan</h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Halaman tidak dapat dimuat dengan sempurna. Data tersimpan tetap aman.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
        >
          <RotateCcw className="h-4 w-4" />
          Muat Ulang Halaman
        </button>
      </div>
    </div>
  );
}
