"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

// Halaman autentikasi Guru BK SMP Negeri 3 Cibungbulang (/guru/login)
export default function GuruLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dataMode, setDataMode] = useState<"mock" | "supabase" | null>(null);

  useEffect(() => {
    fetch("/api/v1/auth/me")
      .then((res) => res.json())
      .then((json) => {
        if (json.success) {
          setDataMode(json.data.dataMode);
          if (json.data.authenticated) {
            router.replace("/guru");
          }
        }
      })
      .catch(() => {});
  }, [router]);

  function getSafeNextPath(): string {
    if (typeof window === "undefined") return "/guru";
    const nextParam = new URLSearchParams(window.location.search).get("next");
    if (
      nextParam &&
      nextParam.startsWith("/guru") &&
      !nextParam.startsWith("//") &&
      nextParam !== "/guru/login"
    ) {
      return nextParam;
    }
    return "/guru";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setErrorMessage(
          json.error?.message ?? "Gagal masuk. Periksa kembali email dan kata sandi."
        );
        return;
      }

      router.replace(getSafeNextPath());
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server autentikasi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--surface-canvas)] px-4 py-10 text-[var(--text-primary)]">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between text-xs">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Beranda Aplikasi
          </Link>
          <Link
            href="/akses-siswa"
            className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 font-semibold text-[var(--brand-primary)] hover:bg-[var(--brand-soft)]"
          >
            Portal Siswa
          </Link>
        </div>

        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                Masuk Panel Guru BK
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                SMP Negeri 3 Cibungbulang • Terintegrasi Netri SMS
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold">Email Akun Sekolah / Guru BK</span>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="guru@smpn3cibungbulang.sch.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[46px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 text-sm outline-none focus:border-[var(--brand-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold">Kata Sandi</span>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] pl-3.5 pr-11 text-sm outline-none focus:border-[var(--brand-primary)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
                  className="absolute right-2 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </label>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              <LockKeyhole className="h-4 w-4" />
              {submitting ? "Memeriksa Kredensial..." : "Masuk ke Dasbor BK"}
            </button>
          </form>

          {dataMode === "mock" ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5 text-xs text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                Mode Demo Lokal (`BK_DATA_MODE=mock`)
              </p>
              <p className="mt-1">
                Email:{" "}
                <code className="font-semibold text-[var(--brand-primary)]">
                  guru@smpn3cibungbulang.sch.id
                </code>{" "}
                • Sandi: <code className="font-semibold">gurubk2026</code>
              </p>
            </div>
          ) : (
            <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
              Gunakan akun Guru / Administrator yang sudah terhubung dengan Netri SMS
              pada Supabase Auth. Catatan konseling dienkripsi otomatis dengan AES-256-GCM.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
