"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Edit3, Eye, FileBadge2, Search, Trash2, X } from "lucide-react";
import type { ImuPdAnalysisResult, ImuPdItem } from "@/contracts";
import { compareClassLabels } from "@/core/domain/class-order";
import { cachedFetchJson } from "@/core/offline/client-cache";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

interface IndividualProfileRow {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  gradeLevel: string;
  answers: Record<string, number>;
  analysis: ImuPdAnalysisResult;
  freeTextConcern: string;
  submittedAt: string;
}

function getUrgencyBadgeClass(level: string): string {
  switch (level) {
    case "sangat_segera":
      return "border border-rose-200 bg-rose-50 text-rose-700";
    case "segera":
      return "border border-amber-200 bg-amber-50 text-amber-800";
    case "kurang_segera":
      return "border border-sky-200 bg-sky-50 text-sky-800";
    default:
      return "border border-emerald-200 bg-emerald-50 text-emerald-700";
  }
}

// Halaman Profil Individu Hasil IMU-PD + Pratinjau Cetak Rahasia (A4/F4)
export default function GuruProfilIndividuPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [responses, setResponses] = useState<IndividualProfileRow[]>([]);
  const [items, setItems] = useState<ImuPdItem[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);
  const [selectedRow, setSelectedRow] = useState<IndividualProfileRow | null>(null);
  const [classFilter, setClassFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editConcernDraft, setEditConcernDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [imuRes, schJson] = await Promise.all([
        fetch("/api/v1/assessments/imupd"),
        cachedFetchJson<{ success: boolean; data?: SchoolSettingsBundle }>(
          "/api/v1/school"
        ),
      ]);
      const imuJson = await imuRes.json();
      if (!imuJson.success || !schJson.success || !schJson.data) {
        throw new Error("Gagal memuat profil individu IMU-PD.");
      }
      setResponses(imuJson.data.responses);
      setItems(imuJson.data.items);
      setSchoolBundle(schJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  useEffect(() => {
    if (!selectedRow) return;
    function onKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape") setSelectedRow(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedRow]);

  async function handleSaveConcernEdit(responseId: string) {
    setSavingEdit(true);
    try {
      const res = await fetch("/api/v1/assessments/imupd", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          responseId,
          freeTextConcern: editConcernDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal memperbarui catatan siswa.");
      }
      setEditingId(null);
      toast.success("Catatan asesmen IMU-PD berhasil diperbarui.");
      await loadProfiles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui catatan.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteResponse(responseId: string) {
    setDeletingId(responseId);
    try {
      const res = await fetch(
        `/api/v1/assessments/imupd?id=${encodeURIComponent(responseId)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal menghapus respons IMU-PD.");
      }
      setConfirmDeleteId(null);
      if (editingId === responseId) setEditingId(null);
      if (selectedRow?.id === responseId) setSelectedRow(null);
      toast.success("Respons IMU-PD siswa berhasil dihapus.");
      await loadProfiles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus respons.");
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Data profil tidak tersedia."}
        onRetry={() => void loadProfiles()}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);
  const availableClasses = Array.from(new Set(responses.map((r) => r.className))).sort(
    compareClassLabels
  );
  const filteredResponses = responses.filter((r) => {
    if (classFilter && r.className !== classFilter) return false;
    if (
      searchQuery.trim() &&
      !r.studentName.toLowerCase().includes(searchQuery.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profil Individu Siswa (IMU-PD)"
        description="Analisis otomatis kebutuhan siswa pada 4 bidang layanan beserta prioritas tindak lanjut konseling."
        badge={`${responses.length} Profil`}
        guide={{
          title: "Cara Membaca Profil Individu",
          steps: [
            "Filter berdasarkan kelas atau cari nama siswa untuk menemukan responden IMU-PD.",
            "Perhatikan label prioritas (Sangat Segera / Segera) untuk penjadwalan konseling individu.",
            "Klik Pratinjau & Cetak untuk mengunduh PDF atau Word resmi ber-kop sekolah.",
          ],
        }}
      />

      {responses.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <select
            aria-label="Filter Kelas Profil Individu"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-medium text-slate-900"
          >
            <option value="">Semua Kelas ({availableClasses.length})</option>
            {availableClasses.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Contoh: Aulia Pratama"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 text-sm text-slate-900"
            />
          </div>
        </div>
      )}

      {filteredResponses.length === 0 ? (
        <EmptyState
          title={
            responses.length === 0
              ? "Belum ada siswa yang mengisi IMU-PD"
              : "Tidak ada profil yang sesuai filter"
          }
          description={
            responses.length === 0
              ? "Bagikan tautan Portal Siswa agar peserta didik kelas VII–IX dapat masuk memakai Kelas dan NIS."
              : "Ubah pilihan kelas atau kata kunci nama siswa."
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredResponses.map((row) => (
            <article
              key={row.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">{row.studentName}</h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Kelas {row.className} • Skor Masalah Total: {row.analysis.overallPercentage}%
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${getUrgencyBadgeClass(
                    row.analysis.urgencyLevel
                  )}`}
                >
                  {row.analysis.urgencyLabel}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                {row.analysis.domainScores.map((ds) => (
                  <div
                    key={ds.domain}
                    className="rounded-xl bg-[var(--surface-canvas)] px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="capitalize text-xs font-medium text-[var(--text-secondary)]">
                        {ds.domain}
                      </span>
                      <span className="font-bold tabular-nums">{ds.percentage}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-[var(--brand-primary)]"
                        style={{ width: `${ds.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <span className="text-sm font-semibold text-[var(--brand-primary)]">
                  Rekomendasi: {row.analysis.recommendedService}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteId(null);
                      if (editingId === row.id) {
                        setEditingId(null);
                      } else {
                        setEditingId(row.id);
                        setEditConcernDraft(row.freeTextConcern ?? "");
                      }
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {editingId === row.id ? "Tutup Edit" : "Edit Catatan"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setConfirmDeleteId(confirmDeleteId === row.id ? null : row.id);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                  <Link
                    href={`/guru/rapor-bk?studentId=${encodeURIComponent(row.studentId)}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileBadge2 className="h-3.5 w-3.5" />
                    Rapor BK
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSelectedRow(row)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Pratinjau &amp; Cetak
                  </button>
                </div>
              </div>

              {confirmDeleteId === row.id && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-950">
                  <span>
                    Hapus hasil isian IMU-PD milik <strong>{row.studentName}</strong>?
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
                      onClick={() => void handleDeleteResponse(row.id)}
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
                      Catatan / Curhat Tambahan ({row.studentName} — Nama &amp; NIS terkunci)
                    </span>
                    <textarea
                      rows={3}
                      value={editConcernDraft}
                      onChange={(e) => setEditConcernDraft(e.target.value)}
                      placeholder="Tambahkan atau perbarui ringkasan curhat / catatan tindak lanjut konselor..."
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
                      onClick={() => void handleSaveConcernEdit(row.id)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {savingEdit ? "Menyimpan..." : "Simpan Catatan"}
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Modal Pratinjau PDF Profil Individu Rahasia */}
      {selectedRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-profil-individu-title"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4"
        >
          <div className="my-6 w-full max-w-4xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="modal-profil-individu-title" className="text-lg font-bold">
                Pratinjau Profil Individu — {selectedRow.studentName}
              </h2>
              <button
                type="button"
                aria-label="Tutup pratinjau"
                onClick={() => setSelectedRow(null)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <PaperPreview
              title="PROFIL INDIVIDU PESERTA DIDIK DARI HASIL IMU-PD"
              subtitle={`TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`}
              kop={docMeta.kop}
              signature={docMeta.signature}
              initialPaperSize={docMeta.printSettings.paperSize}
              onExportDocx={async (paperSize, cityAndDate, orientation) => {
                const flaggedItems = items
                  .filter((it) => (selectedRow.answers[String(it.itemNumber)] ?? 1) >= 3)
                  .map((it) => [
                    String(it.itemNumber),
                    it.statementText,
                    it.materiLayanan,
                  ]);
                await exportDocumentToDocx({
                  filename: `Profil_Individu_${selectedRow.studentName.replace(/\s+/g, "_")}`,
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
                  documentTitle: "PROFIL INDIVIDU PESERTA DIDIK (HASIL IMU-PD)",
                  documentSubtitle: `TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`,
                  blocks: [
                    {
                      type: "paragraph",
                      heading: "1. Identitas & Prioritas Layanan",
                      body: `Nama Peserta Didik: ${selectedRow.studentName} | Kelas: ${selectedRow.className} | Rekomendasi Layanan: ${selectedRow.analysis.recommendedService} (${selectedRow.analysis.urgencyLabel}).`,
                    },
                    {
                      type: "table",
                      headers: ["Bidang Layanan", "Nomor Item Masalah", "Persentase"],
                      rows: selectedRow.analysis.domainScores.map((ds) => [
                        ds.domain.toUpperCase(),
                        ds.flaggedItemNumbers.join(", ") || "-",
                        `${ds.percentage}%`,
                      ]),
                      keepTogether: true,
                    },
                    ...(flaggedItems.length > 0
                      ? [
                          {
                            type: "paragraph" as const,
                            heading: "2. Rincian Pernyataan Masalah yang Dipilih",
                            body: "",
                          },
                          {
                            type: "table" as const,
                            headers: ["No", "Pernyataan Masalah", "Materi Layanan Terkait"],
                            rows: flaggedItems,
                            keepTogether: flaggedItems.length <= 10,
                          },
                        ]
                      : []),
                    {
                      type: "paragraph",
                      heading: "3. Curhatan / Masalah Lain (Rahasia)",
                      body:
                        selectedRow.freeTextConcern ||
                        "Tidak ada catatan tambahan dari peserta didik.",
                    },
                  ],
                  signature: {
                    ...docMeta.signature,
                    cityAndDate,
                  },
                });
                toast.success("Profil Individu (.docx) berhasil diunduh.");
              }}
            >
              <p>
                <strong>Nama Peserta Didik:</strong> {selectedRow.studentName} |{" "}
                <strong>Kelas:</strong> {selectedRow.className} |{" "}
                <strong>Rekomendasi Layanan:</strong> {selectedRow.analysis.recommendedService} (
                {selectedRow.analysis.urgencyLabel})
              </p>

              <h3>1. Grafik &amp; Hasil Analisis Per Bidang</h3>
              <svg
                viewBox="0 0 460 110"
                role="img"
                aria-label="Grafik persentase kebutuhan individu per bidang"
                style={{ width: "100%", maxWidth: "460px", height: "auto", marginBottom: "8px" }}
              >
                {selectedRow.analysis.domainScores.map((ds, idx) => {
                  const y = 8 + idx * 25;
                  const barW = Math.max(4, Math.round((ds.percentage / 100) * 260));
                  return (
                    <g key={ds.domain}>
                      <text x={4} y={y + 13} fontSize="11" fontWeight="700" fill="#1e293b">
                        {ds.domain.toUpperCase()}
                      </text>
                      <rect x={85} y={y + 3} width={260} height={11} rx={5} fill="#e2e8f0" />
                      <rect x={85} y={y + 3} width={barW} height={11} rx={5} fill="#1d4ed8" />
                      <text x={356} y={y + 13} fontSize="11" fontWeight="700" fill="#0f172a">
                        {ds.percentage}%
                      </text>
                    </g>
                  );
                })}
              </svg>

              <table className="compact-table">
                <thead>
                  <tr>
                    <th>Bidang Layanan</th>
                    <th>Nomor Item Masalah</th>
                    <th>Persentase</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedRow.analysis.domainScores.map((ds) => (
                    <tr key={ds.domain}>
                      <td style={{ textTransform: "capitalize" }}>{ds.domain}</td>
                      <td>{ds.flaggedItemNumbers.join(", ") || "-"}</td>
                      <td>{ds.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h3>2. Rincian Pernyataan Masalah yang Dipilih</h3>
              <table className="compact-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Pernyataan Masalah</th>
                    <th>Materi Layanan Terkait</th>
                  </tr>
                </thead>
                <tbody>
                  {items
                    .filter((it) => (selectedRow.answers[String(it.itemNumber)] ?? 1) >= 3)
                    .map((it) => (
                      <tr key={it.id}>
                        <td>{it.itemNumber}</td>
                        <td>{it.statementText}</td>
                        <td>{it.materiLayanan}</td>
                      </tr>
                    ))}
                </tbody>
              </table>

              <h3>3. Curhatan / Masalah Lain (Rahasia)</h3>
              <p>{selectedRow.freeTextConcern || "Tidak ada catatan tambahan dari siswa."}</p>

              <p style={{ fontStyle: "italic", fontSize: "10pt" }}>
                Keterangan: Dokumen ini bersifat rahasia dan hanya digunakan untuk layanan Bimbingan
                dan Konseling.
              </p>
            </PaperPreview>
          </div>
        </div>
      )}
    </div>
  );
}
