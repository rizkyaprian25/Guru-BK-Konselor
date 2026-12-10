import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { getNetriAdapter } from "@/core/data/netri-adapter";

// Gerbang Resmi Layanan Bimbingan & Konseling SMP Negeri 3 Cibungbulang (Tema Terang Bersih)
export default async function HomePage() {
  const adapter = getNetriAdapter();
  const overview = await adapter.getSchoolOverview();

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--surface-canvas)] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img
              src="/logos/logo-kab-bogor.webp"
              alt="Logo Pemerintah Kabupaten Bogor"
              className="h-10 w-10 object-contain"
            />
            <img
              src="/logos/logo-smpn3-cibungbulang.webp"
              alt="Logo SMP Negeri 3 Cibungbulang"
              className="h-10 w-10 object-contain"
            />
            <div className="pl-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                Dinas Pendidikan Kabupaten Bogor
              </div>
              <div className="text-sm font-extrabold text-slate-900 sm:text-base">
                {overview.school.name}
              </div>
            </div>
          </div>

          <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 sm:inline-flex">
            Tahun Ajaran {overview.school.activeAcademicYear} • {overview.school.activeSemester}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[var(--brand-primary)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Portal Bimbingan &amp; Konseling Resmi Sekolah
          </div>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Pendampingan Belajar, Karier, dan Karakter Peserta Didik
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Layanan terpadu Guru Bimbingan dan Konseling SMP Negeri 3 Cibungbulang
            yang terhubung langsung dengan data rombongan belajar dan absensi
            Netri SMS.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Link
              href="/guru"
              className="group flex flex-col justify-between rounded-2xl border border-[var(--brand-primary)] bg-[var(--brand-primary)] p-6 text-white shadow-sm hover:-translate-y-0.5 hover:bg-[var(--brand-primary-hover)]"
            >
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                  <UserCheck className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold">Panel Guru BK</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-blue-100">
                  Kelola asesmen IMU-PD, Program BK, Prota/Prosem, RPL 3 kurikulum,
                  jurnal harian, serta surat pembinaan berkop resmi sekolah.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold">
                Masuk Panel Guru BK
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>

            <Link
              href="/akses-siswa"
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-slate-900 hover:-translate-y-0.5 hover:border-[var(--brand-primary)] hover:bg-white"
            >
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-[var(--brand-primary)]">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold">Portal Siswa SMP</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Masuk menggunakan Kelas dan NIS untuk mengisi angket kebutuhan, tes
                  minat bakat SMA/SMK, sosiometri kelas, atau mengajukan konseling.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-primary)]">
                Buka Portal Siswa
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </div>
        </section>

        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">
              Peserta Didik Aktif (Kelas VII–IX)
            </div>
            <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
              {overview.totalStudents} Siswa
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Tersebar di {overview.classes.length} rombongan belajar
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Pantauan Kehadiran Netri
            </div>
            <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
              {overview.attendanceAlerts.length} Siswa
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Terdeteksi perlu pendampingan kehadiran
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <ClipboardCheck className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              Penilaian Pelayanan BK
            </div>
            <div className="mt-1.5 text-sm font-bold text-slate-900">
              Umpan Balik Orang Tua, Siswa &amp; Guru
            </div>
            <Link
              href="/form-penilaian"
              className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Isi Angket Kepuasan Layanan
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        {overview.school.name} • {overview.school.address}
      </footer>
    </div>
  );
}
