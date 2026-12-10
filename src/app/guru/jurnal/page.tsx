"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Calendar, Check, Edit3, Plus, Trash2, X } from "lucide-react";
import type { NetriClass, PaperSize } from "@/contracts";
import type { StoredDailyJournal } from "@/core/data/bk-store";
import { enqueueOfflineMutation } from "@/core/offline/idb-queue";
import { cachedFetchJson } from "@/core/offline/client-cache";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import { formatJournalTargetLabel } from "@/core/domain/journal-target";
import { PaperPreview } from "@/components/documents/paper-preview";
import {
  exportDocumentToDocx,
  type PaperOrientation,
} from "@/core/documents/docx-exporter";
import {
  JournalTargetPicker,
  type JournalTargetPrefill,
} from "@/components/ui/journal-target-picker";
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

interface CounselingPrefillStorage {
  studentId?: string;
  studentName?: string;
  classId?: string;
  className?: string;
  activityDate?: string;
  serviceActivity?: string;
  descriptionText?: string;
  achievedOutcome?: string;
}

export default function JurnalBkPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [journals, setJournals] = useState<StoredDailyJournal[]>([]);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );

  // State form catatan jurnal harian (tambah maupun edit)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activityDate, setActivityDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [semester, setSemester] = useState<"GANJIL" | "GENAP">("GANJIL");
  const [targetSubject, setTargetSubject] = useState("");
  const [targetPrefill, setTargetPrefill] = useState<JournalTargetPrefill | null>(null);
  const [prefillBannerName, setPrefillBannerName] = useState<string | null>(null);
  const [pickerResetCount, setPickerResetCount] = useState(0);
  const [serviceActivity, setServiceActivity] = useState("Konseling Individual");
  const [descriptionText, setDescriptionText] = useState("");
  const [achievedOutcome, setAchievedOutcome] = useState("");
  const [saving, setSaving] = useState(false);

  // State konfirmasi hapus aman inline pada daftar entri
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [jRes, sJson, ovJson] = await Promise.all([
        fetch("/api/v1/journals"),
        cachedFetchJson<{ success: boolean; data?: SchoolSettingsBundle }>(
          "/api/v1/school"
        ),
        cachedFetchJson<{ success: boolean; data?: { classes: NetriClass[] } }>(
          "/api/v1/netri/overview"
        ),
      ]);
      const jJson = await jRes.json();
      if (!jJson.success) {
        throw new Error(jJson.error?.message || "Gagal memuat jurnal.");
      }
      setJournals(jJson.data ?? []);
      if (sJson.success && sJson.data) {
        setSchoolMeta(buildDocumentMeta(sJson.data));
      }
      if (ovJson.success && ovJson.data?.classes) {
        setClasses(ovJson.data.classes);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat jurnal.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();

    // Baca handoff sekali pakai dari pintasan "Catat ke Jurnal" di Ajuan Konseling (tanpa lewat URL)
    if (typeof window !== "undefined") {
      const raw = sessionStorage.getItem("bk_journal_prefill");
      if (raw) {
        sessionStorage.removeItem("bk_journal_prefill");
        try {
          const parsed = JSON.parse(raw) as CounselingPrefillStorage;
          if (parsed.activityDate) setActivityDate(parsed.activityDate);
          if (parsed.serviceActivity) setServiceActivity(parsed.serviceActivity);
          if (parsed.descriptionText) setDescriptionText(parsed.descriptionText);
          if (parsed.achievedOutcome) setAchievedOutcome(parsed.achievedOutcome);
          if (parsed.className && parsed.studentName) {
            setTargetSubject(
              formatJournalTargetLabel({
                mode: "students",
                className: parsed.className,
                studentNames: [parsed.studentName],
              })
            );
            setTargetPrefill({
              classId: parsed.classId,
              className: parsed.className,
              studentId: parsed.studentId,
              studentName: parsed.studentName,
            });
            setPrefillBannerName(`${parsed.studentName} (${parsed.className})`);
          }
        } catch {
          // Abaikan data sessionStorage rusak
        }
      }
    }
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

  function resetForm() {
    setEditingId(null);
    setTargetSubject("");
    setTargetPrefill(null);
    setPrefillBannerName(null);
    setDescriptionText("");
    setAchievedOutcome("");
    setPickerResetCount((n) => n + 1);
  }

  function handleStartEdit(j: StoredDailyJournal) {
    setConfirmDeleteId(null);
    setPrefillBannerName(null);
    setEditingId(j.id);
    setActivityDate(j.activityDate);
    setSemester(j.semester);
    setTargetPrefill(null);
    setPickerResetCount((n) => n + 1);
    setTargetSubject(j.targetSubject);
    setServiceActivity(j.serviceActivity);
    setDescriptionText(j.descriptionText);
    setAchievedOutcome(j.achievedOutcome);
    if (typeof window !== "undefined") {
      document.getElementById("form-jurnal-bk")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/journals?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal menghapus entri jurnal.");
      }
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      toast.success("Catatan jurnal harian berhasil dihapus.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus jurnal.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!targetSubject.trim() || targetSubject.trim().length < 2) {
      toast.error(
        "Silakan pilih kelas & sasaran layanan (sekelas atau siswa) terlebih dahulu."
      );
      return;
    }

    setSaving(true);

    if (editingId) {
      try {
        const res = await fetch("/api/v1/journals", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingId,
            activityDate,
            semester,
            targetSubject: targetSubject.trim(),
            serviceActivity,
            descriptionText: descriptionText.trim(),
            achievedOutcome: achievedOutcome.trim(),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error?.message || "Gagal memperbarui entri jurnal.");
        }
        resetForm();
        toast.success("Perubahan entri jurnal harian berhasil disimpan.");
        await loadAll();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Gagal menyimpan perubahan.");
      } finally {
        setSaving(false);
      }
      return;
    }

    const idempotencyKey = crypto.randomUUID();
    const payload = {
      academicYear: "2026/2027",
      semester,
      activityDate,
      targetSubject: targetSubject.trim(),
      serviceActivity,
      descriptionText: descriptionText.trim(),
      achievedOutcome: achievedOutcome.trim(),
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
      resetForm();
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

  async function handleExportDocx(
    paperSize?: PaperSize,
    cityAndDate?: string,
    orientation?: PaperOrientation
  ) {
    if (!schoolMeta) return;
    const periodLabel =
      selectedMonth === "ALL" ? "Seluruh Periode" : formatMonthLabel(selectedMonth);
    await exportDocumentToDocx({
      filename: `Jurnal_Harian_BK_${selectedMonth}`,
      paperSize: paperSize ?? schoolMeta.printSettings.paperSize,
      orientation: orientation ?? "portrait",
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
      blocks: [
        {
          type: "paragraph",
          body: `Rekapitulasi pelaksanaan layanan Bimbingan dan Konseling di SMP Negeri 3 Cibungbulang sebagai dokumentasi resmi kinerja Guru BK.`,
        },
        {
          type: "table",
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
          keepTogether: false,
        },
      ],
      signature: {
        principalTitle: schoolMeta.signature.principalTitle,
        principalName: schoolMeta.signature.principalName,
        principalNip: schoolMeta.signature.principalNip,
        cityAndDate:
          cityAndDate ||
          `${schoolMeta.signature.cityName}, ${formatIndonesianDate(new Date().toISOString())}`,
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
        description="Pencatatan aktivitas layanan bimbingan dan konseling harian dengan pemilih siswa/kelas Netri SMS, filter bulanan, serta cetak laporan resmi."
        badge={`Bulan Ini: ${currentMonthCount} Layanan`}
        guide={{
          title: "Panduan Pengisian Jurnal Harian",
          steps: [
            "Pada Sasaran Layanan, pilih Kelas (7A–9G) terlebih dahulu lalu pilih Sekaligus Sekelas atau siswa tertentu di kelas tersebut.",
            "Isi tanggal, jenis layanan, uraian kegiatan, dan hasil yang dicapai lalu klik Simpan Jurnal.",
            "Gunakan daftar Kelola Entri Jurnal di bawah untuk menyunting atau menghapus catatan, dan gunakan Rekap & Cetak untuk PDF atau Word.",
          ],
        }}
      />

      {loading && <LoadingSkeleton rows={3} />}
      {!loading && error && <ErrorState message={error} onRetry={loadAll} />}

      {!loading && !error && (
        <div className="space-y-6">
          {/* Form Catat / Edit Jurnal Lebar Penuh (Atas) */}
          <form
            id="form-jurnal-bk"
            onSubmit={handleSubmit}
            className="w-full space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 sm:p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <BookOpen className="h-4 w-4 text-[var(--brand-primary)]" />
                <h2 className="text-base font-bold text-slate-900">
                  {editingId ? "Edit Entri Jurnal Harian" : "Tambah Entri Jurnal Harian"}
                </h2>
                {editingId && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    Mode Edit
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <X className="h-4 w-4" />
                    Batal Edit
                  </button>
                )}
                <a
                  href="#arsip-jurnal-bk"
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-[var(--brand-primary)] hover:bg-blue-50"
                >
                  Rekap &amp; Cetak ({filteredJournals.length}) ↓
                </a>
              </div>
            </div>

            {prefillBannerName && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm text-emerald-900">
                <span>
                  Diisi dari sesi konseling selesai: <strong>{prefillBannerName}</strong>.
                  Periksa rincian di bawah lalu klik <strong>Simpan Jurnal</strong>.
                </span>
                <button
                  type="button"
                  onClick={() => setPrefillBannerName(null)}
                  aria-label="Tutup pemberitahuan"
                  className="text-emerald-700 hover:text-emerald-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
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

            <div className="grid gap-4 md:grid-cols-2 md:items-start">
              <JournalTargetPicker
                classes={classes}
                value={targetSubject}
                onChange={setTargetSubject}
                resetSignal={pickerResetCount}
                prefill={targetPrefill}
              />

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
            </div>

            <div className="grid gap-4 md:grid-cols-2">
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
                  rows={3}
                  required
                  value={achievedOutcome}
                  onChange={(e) => setAchievedOutcome(e.target.value)}
                  placeholder="Contoh: Siswa berkomitmen mengatur jadwal belajar sore hari..."
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                />
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-6 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                {editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {saving
                  ? "Menyimpan..."
                  : editingId
                    ? "Simpan Perubahan"
                    : "Simpan Jurnal"}
              </button>
            </div>
          </form>

          {/* Filter, Daftar Kelola Entri (Edit / Hapus) & Pratinjau Cetak (Bawah) */}
          <section id="arsip-jurnal-bk" className="min-w-0 space-y-4">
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
              <span className="rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-bold text-blue-800">
                Ditampilkan: {filteredJournals.length} Catatan
              </span>
            </div>

            {filteredJournals.length === 0 ? (
              <EmptyState
                title="Belum ada entri jurnal pada periode ini"
                description="Tambahkan entri jurnal layanan BK melalui formulir di atas atau ubah filter bulan."
              />
            ) : (
              <>
                {/* Daftar Kelola Entri Jurnal (Edit / Hapus) */}
                <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-white p-4 sm:p-5 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      Kelola Entri Jurnal ({filteredJournals.length})
                    </h3>
                    <span className="text-xs text-slate-500">
                      Edit atau hapus catatan sebelum mengunduh rekap cetak di bawah.
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {filteredJournals.map((j) => {
                      const isConfirming = confirmDeleteId === j.id;
                      const isDeleting = deletingId === j.id;
                      return (
                        <div key={j.id} className="py-3 first:pt-1 last:pb-1">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-sm">
                                <span className="font-bold text-slate-900">
                                  {j.targetSubject}
                                </span>
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                  {j.serviceActivity}
                                </span>
                                <span className="text-xs text-slate-500">
                                  {formatIndonesianDate(j.activityDate)}
                                </span>
                              </div>
                              <p className="text-sm text-slate-700">{j.descriptionText}</p>
                              <p className="text-xs text-slate-500">
                                <strong>Hasil:</strong> {j.achievedOutcome}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleStartEdit(j)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() =>
                                  setConfirmDeleteId(isConfirming ? null : j.id)
                                }
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Hapus
                              </button>
                            </div>
                          </div>

                          {isConfirming && (
                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-950">
                              <span>
                                Hapus entri jurnal <strong>{j.targetSubject}</strong> (
                                {formatIndonesianDate(j.activityDate)})?
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-700"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleDelete(j.id)}
                                  className="min-h-[36px] rounded-lg bg-rose-600 px-3 font-semibold text-white hover:bg-rose-700"
                                >
                                  {isDeleting ? "Menghapus..." : "Ya, Hapus"}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Pratinjau Cetak Kertas Resmi */}
                {schoolMeta && (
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
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
