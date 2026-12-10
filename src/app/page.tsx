import Link from "next/link";
import {
  ArrowRight,
  GraduationCap,
  ShieldCheck,
  UserCheck,
  AlertTriangle,
  Wifi,
} from "lucide-react";
import { getNetriAdapter } from "@/core/data/netri-adapter";

// Halaman gerbang masuk utama: memisahkan Panel Guru BK (/guru) dan Portal Siswa (/akses-siswa)
export default async function HomePage() {
  const adapter = getNetriAdapter();
  const overview = await adapter.getSchoolOverview();

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-primary)]">
            <Wifi className="h-3.5 w-3.5" />
            Sinkron Netri SMS ({adapter.mode.toUpperCase()}) • PWA Offline-Ready
          </span>
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {overview.school.name} • {overview.school.activeAcademicYear}
          </span>
        </div>

        <section className="mt-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--brand-primary)]">
            Layanan Bimbingan &amp; Konseling SMP
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Guru BK Konselor Terintegrasi Netri
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Satu ruang kerja praktis untuk asesmen IMU-PD, penyusunan Program BK dan RPL tiga
            kurikulum, pencatatan konseling terenkripsi, hingga penerbitan surat pembinaan siswa
            berkop sekolah tanpa input ulang data siswa.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Link
              href="/guru"
              className="group flex flex-col justify-between rounded-2xl border-2 border-[var(--brand-primary)] bg-[var(--brand-primary)] p-6 text-white transition-transform hover:-translate-y-0.5"
            >
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                  <UserCheck className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold">Masuk Panel Guru BK</h2>
                <p className="mt-1.5 text-sm text-teal-50/90">
                  Dasbor, Radar Absensi Netri, Program BK, RPL (POPBK/DL/KBC), Jurnal, dan
                  Surat Peringatan / Panggilan Orang Tua.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold">
                Buka Dasbor Guru
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>

            <Link
              href="/akses-siswa"
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-6 transition-colors hover:border-[var(--brand-primary)]"
            >
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold">Portal Akses Siswa SMP</h2>
                <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                  Verifikasi cepat memakai NIS/NISN dan Tanggal Lahir untuk mengisi kuesioner
                  IMU-PD atau mengajukan jadwal konseling.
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
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
            <div className="text-xs text-[var(--text-secondary)]">Siswa &amp; Rombel Netri</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {overview.totalStudents} Siswa / {overview.classes.length} Kelas
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Radar Absensi Netri
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {overview.attendanceAlerts.length} Siswa Perlu Tindak Lanjut
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              Arsitektur Free-Tier
            </div>
            <div className="mt-1 text-sm font-semibold">
              0 File PDF di Storage • Enkripsi AES-256-GCM
            </div>
          </div>
        </section>
      </div>

      <footer className="mt-10 border-t border-[var(--border-subtle)] pt-4 text-center text-xs text-[var(--text-secondary)]">
        Guru BK Konselor PWA • Dirancang khusus untuk SMP dengan integrasi School Management System Netri
      </footer>
    </main>
  );
}
