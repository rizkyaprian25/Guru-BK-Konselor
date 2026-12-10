"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Calendar, Plus } from "lucide-react";
import type { StoredDailyJournal } from "@/core/data/bk-store";
import { enqueueOfflineMutation } from "@/core/offline/idb-queue";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast-provider";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  OfflineStatusBanner,
} from "@/components/ui/screen-states";

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  if (!y || !m) return ym;
  const date = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(date.getTime())) return ym;
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export default function JurnalBkPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [journals, setJournals] = useState<StoredDailyJournal[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );

  // State form catatan jurnal harian
  const [activityDate, setActivityDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [semester, setSemester] = useState<"GANJIL" | "GENAP">("GANJIL");
  const [targetSubject, setTargetSubject] = useState("");
  const [serviceActivity, setServiceActivity] = useState("Konseling Individual");
  const [descriptionText, setDescriptionText] = useState("");
  const [achievedOutcome, setAchievedOutcome] = useState("");
  const [saving, setSaving] = useState(false);
  const [mobilePane, setMobilePane] = useState<"form" | "preview">("form");

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [jRes, sRes] = await Promise.all([
        fetch("/api/v1/journals"),
        fetch("/api/v1/school"),
      ]);
      const [jJson, sJson] = await Promise.all([jRes.json(), sRes.json()]);
      if (!jJson.success) {
        throw new Error(jJson.error?.message || "Gagal memuat jurnal.");
      }
      setJournals(jJson.data ?? []);
      if (sJson.success) {
        setSchoolMeta(buildDocumentMeta(sJson.data as SchoolSettingsBundle));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat jurnal.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const currentYearMonth = new Date().toISOString().slice(0, 7);

  const monthOptions = useMemo(() => {
    const set = new Set<string>([currentYearMonth]);
    for (const j of journals) {
      if (j.activityDate.length >= 7) {
        set.add(j.activityDate.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [journals, currentYearMonth]);

  const filteredJournals = useMemo(() => {
    const list =
      selectedMonth === "ALL"
        ? journals
        : journals.filter((j) => j.activityDate.startsWith(selectedMonth));
    return [...list].sort((a, b) => b.activityDate.localeCompare(a.activityDate));
  }, [journals, selectedMonth]);

  const currentMonthCount = useMemo(
    () => journals.filter((j) => j.activityDate.startsWith(currentYearMonth)).length,
    [journals, currentYearMonth]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const idempotencyKey = crypto.randomUUID();
    const payload = {
      academicYear: "2026/2027",
      semester,
      activityDate,
      targetSubject,
      serviceActivity,
      descriptionText,
      achievedOutcome,
      idempotencyKey,
    };

    try {
      const res = await fetch("/api/v1/journals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message || "Gagal menyimpan jurnal.");
      }
      setTargetSubject("");
      setDescriptionText("");
      setAchievedOutcome("");
      toast.success("Catatan jurnal harian BK berhasil disimpan.");
      await loadAll();
    } catch (err) {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueueOfflineMutation({
          endpoint: "/api/v1/journals",
          method: "POST",
          payload,
          idempotencyKey,
        });
        toast.info("Sedang offline: catatan jurnal masuk antrean sinkronisasi lokal.");
      } else {
        toast.error(err instanceof Error ? err.message : "Gagal menyimpan jurnal.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleExportDocx() {
    if (!schoolMeta) return;
    const periodLabel =
      selectedMonth === "ALL" ? "Seluruh Periode" : formatMonthLabel(selectedMonth);
    await exportDocumentToDocx({
      filename: `Jurnal_Harian_BK_${selectedMonth}`,
      paperSize: schoolMeta.printSettings.paperSize,
      kop: {
        agencyLine1: schoolMeta.kop.agencyLine1,
        agencyLine2: schoolMeta.kop.agencyLine2,
        schoolName: schoolMeta.kop.schoolName,
        schoolAddress: schoolMeta.kop.addressLine,
        schoolContact: schoolMeta.kop.contactLine,
        agencyLogoDataUri: schoolMeta.kop.agencyLogoDataUri,
        schoolLogoDataUri: schoolMeta.kop.schoolLogoDataUri,
      },
      documentTitle: "JURNAL HARIAN PELAKSANAAN LAYANAN BK",
      documentSubtitle: `Periode: ${periodLabel} • Pelaksana: ${schoolMeta.signature.counselorName}`,
      paragraphs: [
        {
          body: `Rekapitulasi pelaksanaan layanan Bimbingan dan Konseling di SMP Negeri 3 Cibungbulang sebagai dokumentasi resmi kinerja Guru BK.`,
        },
      ],
      table: {
        headers: [
          "No",
          "Hari / Tanggal",
          "Sasaran / Kelas",
          "Jenis Layanan",
          "Uraian Kegiatan",
          "Hasil yang Dicapai",
        ],
        rows: filteredJournals.map((j, idx) => [
          String(idx + 1),
          formatIndonesianDate(j.activityDate),
          j.targetSubject,
          j.serviceActivity,
          j.descriptionText,
          j.achievedOutcome,
        ]),
      },
      signature: {
        principalTitle: schoolMeta.signature.principalTitle,
        principalName: schoolMeta.signature.principalName,
        principalNip: schoolMeta.signature.principalNip,
        cityAndDate: `${schoolMeta.signature.cityName}, ${formatIndonesianDate(
          new Date().toISOString()
        )}`,
        counselorTitle: schoolMeta.signature.counselorTitle,
        counselorName: schoolMeta.signature.counselorName,
        counselorIdLabel: schoolMeta.signature.counselorIdLabel,
        counselorNip: schoolMeta.signature.counselorNip,
      },
    });
    toast.success("Berkas Jurnal Harian .docx berhasil diunduh.");
  }

  return (
    <div className="space-y-6">
      <OfflineStatusBanner />

      <PageHeader
        title="Jurnal Harian Layanan BK"
        description="Pencatatan aktivitas layanan bimbingan dan konseling harian dengan filter bulanan dan cetak laporan resmi."
        badge={`Bulan Ini: ${currentMonthCount} Layanan`}
        guide={{
          title: "Panduan Pengisian Jurnal Harian",
          steps: [
            "Isi tanggal pelaksanaan, semester, sasaran layanan, serta uraian singkat hasil yang dicapai.",
            "Klik Simpan Jurnal untuk memasukkan entri ke rekap bulanan.",
            "Gunakan Filter Bulan di sebelah kanan untuk mencetak laporan bulanan dalam format PDF atau Word.",
          ],
        }}
      />

      {loading && <LoadingSkeleton rows={3} />}
      {!loading && error && <ErrorState message={error} onRetry={loadAll} />}

      {!loading && !error && (
        <div className="space-y-4">
          <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 xl:hidden">
            <button
              type="button"
              onClick={() => setMobilePane("form")}
              className={`min-h-[44px] flex-1 rounded-xl text-sm font-semibold ${
                mobilePane === "form" ? "bg-[var(--brand-primary)] text-white" : "text-slate-600"
              }`}
            >
              1. Isi Formulir
            </button>
            <button
              type="button"
              onClick={() => setMobilePane("preview")}
              className={`min-h-[44px] flex-1 rounded-xl text-sm font-semibold ${
                mobilePane === "preview" ? "bg-[var(--brand-primary)] text-white" : "text-slate-600"
              }`}
            >
              2. Pratinjau &amp; Cetak
            </button>
          </div>

          <div className="grid gap-6 xl:grid-cols-12">
            {/* Form Catat Jurnal */}
            <form
              onSubmit={handleSubmit}
              className={`min-w-0 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-xs xl:col-span-5 ${
                mobilePane === "form" ? "block" : "hidden xl:block"
              }`}
            >
              <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                <BookOpen className="h-4 w-4 text-[var(--brand-primary)]" />
                <h2 className="text-base font-bold text-slate-900">
                  Tambah Entri Jurnal Harian
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Tanggal Pelaksanaan</span>
                  <input
                    type="date"
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                    required
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Semester</span>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value as "GANJIL" | "GENAP")}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                  >
                    <option value="GANJIL">Semester Ganjil</option>
                    <option value="GENAP">Semester Genap</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">
                  Sasaran Layanan (Nama Siswa / Kelas)
                </span>
                <input
                  value={targetSubject}
                  onChange={(e) => setTargetSubject(e.target.value)}
                  required
                  placeholder="Contoh: Kelas 7A (40 Siswa)"
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">
                  Jenis Layanan / Kegiatan BK
                </span>
                <select
                  value={serviceActivity}
                  onChange={(e) => setServiceActivity(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                >
                  <option value="Bimbingan Klasikal">Bimbingan Klasikal</option>
                  <option value="Bimbingan Kelompok">Bimbingan Kelompok</option>
                  <option value="Konseling Individual">Konseling Individual</option>
                  <option value="Konseling Kelompok">Konseling Kelompok</option>
                  <option value="Konsultasi Orang Tua / Wali">
                    Konsultasi Orang Tua / Wali
                  </option>
                  <option value="Kunjungan Rumah (Home Visit)">
                    Kunjungan Rumah (Home Visit)
                  </option>
                  <option value="Kolaborasi Wali Kelas">Kolaborasi Wali Kelas</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">
                  Uraian Kegiatan &amp; Materi Pembinaan
                </span>
                <textarea
                  rows={3}
                  required
                  value={descriptionText}
                  onChange={(e) => setDescriptionText(e.target.value)}
                  placeholder="Contoh: Pendampingan diskusi kelompok tentang etika bergaul..."
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">
                  Hasil yang Dicapai &amp; Tindak Lanjut
                </span>
                <textarea
                  rows={2}
                  required
                  value={achievedOutcome}
                  onChange={(e) => setAchievedOutcome(e.target.value)}
                  placeholder="Contoh: Siswa berkomitmen mengatur jadwal belajar sore hari..."
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                />
              </label>

              <button
                type="submit"
                disabled={saving}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan Jurnal"}
              </button>
            </form>

            {/* Filter & Pratinjau Cetak */}
            <div
              className={`min-w-0 space-y-4 xl:col-span-7 ${
                mobilePane === "preview" ? "block" : "hidden xl:block"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[var(--brand-primary)]" />
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <span>Filter Bulan:</span>
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50 px-3 text-sm font-bold text-slate-900"
                    >
                      <option value="ALL">Semua Bulan ({journals.length})</option>
                      {monthOptions.map((ym) => (
                        <option key={ym} value={ym}>
                          {formatMonthLabel(ym)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
                  Ditampilkan: {filteredJournals.length} Catatan
                </span>
              </div>

            {filteredJournals.length === 0 ? (
              <EmptyState
                title="Belum ada entri jurnal pada periode ini"
                description="Tambahkan entri jurnal layanan BK melalui formulir di samping atau ubah filter bulan."
              />
            ) : (
              schoolMeta && (
                <PaperPreview
                  title="JURNAL HARIAN PELAKSANAAN LAYANAN BK"
                  subtitle={`Periode: ${
                    selectedMonth === "ALL"
                      ? "Seluruh Periode"
                      : formatMonthLabel(selectedMonth)
                  } • Pelaksana: ${schoolMeta.signature.counselorName}`}
                  kop={schoolMeta.kop}
                  signature={schoolMeta.signature}
                  initialPaperSize={schoolMeta.printSettings.paperSize}
                  onExportDocx={handleExportDocx}
                >
                  <table className="w-full border-collapse border border-black text-left text-[11px]">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-black px-2 py-1 text-center">No</th>
                        <th className="border border-black px-2 py-1">Hari / Tanggal</th>
                        <th className="border border-black px-2 py-1">Sasaran</th>
                        <th className="border border-black px-2 py-1">Jenis Layanan</th>
                        <th className="border border-black px-2 py-1">Uraian &amp; Hasil</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredJournals.map((j, idx) => (
                        <tr key={j.id}>
                          <td className="border border-black px-2 py-1.5 text-center align-top">
                            {idx + 1}
                          </td>
                          <td className="border border-black px-2 py-1.5 align-top whitespace-nowrap">
                            {formatIndonesianDate(j.activityDate)}
                          </td>
                          <td className="border border-black px-2 py-1.5 align-top font-semibold">
                            {j.targetSubject}
                          </td>
                          <td className="border border-black px-2 py-1.5 align-top">
                            {j.serviceActivity}
                          </td>
                          <td className="border border-black px-2 py-1.5 align-top space-y-1">
                            <p>{j.descriptionText}</p>
                            <p className="italic text-slate-700">
                              Hasil: {j.achievedOutcome}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </PaperPreview>
              )
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
