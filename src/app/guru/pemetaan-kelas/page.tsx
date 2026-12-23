"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Save,
  Shuffle,
  Trash2,
} from "lucide-react";
import type {
  PaperSize,
  PlacementCategory,
  PlacementClassSummary,
  PlacementDifficulty,
  PlacementOptionKey,
  PlacementQuestion,
  PlacementSettings,
  PlacementStrategy,
  PlacementSubmission,
} from "@/contracts";
import { cachedFetchJson } from "@/core/offline/client-cache";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import { exportDocumentToDocx, type PaperOrientation } from "@/core/documents/docx-exporter";
import {
  buildPlacementCsv,
  formatReadinessLabel,
  generateClassNames,
} from "@/core/domain/placement-engine";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

const CATEGORY_LABELS: Record<PlacementCategory, string> = {
  literasi_baca: "Literasi Baca",
  numerik: "Numerik",
  soal_cerita: "Soal Cerita",
};

const READINESS_BADGE: Record<PlacementSubmission["readinessLevel"], string> = {
  mahir: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cakap: "bg-blue-50 text-blue-700 border-blue-200",
  perlu_pendampingan: "bg-rose-50 text-rose-700 border-rose-200",
};

// Panel Guru BK: Pemetaan Kelas Siswa Baru (Literasi Baca, Numerik, Soal Cerita + 3 Output Dokumen)
export default function GuruPemetaanKelasPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"hasil" | "pemetaan" | "bank">("hasil");

  const [settings, setSettings] = useState<PlacementSettings>({
    isOpen: true,
    accessCode: "PPDB2026",
    durationMinutes: 30,
    academicYear: "2026/2027",
    targetClassCount: 8,
    strategy: "heterogen",
  });
  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [submissions, setSubmissions] = useState<PlacementSubmission[]>([]);
  const [classSummaries, setClassSummaries] = useState<PlacementClassSummary[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);

  const [searchText, setSearchText] = useState("");
  const [readinessFilter, setReadinessFilter] = useState<
    "all" | PlacementSubmission["readinessLevel"]
  >("all");
  const [previewMode, setPreviewMode] = useState<"berita_acara" | "wali_kelas">("berita_acara");
  const [selectedWaliClass, setSelectedWaliClass] = useState("7A");
  const [copiedLink, setCopiedLink] = useState(false);

  const [classCountInput, setClassCountInput] = useState(8);
  const [strategyInput, setStrategyInput] = useState<PlacementStrategy>("heterogen");
  const [busy, setBusy] = useState(false);

  // Form Tambah / Edit Soal
  const [qNumber, setQNumber] = useState(25);
  const [qCategory, setQCategory] = useState<PlacementCategory>("literasi_baca");
  const [qDifficulty, setQDifficulty] = useState<PlacementDifficulty>("sedang");
  const [qPassage, setQPassage] = useState("");
  const [qText, setQText] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [qCorrect, setQCorrect] = useState<PlacementOptionKey>("A");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, schJson] = await Promise.all([
        fetch("/api/v1/placement"),
        cachedFetchJson<{ success: boolean; data?: SchoolSettingsBundle }>("/api/v1/school"),
      ]);
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message ?? "Gagal memuat data pemetaan kelas.");
      }
      setSettings(json.data.settings);
      setClassCountInput(json.data.settings.targetClassCount ?? 8);
      setStrategyInput(json.data.settings.strategy ?? "heterogen");
      setQuestions(json.data.questions ?? []);
      setSubmissions(json.data.submissions ?? []);
      setClassSummaries(json.data.classSummaries ?? []);
      setQNumber((json.data.questions?.length ?? 0) + 1);
      if (schJson.success && schJson.data) setSchoolBundle(schJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const classNames = useMemo(() => generateClassNames(classCountInput), [classCountInput]);

  const filteredSubmissions = useMemo(() => {
    const kw = searchText.trim().toLowerCase();
    return submissions.filter((s) => {
      if (readinessFilter !== "all" && s.readinessLevel !== readinessFilter) return false;
      if (
        kw &&
        !`${s.fullName} ${s.registrationNo} ${s.originSchool}`.toLowerCase().includes(kw)
      ) {
        return false;
      }
      return true;
    });
  }, [submissions, searchText, readinessFilter]);

  const stats = useMemo(() => {
    const n = submissions.length;
    const avg = (fn: (s: PlacementSubmission) => number) =>
      n > 0 ? Math.round(submissions.reduce((a, s) => a + fn(s), 0) / n) : 0;
    return {
      total: n,
      avgLit: avg((s) => s.literasiScore),
      avgNum: avg((s) => s.numerikScore),
      avgCerita: avg((s) => s.soalCeritaScore),
      needHelp: submissions.filter((s) => s.readinessLevel === "perlu_pendampingan").length,
    };
  }, [submissions]);

  async function handleCopyLink() {
    const url = `${window.location.origin}/tes-pemetaan`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    toast.success("Tautan Tes Siswa Baru (/tes-pemetaan) berhasil disalin.");
    window.setTimeout(() => setCopiedLink(false), 2000);
  }

  async function handleSaveSettings(patch: Partial<PlacementSettings>) {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/placement", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_settings", settings: patch }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "Gagal menyimpan pengaturan.");
      setSettings(json.data);
      toast.success("Pengaturan sesi tes pemetaan diperbarui.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui pengaturan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAutoAssign() {
    if (submissions.length === 0) {
      toast.error("Belum ada peserta yang mengikuti tes pemetaan.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "auto_assign",
          classCount: classCountInput,
          strategy: strategyInput,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "Gagal memetakan kelas.");
      setSubmissions(json.data.submissions);
      setClassSummaries(json.data.classSummaries);
      toast.success(
        `Berhasil memetakan ${submissions.length} siswa baru ke ${classCountInput} rombel (${strategyInput === "heterogen" ? "Merata Heterogen" : "Klaster Kesiapan"})!`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memetakan kelas.");
    } finally {
      setBusy(false);
    }
  }

  async function handleManualMove(submissionId: string, assignedClassName: string) {
    try {
      const res = await fetch("/api/v1/placement", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_submission",
          id: submissionId,
          assignedClassName: assignedClassName || null,
        }),
      });
      if (!res.ok) throw new Error("Gagal memindahkan kelas siswa.");
      toast.success("Penempatan kelas siswa diperbarui.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memindahkan kelas.");
    }
  }

  async function handleDeleteSubmission(id: string) {
    try {
      const res = await fetch(`/api/v1/placement?type=submission&id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus data peserta.");
      toast.success("Data peserta dihapus.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  }

  async function handleAddQuestion(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_question",
          question: {
            questionNumber: qNumber,
            category: qCategory,
            difficulty: qDifficulty,
            passageText: qPassage.trim(),
            questionText: qText.trim(),
            options: [
              { key: "A", text: optA.trim() },
              { key: "B", text: optB.trim() },
              { key: "C", text: optC.trim() },
              { key: "D", text: optD.trim() },
            ],
            correctOption: qCorrect,
            isActive: true,
          },
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "Gagal menyimpan soal.");
      setQPassage("");
      setQText("");
      setOptA("");
      setOptB("");
      setOptC("");
      setOptD("");
      toast.success(`Soal No. ${qNumber} berhasil disimpan.`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan soal.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteQuestion(id: string) {
    try {
      await fetch(`/api/v1/placement?type=question&id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      toast.success("Soal berhasil dihapus.");
      await loadData();
    } catch {
      toast.error("Gagal menghapus soal.");
    }
  }

  function handleDownloadCsv() {
    const csv = buildPlacementCsv(submissions);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Pemetaan_Kelas_VII_${settings.academicYear.replace("/", "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("File CSV siap impor ke Excel/Netri berhasil diunduh.");
  }

  async function handleExportDocx(
    paperSize?: PaperSize,
    cityAndDate?: string,
    orientation?: PaperOrientation
  ) {
    if (!schoolBundle) return;
    const docMeta = buildDocumentMeta(schoolBundle);

    if (previewMode === "berita_acara") {
      await exportDocumentToDocx({
        filename: `Berita_Acara_Pemetaan_Kelas_VII_${settings.academicYear.replace("/", "-")}`,
        paperSize: paperSize ?? schoolBundle.schoolProfile.printSettings.paperSize ?? "A4",
        orientation: orientation ?? "landscape",
        kop: {
          agencyLine1: docMeta.kop.agencyLine1,
          agencyLine2: docMeta.kop.agencyLine2,
          schoolName: docMeta.kop.schoolName,
          schoolAddress: docMeta.kop.addressLine,
          schoolContact: docMeta.kop.contactLine,
          agencyLogoDataUri: docMeta.kop.agencyLogoDataUri,
          schoolLogoDataUri: docMeta.kop.schoolLogoDataUri,
        },
        documentTitle: "BERITA ACARA & REKAP PENETAPAN ROMBEL KELAS VII",
        documentSubtitle: `Tahun Ajaran ${settings.academicYear} • Strategi: ${strategyInput === "heterogen" ? "Merata Heterogen" : "Klaster Kesiapan"}`,
        blocks: [
          {
            type: "table",
            headers: ["Rombel", "Jml", "L", "P", "Rata Baca", "Rata Numerik", "Rata Cerita", "Rata Total", "Pendampingan"],
            rows: classSummaries.map((cs) => [
              cs.className,
              String(cs.totalStudents),
              String(cs.maleCount),
              String(cs.femaleCount),
              String(cs.avgLiterasi),
              String(cs.avgNumerik),
              String(cs.avgSoalCerita),
              String(cs.avgTotal),
              String(cs.pendampinganCount),
            ]),
          },
          {
            type: "table",
            headers: ["No", "Kelas", "No. Daftar", "Nama Peserta Didik", "L/P", "Asal SD", "Skor", "Kategori"],
            rows: [...submissions]
              .sort((a, b) => (a.assignedClassName ?? "Z").localeCompare(b.assignedClassName ?? "Z"))
              .map((s, idx) => [
                String(idx + 1),
                s.assignedClassName ?? "-",
                s.registrationNo,
                s.fullName,
                s.gender,
                s.originSchool,
                String(s.totalScore),
                formatReadinessLabel(s.readinessLevel),
              ]),
          },
        ],
        signature: {
          ...docMeta.signature,
          cityAndDate:
            cityAndDate ??
            `${docMeta.signature.cityName}, ${formatIndonesianDate(new Date().toISOString())}`,
        },
      });
    } else {
      const members = submissions.filter((s) => s.assignedClassName === selectedWaliClass);
      await exportDocumentToDocx({
        filename: `Profil_Kesiapan_Kelas_${selectedWaliClass}_Wali_Kelas`,
        paperSize: paperSize ?? schoolBundle.schoolProfile.printSettings.paperSize ?? "A4",
        orientation: orientation ?? "landscape",
        kop: {
          agencyLine1: docMeta.kop.agencyLine1,
          agencyLine2: docMeta.kop.agencyLine2,
          schoolName: docMeta.kop.schoolName,
          schoolAddress: docMeta.kop.addressLine,
          schoolContact: docMeta.kop.contactLine,
          agencyLogoDataUri: docMeta.kop.agencyLogoDataUri,
          schoolLogoDataUri: docMeta.kop.schoolLogoDataUri,
        },
        documentTitle: `LEMBAR PROFIL KESIAPAN BELAJAR — KELAS ${selectedWaliClass}`,
        documentSubtitle: `Panduan Awal Wali Kelas • Tahun Ajaran ${settings.academicYear}`,
        blocks: [
          {
            type: "table",
            headers: ["No", "Nama Siswa", "L/P", "Asal SD", "Baca", "Numerik", "Cerita", "Status", "Skrining / Minat"],
            rows: members.map((s, i) => [
              String(i + 1),
              s.fullName,
              s.gender,
              s.originSchool,
              String(s.literasiScore),
              String(s.numerikScore),
              String(s.soalCeritaScore),
              formatReadinessLabel(s.readinessLevel),
              `${s.screening.readingFluency} • ${s.screening.interestNote || "-"}`,
            ]),
          },
        ],
        signature: {
          ...docMeta.signature,
          cityAndDate:
            cityAndDate ??
            `${docMeta.signature.cityName}, ${formatIndonesianDate(new Date().toISOString())}`,
        },
      });
    }
    toast.success("Dokumen Word (.docx) berhasil diunduh.");
  }

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={() => void loadData()} />;

  const docMeta = schoolBundle ? buildDocumentMeta(schoolBundle) : null;
  const waliMembers = submissions.filter((s) => s.assignedClassName === selectedWaliClass);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pemetaan Kelas Siswa Baru (PPDB / Kelas VII)"
        description="Kelola tes diagnostik Literasi Membaca, Numerik & Soal Cerita, susun pembagian rombel 7A–7H merata otomatis, dan unduh 3 paket dokumen resmi."
        badge={`${submissions.length} Peserta`}
        guide={{
          title: "Alur Pemetaan Kelas Siswa Baru",
          steps: [
            "Bagikan tautan /tes-pemetaan beserta Kode Akses PPDB kepada calon siswa baru.",
            "Setelah tes selesai, buka tab Pemetaan Rombel 7A–7H lalu klik 'Proses Pemetaan Otomatis' (bisa pilih Merata Heterogen atau Klaster Kesiapan).",
            "Unduh Berita Acara Penetapan Rombel, Profil Kesiapan untuk Wali Kelas (Word/PDF), dan CSV siap impor ke Excel/Netri.",
          ],
        }}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copiedLink ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copiedLink ? "Tautan Disalin" : "Salin Tautan Tes"}
            </button>
            <a
              href="/tes-pemetaan"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3.5 text-sm font-bold text-white hover:bg-[var(--brand-primary-hover)]"
            >
              <ExternalLink className="h-4 w-4" /> Buka Portal Tes
            </a>
          </div>
        }
      />

      {/* Tab Utama */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "hasil", label: `1. Hasil Diagnostik (${submissions.length})` },
          { key: "pemetaan", label: "2. Pemetaan Rombel 7A–7H & Dokumen" },
          { key: "bank", label: `3. Bank Soal (${questions.length}) & Sesi PPDB` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key as "hasil" | "pemetaan" | "bank")}
            className={`min-h-[42px] rounded-xl border px-4 text-sm font-semibold ${
              activeTab === t.key
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-subtle)] bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: HASIL DIAGNOSTIK */}
      {activeTab === "hasil" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { label: "Total Peserta", val: String(stats.total) },
              { label: "Rata-rata Baca", val: String(stats.avgLit) },
              { label: "Rata-rata Numerik", val: String(stats.avgNum) },
              { label: "Rata-rata Soal Cerita", val: String(stats.avgCerita) },
              { label: "Perlu Pendampingan", val: String(stats.needHelp), alert: stats.needHelp > 0 },
            ].map((k) => (
              <div
                key={k.label}
                className={`rounded-2xl border p-4 ${
                  k.alert ? "border-rose-200 bg-rose-50" : "border-slate-200 bg-white"
                }`}
              >
                <p className="text-xs font-medium text-slate-600">{k.label}</p>
                <p className={`mt-1 text-2xl font-extrabold tabular-nums ${k.alert ? "text-rose-700" : "text-slate-900"}`}>
                  {k.val}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Cari nama / no daftar / asal SD..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="min-h-[40px] flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
            <select
              value={readinessFilter}
              onChange={(e) =>
                setReadinessFilter(e.target.value as "all" | PlacementSubmission["readinessLevel"])
              }
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="all">Semua Kategori</option>
              <option value="mahir">Mahir (≥ 75)</option>
              <option value="cakap">Cakap (50–74)</option>
              <option value="perlu_pendampingan">Perlu Pendampingan (&lt; 50)</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4">
            {filteredSubmissions.length === 0 ? (
              <EmptyState
                title="Belum ada peserta tes pemetaan"
                description="Bagikan tautan /tes-pemetaan dan Kode Akses PPDB kepada calon siswa baru."
              />
            ) : (
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Nama &amp; Asal SD</th>
                    <th className="py-2 pr-2 text-center">L/P</th>
                    <th className="py-2 pr-2 text-center">Baca</th>
                    <th className="py-2 pr-2 text-center">Numerik</th>
                    <th className="py-2 pr-2 text-center">Cerita</th>
                    <th className="py-2 pr-2 text-center">Total</th>
                    <th className="py-2 pr-2">Kategori</th>
                    <th className="py-2 pr-2">Kelas</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubmissions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-slate-900">{s.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {s.registrationNo} • {s.originSchool}
                        </p>
                      </td>
                      <td className="py-2.5 pr-2 text-center">{s.gender}</td>
                      <td className="py-2.5 pr-2 text-center tabular-nums">{s.literasiScore}</td>
                      <td className="py-2.5 pr-2 text-center tabular-nums">{s.numerikScore}</td>
                      <td className="py-2.5 pr-2 text-center tabular-nums">{s.soalCeritaScore}</td>
                      <td className="py-2.5 pr-2 text-center font-extrabold tabular-nums text-[var(--brand-primary)]">
                        {s.totalScore}
                      </td>
                      <td className="py-2.5 pr-2">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${READINESS_BADGE[s.readinessLevel]}`}>
                          {formatReadinessLabel(s.readinessLevel)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-2 font-bold">{s.assignedClassName ?? "-"}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteSubmission(s.id)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          aria-label={`Hapus ${s.fullName}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PEMETAAN ROMBEL & 3 OUTPUT */}
      {activeTab === "pemetaan" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                <span>Jumlah Rombel Kelas VII</span>
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={classCountInput}
                  onChange={(e) => setClassCountInput(Math.max(2, Math.min(12, Number(e.target.value))))}
                  className="min-h-[40px] w-28 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                <span>Strategi Pembagian</span>
                <select
                  value={strategyInput}
                  onChange={(e) => setStrategyInput(e.target.value as PlacementStrategy)}
                  className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                >
                  <option value="heterogen">Merata / Heterogen (Seimbang Skor, L/P &amp; Asal SD)</option>
                  <option value="klaster">Klaster Kesiapan (Urut Skor Tertinggi)</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAutoAssign()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                <Shuffle className="h-4 w-4" /> Proses Pemetaan Otomatis
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Download className="h-4 w-4" /> Unduh CSV (Excel/Netri)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {classSummaries.map((cs) => (
              <div key={cs.className} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-base font-extrabold text-[var(--brand-primary)]">
                    Kelas {cs.className}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold tabular-nums">
                    {cs.totalStudents} siswa
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
                  L: {cs.maleCount} • P: {cs.femaleCount} • {cs.originSchoolCount} SD
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-800 tabular-nums">
                  Rata Skor: {cs.avgTotal} (Pendampingan: {cs.pendampinganCount})
                </p>
              </div>
            ))}
          </div>

          {submissions.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4">
              <p className="mb-2 text-xs font-bold uppercase text-slate-500">
                Penyesuaian Manual Pindah Kelas
              </p>
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">Nama Siswa</th>
                    <th className="py-2 pr-2">L/P</th>
                    <th className="py-2 pr-2">Asal SD</th>
                    <th className="py-2 pr-2 text-center">Skor Total</th>
                    <th className="py-2">Penempatan Kelas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-2 font-semibold">{s.fullName}</td>
                      <td className="py-2 pr-2">{s.gender}</td>
                      <td className="py-2 pr-2 text-xs text-slate-600">{s.originSchool}</td>
                      <td className="py-2 pr-2 text-center font-bold tabular-nums">{s.totalScore}</td>
                      <td className="py-2">
                        <select
                          value={s.assignedClassName ?? ""}
                          onChange={(e) => void handleManualMove(s.id, e.target.value)}
                          className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold"
                        >
                          <option value="">-- Belum --</option>
                          {classNames.map((cn) => (
                            <option key={cn} value={cn}>
                              Kelas {cn}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {docMeta && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewMode("berita_acara")}
                  className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-bold ${
                    previewMode === "berita_acara"
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  Output 1: Berita Acara &amp; Rekap Rombel
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode("wali_kelas")}
                  className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-bold ${
                    previewMode === "wali_kelas"
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  Output 2: Profil Kesiapan untuk Wali Kelas
                </button>
                {previewMode === "wali_kelas" && (
                  <select
                    value={selectedWaliClass}
                    onChange={(e) => setSelectedWaliClass(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold"
                  >
                    {classNames.map((cn) => (
                      <option key={cn} value={cn}>
                        Kelas {cn}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <PaperPreview
                title={
                  previewMode === "berita_acara"
                    ? "BERITA ACARA & REKAP PENETAPAN ROMBEL KELAS VII"
                    : `LEMBAR PROFIL KESIAPAN BELAJAR — KELAS ${selectedWaliClass}`
                }
                subtitle={`Tahun Ajaran ${settings.academicYear}`}
                kop={docMeta.kop}
                signature={docMeta.signature}
                initialPaperSize={schoolBundle?.schoolProfile.printSettings.paperSize ?? "A4"}
                initialOrientation="landscape"
                onExportDocx={handleExportDocx}
              >
                {previewMode === "berita_acara" ? (
                  <table className="compact-table w-full border-collapse border border-black text-left text-[10.5px]">
                    <thead>
                      <tr>
                        <th className="border border-black bg-slate-100 px-2 py-1">Rombel</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">Jml</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">L / P</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">Baca</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">Numerik</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">Cerita</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">Total</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">Pendampingan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {classSummaries.map((cs) => (
                        <tr key={cs.className}>
                          <td className="border border-black px-2 py-1 font-bold">Kelas {cs.className}</td>
                          <td className="border border-black px-2 py-1 text-center">{cs.totalStudents}</td>
                          <td className="border border-black px-2 py-1 text-center">{cs.maleCount} / {cs.femaleCount}</td>
                          <td className="border border-black px-2 py-1 text-center">{cs.avgLiterasi}</td>
                          <td className="border border-black px-2 py-1 text-center">{cs.avgNumerik}</td>
                          <td className="border border-black px-2 py-1 text-center">{cs.avgSoalCerita}</td>
                          <td className="border border-black px-2 py-1 text-center font-bold">{cs.avgTotal}</td>
                          <td className="border border-black px-2 py-1 text-center">{cs.pendampinganCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="compact-table w-full border-collapse border border-black text-left text-[10.5px]">
                    <thead>
                      <tr>
                        <th className="border border-black bg-slate-100 px-2 py-1">No</th>
                        <th className="border border-black bg-slate-100 px-2 py-1">Nama Siswa</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">L/P</th>
                        <th className="border border-black bg-slate-100 px-2 py-1">Asal SD</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">Baca</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">Numerik</th>
                        <th className="border border-black bg-slate-100 px-2 py-1 text-center">Cerita</th>
                        <th className="border border-black bg-slate-100 px-2 py-1">Status &amp; Skrining</th>
                      </tr>
                    </thead>
                    <tbody>
                      {waliMembers.map((s, idx) => (
                        <tr key={s.id}>
                          <td className="border border-black px-2 py-1 text-center">{idx + 1}</td>
                          <td className="border border-black px-2 py-1 font-semibold">{s.fullName}</td>
                          <td className="border border-black px-2 py-1 text-center">{s.gender}</td>
                          <td className="border border-black px-2 py-1">{s.originSchool}</td>
                          <td className="border border-black px-2 py-1 text-center">{s.literasiScore}</td>
                          <td className="border border-black px-2 py-1 text-center">{s.numerikScore}</td>
                          <td className="border border-black px-2 py-1 text-center">{s.soalCeritaScore}</td>
                          <td className="border border-black px-2 py-1">
                            {formatReadinessLabel(s.readinessLevel)} • {s.screening.readingFluency}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </PaperPreview>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BANK SOAL & PENGATURAN SESI PPDB */}
      {activeTab === "bank" && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-bold text-slate-900">Pengaturan Sesi Tes PPDB</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-4">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Status Sesi</span>
                <select
                  value={settings.isOpen ? "open" : "closed"}
                  onChange={(e) => setSettings((s) => ({ ...s, isOpen: e.target.value === "open" }))}
                  className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                >
                  <option value="open">Dibuka (Siswa Bisa Tes)</option>
                  <option value="closed">Ditutup</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Kode Akses PPDB</span>
                <input
                  type="text"
                  value={settings.accessCode}
                  onChange={(e) => setSettings((s) => ({ ...s, accessCode: e.target.value }))}
                  className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm uppercase"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Durasi (Menit)</span>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={settings.durationMinutes}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, durationMinutes: Number(e.target.value) }))
                  }
                  className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveSettings(settings)}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-bold text-white"
                >
                  <Save className="h-4 w-4" /> Simpan Sesi
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Plus className="h-4 w-4 text-[var(--brand-primary)]" /> Tambah / Perbarui Soal Diagnostik
            </h2>
            <form onSubmit={handleAddQuestion} className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Nomor Soal</span>
                <input
                  type="number"
                  min={1}
                  value={qNumber}
                  onChange={(e) => setQNumber(Number(e.target.value))}
                  className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Kategori</span>
                <select
                  value={qCategory}
                  onChange={(e) => setQCategory(e.target.value as PlacementCategory)}
                  className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                >
                  <option value="literasi_baca">Literasi Baca</option>
                  <option value="numerik">Numerik</option>
                  <option value="soal_cerita">Soal Cerita</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Kesulitan &amp; Kunci</span>
                <div className="flex gap-2">
                  <select
                    value={qDifficulty}
                    onChange={(e) => setQDifficulty(e.target.value as PlacementDifficulty)}
                    className="min-h-[40px] flex-1 rounded-xl border border-slate-200 px-2 text-sm"
                  >
                    <option value="mudah">Mudah</option>
                    <option value="sedang">Sedang</option>
                    <option value="sulit">Sulit</option>
                  </select>
                  <select
                    value={qCorrect}
                    onChange={(e) => setQCorrect(e.target.value as PlacementOptionKey)}
                    className="min-h-[40px] w-20 rounded-xl border border-slate-200 px-2 text-sm font-bold"
                  >
                    <option value="A">Kunci A</option>
                    <option value="B">Kunci B</option>
                    <option value="C">Kunci C</option>
                    <option value="D">Kunci D</option>
                  </select>
                </div>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold sm:col-span-3">
                <span>Teks Bacaan / Wacana (Opsional)</span>
                <textarea
                  rows={2}
                  value={qPassage}
                  onChange={(e) => setQPassage(e.target.value)}
                  className="rounded-xl border border-slate-200 p-2.5 text-sm"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold sm:col-span-3">
                <span>Pertanyaan*</span>
                <input
                  type="text"
                  required
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
              <input required placeholder="Opsi A" value={optA} onChange={(e) => setOptA(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm" />
              <input required placeholder="Opsi B" value={optB} onChange={(e) => setOptB(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm" />
              <input required placeholder="Opsi C" value={optC} onChange={(e) => setOptC(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm" />
              <input required placeholder="Opsi D" value={optD} onChange={(e) => setOptD(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm" />
              <div className="flex justify-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-bold text-white"
                >
                  <Save className="h-4 w-4" /> Simpan Soal
                </button>
              </div>
            </form>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">No</th>
                    <th className="py-2 pr-2">Kategori</th>
                    <th className="py-2 pr-2">Pertanyaan</th>
                    <th className="py-2 pr-2 text-center">Kunci</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {questions.map((q) => (
                    <tr key={q.id}>
                      <td className="py-2 pr-2 font-bold tabular-nums">{q.questionNumber}</td>
                      <td className="py-2 pr-2 font-semibold text-[var(--brand-primary)]">
                        {CATEGORY_LABELS[q.category]}
                      </td>
                      <td className="py-2 pr-2">{q.questionText}</td>
                      <td className="py-2 pr-2 text-center font-bold">{q.correctOption}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteQuestion(q.id)}
                          className="rounded p-1 text-rose-600 hover:bg-rose-50"
                          aria-label={`Hapus soal ${q.questionNumber}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
