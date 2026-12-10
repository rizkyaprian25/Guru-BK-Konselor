"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Edit3, Trash2 } from "lucide-react";
import type { SupportAssessmentResult, SupportInstrumentType } from "@/contracts";
import { exportDocumentToDocx, type PaperOrientation } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { compareClassLabels } from "@/core/domain/class-order";
import { cachedFetchJson } from "@/core/offline/client-cache";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

interface SupportResponseRow {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  gradeLevel: string;
  instrumentType: SupportInstrumentType;
  result: SupportAssessmentResult;
  submittedAt: string;
}

const TABS: Array<{ key: SupportInstrumentType; label: string; docTitle: string }> = [
  {
    key: "riasec",
    label: "Minat Bakat RIASEC (Arah SMA/SMK/MA)",
    docTitle: "LAPORAN REKAP MINAT BAKAT RIASEC & PEMINATAN LANJUTAN SMP",
  },
  {
    key: "vak",
    label: "Gaya Belajar (VAK)",
    docTitle: "LAPORAN REKAP GAYA BELAJAR PESERTA DIDIK SMP (VAK)",
  },
  {
    key: "multiple_intelligence",
    label: "Kecerdasan Majemuk & Ekskul",
    docTitle: "LAPORAN REKAP KECERDASAN MAJEMUK & REKOMENDASI EKSKUL SMP",
  },
  {
    key: "personality",
    label: "Tipe Kepribadian",
    docTitle: "LAPORAN REKAP TIPE KEPRIBADIAN PESERTA DIDIK SMP",
  },
];

// Halaman 4 Instrumen Pendukung Khusus SMP + Rekap PDF A4/F4 & Word (.docx)
export default function GuruInstrumenSmpPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<SupportInstrumentType>("riasec");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [responses, setResponses] = useState<SupportResponseRow[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);
  const [classFilter, setClassFilter] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRecDraft, setEditRecDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [resSupp, jsonSch] = await Promise.all([
        fetch("/api/v1/assessments/support"),
        cachedFetchJson<{ success: boolean; data: SchoolSettingsBundle }>("/api/v1/school"),
      ]);
      const jsonSupp = await resSupp.json();
      if (!jsonSupp.success || !jsonSch.success) {
        throw new Error("Gagal memuat hasil instrumen pendukung SMP.");
      }
      setResponses(jsonSupp.data.responses);
      setSchoolBundle(jsonSch.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSaveRecEdit(id: string) {
    if (editRecDraft.trim().length < 3) {
      toast.error("Rekomendasi pendampingan minimal 3 karakter.");
      return;
    }
    setSavingEdit(true);
    try {
      const res = await fetch("/api/v1/assessments/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, smpRecommendation: editRecDraft.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal memperbarui rekomendasi.");
      }
      setEditingId(null);
      toast.success("Rekomendasi instrumen siswa berhasil diperbarui.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui data.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteSupport(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(
        `/api/v1/assessments/support?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal menghapus respons instrumen.");
      }
      setConfirmDeleteId(null);
      if (editingId === id) setEditingId(null);
      toast.success("Respons instrumen siswa berhasil dihapus.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus data.");
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Data instrumen tidak tersedia."}
        onRetry={() => void loadData()}
      />
    );
  }

  const activeTabMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0];
  const byInstrument = responses.filter((r) => r.instrumentType === activeTab);
  const availableClasses = Array.from(new Set(byInstrument.map((r) => r.className))).sort(
    compareClassLabels
  );
  const filtered = classFilter
    ? byInstrument.filter((r) => r.className === classFilter)
    : byInstrument;
  const docMeta = buildDocumentMeta(schoolBundle);

  // Rekap distribusi persentase dominan untuk grafik/tabel ringkas
  const distMap = new Map<string, { label: string; count: number }>();
  for (const row of filtered) {
    const key = row.result.dominantCode;
    const prev = distMap.get(key);
    distMap.set(key, {
      label: row.result.dominantLabel,
      count: (prev?.count ?? 0) + 1,
    });
  }
  const distributionSummary = Array.from(distMap.entries())
    .map(([code, val]) => ({
      code,
      label: val.label,
      count: val.count,
      percentage: filtered.length > 0 ? Math.round((val.count / filtered.length) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Instrumen Pendukung Siswa SMP"
        description="Hasil pemetaan otomatis untuk bimbingan pemilihan SMA/SMK/MA, gaya belajar VAK, ekstrakurikuler, dan tipe kepribadian."
        badge={`${filtered.length} Responden`}
        guide={{
          title: "Cara Memanfaatkan Hasil Tes Pendukung",
          steps: [
            "Pilih salah satu dari 4 instrumen SMP (RIASEC, VAK, Kecerdasan Majemuk, atau Tipe Kepribadian).",
            "Gunakan filter kelas untuk melihat persentase distribusi hasil dominan di kelas tertentu.",
            "Cetak PDF atau Word ber-kop sekolah sebagai lampiran peminatan kelas IX maupun penjurusan belajar.",
          ],
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setClassFilter("");
              }}
              className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                activeTab === tab.key
                  ? "bg-[var(--brand-primary)] text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {availableClasses.length > 0 && (
          <select
            aria-label="Filter Kelas Instrumen"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900"
          >
            <option value="">Semua Kelas ({availableClasses.length})</option>
            {availableClasses.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada siswa yang mengisi instrumen ini"
          description="Arahkan siswa kelas VII–IX membuka Portal Siswa bagian Tes Minat & Gaya Belajar."
        />
      ) : (
        <div className="space-y-6">
          {/* Rekap Distribusi Persentase Dominan */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
            <h2 className="text-base font-bold text-slate-900">
              Rekap Distribusi Persentase ({filtered.length} Siswa)
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {distributionSummary.map((item) => (
                <div
                  key={item.code}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-bold text-slate-900">
                      {item.code} — {item.label}
                    </span>
                    <span className="font-extrabold tabular-nums text-[var(--brand-primary)]">
                      {item.percentage}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[var(--brand-primary)]"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {item.count} peserta didik
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((row) => (
              <article
                key={row.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold">{row.studentName}</h2>
                    <p className="text-sm text-[var(--text-secondary)]">Kelas {row.className}</p>
                  </div>
                  <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-bold text-[var(--brand-primary)]">
                    {row.result.dominantCode}
                  </span>
                </div>
                <div className="mt-3 text-sm font-semibold">{row.result.dominantLabel}</div>
                {row.result.secondaryLabel && (
                  <div className="text-xs text-[var(--text-secondary)]">
                    Pendukung: {row.result.secondaryLabel}
                  </div>
                )}
                <p className="mt-3 rounded-xl bg-[var(--surface-canvas)] p-3.5 text-sm leading-relaxed">
                  {row.result.smpRecommendation}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteId(null);
                      if (editingId === row.id) {
                        setEditingId(null);
                      } else {
                        setEditingId(row.id);
                        setEditRecDraft(row.result.smpRecommendation);
                      }
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {editingId === row.id ? "Tutup Edit" : "Edit Rekomendasi"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setConfirmDeleteId(confirmDeleteId === row.id ? null : row.id);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </div>

                {confirmDeleteId === row.id && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-950">
                    <span>
                      Hapus hasil instrumen milik <strong>{row.studentName}</strong>?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => void handleDeleteSupport(row.id)}
                        className="min-h-[36px] rounded-lg bg-rose-600 px-3 font-semibold text-white hover:bg-rose-700"
                      >
                        {deletingId === row.id ? "Menghapus..." : "Ya, Hapus"}
                      </button>
                    </div>
                  </div>
                )}

                {editingId === row.id && (
                  <div className="mt-3 space-y-2.5 rounded-xl border border-blue-200 bg-slate-50/80 p-3.5">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                      <span>
                        Rekomendasi Pendampingan ({row.studentName} — Nama &amp; Kelas terkunci)
                      </span>
                      <textarea
                        rows={3}
                        value={editRecDraft}
                        onChange={(e) => setEditRecDraft(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-normal text-slate-900"
                      />
                    </label>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => void handleSaveRecEdit(row.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {savingEdit ? "Menyimpan..." : "Simpan"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>

          <PaperPreview
            title={activeTabMeta.docTitle}
            subtitle={`TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear} — SEMESTER ${schoolBundle.netriSchool.activeSemester}`}
            kop={docMeta.kop}
            signature={docMeta.signature}
            initialPaperSize={docMeta.printSettings.paperSize}
            onExportDocx={async (
              paperSize,
              cityAndDate,
              orientation: PaperOrientation = "portrait"
            ) => {
              await exportDocumentToDocx({
                filename: `Rekap_${activeTab}_SMP`,
                paperSize,
                orientation,
                kop: {
                  agencyLine1: docMeta.kop.agencyLine1,
                  agencyLine2: docMeta.kop.agencyLine2,
                  schoolName: docMeta.kop.schoolName,
                  schoolAddress: docMeta.kop.addressLine,
                  schoolContact: docMeta.kop.contactLine,
                  agencyLogoDataUri: docMeta.kop.agencyLogoDataUri,
                  schoolLogoDataUri: docMeta.kop.schoolLogoDataUri,
                },
                documentTitle: activeTabMeta.docTitle,
                documentSubtitle: `TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`,
                blocks: [
                  {
                    type: "table",
                    headers: ["No", "Nama Siswa", "Kelas", "Dominan", "Rekomendasi SMP"],
                    rows: filtered.map((r, i) => [
                      String(i + 1),
                      r.studentName,
                      r.className,
                      `${r.result.dominantCode} (${r.result.dominantLabel})`,
                      r.result.smpRecommendation,
                    ]),
                  },
                ],
                signature: {
                  ...docMeta.signature,
                  cityAndDate,
                },
              });
              toast.success("Rekap instrumen pendukung (.docx) berhasil diunduh.");
            }}
          >
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Siswa</th>
                  <th>Kelas</th>
                  <th>Hasil Dominan</th>
                  <th>Rekomendasi Pendampingan SMP</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row, idx) => (
                  <tr key={row.id}>
                    <td>{idx + 1}</td>
                    <td>{row.studentName}</td>
                    <td>{row.className}</td>
                    <td>
                      <strong>{row.result.dominantCode}</strong>
                      <br />
                      {row.result.dominantLabel}
                    </td>
                    <td>{row.result.smpRecommendation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </PaperPreview>
        </div>
      )}
    </div>
  );
}
