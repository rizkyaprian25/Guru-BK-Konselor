"use client";

// Global Error Boundary tingkat root aplikasi
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body className="flex min-h-screen items-center justify-center bg-slate-100 p-4 text-slate-900">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-lg font-bold">Aplikasi Perlu Dimuat Ulang</h2>
          <p className="mt-2 text-sm text-slate-600">
            Terjadi gangguan tak terduga. Klik tombol di bawah untuk memulihkan aplikasi.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-5 min-h-[44px] rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white"
          >
            Pulihkan Sekarang
          </button>
        </div>
      </body>
    </html>
  );
}
