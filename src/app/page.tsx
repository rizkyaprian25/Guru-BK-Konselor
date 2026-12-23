import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  ShieldCheck,
  Sparkles,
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
              className="h-11 w-11 object-contain"
            />
            <img
              src="/logos/logo-smpn3-cibungbulang.webp"
              alt="Logo SMP Negeri 3 Cibungbulang"
              className="h-11 w-11 object-contain"
            />
            <div className="pl-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                Dinas Pendidikan Kabupaten Bogor
              </div>
              <div className="text-base font-extrabold text-slate-900">
                {overview.school.name}
              </div>
            </div>
          </div>

          <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 sm:inline-flex">
            Tahun Ajaran {overview.school.activeAcademicYear} • Semester{" "}
            {overview.school.activeSemester}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-[var(--brand-primary)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Portal Bimbingan &amp; Konseling Resmi Sekolah
          </div>

          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Pendampingan Belajar, Karier, dan Karakter Peserta Didik
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
            Layanan terpadu Guru Bimbingan dan Konseling SMP Negeri 3 Cibungbulang yang
            terhubung langsung dengan data kelas, siswa, dan kehadiran sekolah.
          </p>

          {/* Tiga Akses Utama: Panel Guru BK, Portal Siswa SMP & Tes Pemetaan Kelas VII */}
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <Link
              href="/guru"
              className="group flex flex-col justify-between rounded-2xl border border-blue-200 bg-white p-6 shadow-xs hover:-translate-y-0.5 hover:border-[var(--brand-primary)] hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white">
                    <UserCheck className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[var(--brand-primary)]">
                    Khusus Konselor &amp; Admin
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-bold text-slate-900">Panel Guru BK</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Kelola profil siswa, Program BK, Prota/Prosem, RPL 3 kurikulum, jurnal
                  layanan, hingga penerbitan surat resmi berkop sekolah.
                </p>
              </div>
              <span className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-white group-hover:bg-[var(--brand-primary-hover)]">
                Masuk Panel Guru BK
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>

            <Link
              href="/akses-siswa"
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-6 shadow-xs hover:-translate-y-0.5 hover:border-[var(--brand-primary)] hover:bg-white hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-[var(--brand-primary)]">
                    <GraduationCap className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                    Kelas VII, VIII &amp; IX
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-bold text-slate-900">Portal Siswa SMP</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Masuk cukup dengan Kelas dan NIS untuk mengisi angket kebutuhan, tes minat
                  bakat SMA/SMK, sosiometri kelas, atau ajukan jadwal konseling.
                </p>
              </div>
              <span className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--brand-primary)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--brand-primary)] group-hover:bg-blue-50">
                Buka Portal Siswa
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>

            <Link
              href="/tes-pemetaan"
              className="group flex flex-col justify-between rounded-2xl border border-teal-200 bg-teal-50/40 p-6 shadow-xs hover:-translate-y-0.5 hover:border-teal-600 hover:bg-white hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                    <ClipboardCheck className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-semibold text-teal-800">
                    Calon Siswa Baru
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-bold text-slate-900">
                  Tes Pemetaan Kelas VII
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Tes diagnostik Literasi Membaca, Numerik, dan Soal Cerita untuk pemetaan
                  rombel siswa baru menggunakan Kode Akses PPDB.
                </p>
              </div>
              <span className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-teal-600 bg-white px-4 py-2.5 text-sm font-semibold text-teal-700 group-hover:bg-teal-50">
                Mulai Tes Pemetaan
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </div>
        </section>

        {/* Strip Alur Singkat Layanan Terpadu */}
        <section
          aria-label="Alur Kerja Layanan BK"
          className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-extrabold text-[var(--brand-primary)] tabular-nums">
              1
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Siswa Mengisi Mandiri</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Peserta didik mengisi angket IMU-PD, tes minat bakat, dan sosiometri lewat HP.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-extrabold text-[var(--brand-primary)] tabular-nums">
              2
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Pemetaan Otomatis</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Sistem langsung menghitung prioritas layanan per siswa dan kebutuhan per kelas.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-extrabold text-[var(--brand-primary)] tabular-nums">
              3
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Dokumen Siap Cetak</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Program BK, RPL, Surat Dinas, dan Rapor BK langsung terbit ber-Kop resmi sekolah.
              </p>
            </div>
          </div>
        </section>

        {/* Ringkasan Kondisi Sekolah */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Sparkles className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              Peserta Didik Aktif (Kelas VII–IX)
            </div>
            <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
              {overview.totalStudents} Siswa
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Tersebar di {overview.classes.length} rombongan belajar
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Pantauan Kehadiran Sekolah
            </div>
            <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
              {overview.attendanceAlerts.length} Siswa
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Terdeteksi perlu pendampingan kehadiran
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <ClipboardCheck
                  className="h-4 w-4 text-[var(--brand-primary)]"
                  aria-hidden="true"
                />
                Penilaian Pelayanan BK
              </div>
              <div className="mt-2 text-sm font-bold text-slate-900">
                Umpan Balik Orang Tua, Siswa &amp; Guru
              </div>
            </div>
            <Link
              href="/form-penilaian"
              className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)] hover:underline"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Isi Angket Kepuasan
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        {overview.school.name} • {overview.school.address}
      </footer>
    </div>
  );
}
