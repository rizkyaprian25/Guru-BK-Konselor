"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { invalidateClientCache } from "@/core/offline/client-cache";

// Halaman Autentikasi Guru BK SMP Negeri 3 Cibungbulang (Split Editorial Terang)
export default function GuruLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dataMode, setDataMode] = useState<"mock" | "supabase" | null>(null);

  useEffect(() => {
    fetch("/api/v1/auth/me", { cache: "no-store" })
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
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setErrorMessage(
          json.error?.message ?? "Gagal masuk. Periksa kembali username dan kata sandi Anda."
        );
        return;
      }

      invalidateClientCache();
      window.dispatchEvent(new Event("bk-auth-changed"));
      router.replace(getSafeNextPath());
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server autentikasi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--surface-canvas)] text-slate-900">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[var(--brand-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </Link>
        <Link
          href="/akses-siswa"
          className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[var(--brand-primary)] shadow-xs hover:bg-[var(--brand-soft)]"
        >
          Portal Siswa
        </Link>
      </div>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-6 sm:px-6">
        <div className="grid w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
          {/* Panel Kiri: Identitas Resmi Sekolah */}
          <section className="flex flex-col justify-between border-b border-slate-200 bg-slate-50/80 p-6 sm:p-10 lg:col-span-6 lg:border-r lg:border-b-0">
            <div>
              <div className="flex items-center gap-3">
                <img
                  src="/logos/logo-kab-bogor.webp"
                  alt="Logo Pemerintah Kabupaten Bogor"
                  className="h-12 w-12 object-contain"
                />
                <img
                  src="/logos/logo-smpn3-cibungbulang.webp"
                  alt="Logo SMP Negeri 3 Cibungbulang"
                  className="h-12 w-12 object-contain"
                />
                <div className="pl-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                    Dinas Pendidikan Kab. Bogor
                  </div>
                  <div className="text-base font-extrabold text-slate-900">
                    SMP Negeri 3 Cibungbulang
                  </div>
                </div>
              </div>

              <h1 className="mt-8 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Portal Kerja Guru Bimbingan &amp; Konseling
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Terhubung langsung dengan basis data Netri SMS untuk pendampingan
                peserta didik kelas VII, VIII, dan IX secara tertib dan terjaga
                kerahasiaannya.
              </p>
            </div>

            <ul className="mt-8 space-y-3 text-sm font-medium text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                Masuk memakai akun resmi sekolah Anda
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                Dokumen Program BK, RPL, dan Surat Dinas ber-Kop Resmi
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                Catatan konseling dan kronologi siswa tersimpan rahasia oleh sekolah
              </li>
            </ul>
          </section>

          {/* Panel Kanan: Form Login */}
          <section className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Masuk Akun Guru BK</h2>
                <p className="text-sm text-slate-600">
                  Khusus Ibu Nika Musrifah, S.Pd &amp; Administrator Sekolah
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-800">
                  Username / NIP
                </span>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="Contoh: nika.musrifah"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:ring-4 focus:ring-[var(--brand-ring)]"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-800">Kata Sandi</span>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-11 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:ring-4 focus:ring-[var(--brand-ring)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
                    className="absolute right-1.5 flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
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
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                <LockKeyhole className="h-4 w-4" />
                {submitting ? "Memeriksa Akun..." : "Masuk Panel Guru"}
              </button>
            </form>

            {dataMode === "mock" ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5 text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Mode Uji Lokal:</span>{" "}
                Username <span className="font-semibold text-[var(--brand-primary)]">nika.musrifah</span> • Sandi{" "}
                <span className="font-semibold">gurubk2026</span>
              </div>
            ) : (
              <div className="mt-5 space-y-1.5 text-sm leading-relaxed text-slate-600">
                <p>
                  Gunakan username dan kata sandi akun Netri sekolah (contoh:{" "}
                  <span className="font-semibold text-slate-800">nika.musrifah</span>).
                </p>
                <p className="text-xs text-slate-500">
                  Lupa kata sandi? Hubungi Operator sekolah untuk mengatur ulang akun Anda.
                </p>
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-slate-500">
        SMP Negeri 3 Cibungbulang • Layanan Bimbingan dan Konseling Terintegrasi Netri SMS
      </footer>
    </div>
  );
}
