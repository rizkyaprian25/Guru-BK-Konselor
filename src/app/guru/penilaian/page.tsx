"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Edit3, ExternalLink, Trash2 } from "lucide-react";
import type { EvaluationRole } from "@/contracts";
import { exportDocumentToDocx, type PaperOrientation } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { cachedFetchJson } from "@/core/offline/client-cache";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

interface EvaluationItem {
  id: string;
  role: EvaluationRole;
  respondentLabel: string;
  averageScore: number;
  commentText: string;
  submittedAt: string;
}

interface RoleSummary {
  role: EvaluationRole;
  respondentCount: number;
  averageScore: number;
  percentage: number;
}

const ROLE_LABELS: Record<EvaluationRole, string> = {
  siswa: "Peserta Didik SMP",
  orang_tua: "Orang Tua / Wali Murid",
  kepala_guru: "Kepala Sekolah & Guru Mapel",
};

// Halaman Rekap Penilaian Multi-Peran Pelayanan BK + Salin Tautan Angket
export default function GuruPenilaianPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<EvaluationItem[]>([]);
  const [summaries, setSummaries] = useState<RoleSummary[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);
  const [copiedRole, setCopiedRole] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editScore, setEditScore] = useState("4");
  const [editComment, setEditComment] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [resEv, jsonSch] = await Promise.all([
        fetch("/api/v1/evaluations"),
        cachedFetchJson<{ success: boolean; data: SchoolSettingsBundle }>("/api/v1/school"),
      ]);
      const jsonEv = await resEv.json();
      if (!jsonEv.success || !jsonSch.success) {
        throw new Error("Gagal memuat rekap penilaian pelayanan BK.");
      }
      setItems(jsonEv.data.items);
      setSummaries(jsonEv.data.summaryByRole);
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

  async function copyRoleLink(role: EvaluationRole) {
    const url = `${window.location.origin}/form-penilaian?peran=${role}`;
    await navigator.clipboard.writeText(url);
    setCopiedRole(role);
    toast.success(`Tautan angket ${ROLE_LABELS[role]} berhasil disalin.`);
    setTimeout(() => setCopiedRole(null), 2000);
  }

  async function handleSaveEdit(id: string) {
    const scoreNum = Number(editScore);
    if (Number.isNaN(scoreNum) || scoreNum < 1 || scoreNum > 4) {
      toast.error("Skor harus berada antara 1.00 hingga 4.00.");
      return;
    }
    setSavingEdit(true);
    try {
      const res = await fetch("/api/v1/evaluations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          respondentLabel: editLabel.trim(),
          averageScore: scoreNum,
          commentText: editComment.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal memperbarui respons.");
      }
      setEditingId(null);
      toast.success("Data penilaian pelayanan berhasil diperbarui.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui data.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteEvaluation(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/evaluations?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal menghapus penilaian.");
      }
      setConfirmDeleteId(null);
      if (editingId === id) setEditingId(null);
      toast.success("Entri penilaian pelayanan berhasil dihapus.");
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
        message={error ?? "Data penilaian tidak tersedia."}
        onRetry={() => void loadData()}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penilaian Pelayanan BK Multi-Peran"
        description="Bagikan tautan angket kepada peserta didik, orang tua/wali, serta Kepala Sekolah dan Guru Mapel untuk bukti kinerja akreditasi."
        guide={{
          title: "Cara Mengumpulkan Penilaian Layanan",
          steps: [
            "Klik Salin Tautan pada salah satu dari 3 kartu peran lalu bagikan ke grup kelas atau wali murid.",
            "Skor kepuasan dan masukan responden otomatis dirangkum ke laporan evaluasi resmi.",
            "Gunakan Pratinjau di bawah untuk mencetak atau mengunduh Laporan Evaluasi dalam format Word.",
          ],
        }}
      />

      {/* Kartu Tautan & Ringkasan 3 Peran */}
      <section className="grid gap-4 md:grid-cols-3">
        {summaries.map((sum) => (
          <article
            key={sum.role}
            className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
          >
            <div>
              <div className="text-sm font-semibold text-[var(--text-secondary)]">
                {ROLE_LABELS[sum.role]}
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">{sum.percentage}%</span>
                <span className="text-xs text-[var(--text-secondary)]">
                  (Skor {sum.averageScore}/4 • {sum.respondentCount} responden)
                </span>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => void copyRoleLink(sum.role)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3.5 text-sm font-semibold text-white"
              >
                {copiedRole === sum.role ? (
                  <>
                    <Check className="h-4 w-4" /> Tautan Disalin
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" /> Salin Tautan
                  </>
                )}
              </button>
              <a
                href={`/form-penilaian?peran=${sum.role}`}
                target="_blank"
                rel="noreferrer"
                aria-label={`Buka form ${ROLE_LABELS[sum.role]}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] px-2.5 text-sm hover:bg-[var(--surface-muted)]"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </article>
        ))}
      </section>

      {items.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <h2 className="text-sm font-bold text-slate-900">
              Kelola Respons Penilaian ({items.length})
            </h2>
            <span className="text-xs text-slate-500">
              Edit saran/skor atau hapus isian uji coba sebelum mencetak laporan.
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {items.map((it) => {
              const isEditing = editingId === it.id;
              const isConfirming = confirmDeleteId === it.id;
              return (
                <div key={it.id} className="py-3 first:pt-1 last:pb-1 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{it.respondentLabel}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {ROLE_LABELS[it.role]}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                          Skor {it.averageScore}/4
                        </span>
                      </div>
                      <p className="text-slate-600">{it.commentText || "-"}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          if (isEditing) {
                            setEditingId(null);
                          } else {
                            setEditingId(it.id);
                            setEditLabel(it.respondentLabel);
                            setEditScore(String(it.averageScore));
                            setEditComment(it.commentText ?? "");
                          }
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        {isEditing ? "Tutup Edit" : "Edit"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setConfirmDeleteId(isConfirming ? null : it.id);
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </div>
                  </div>

                  {isConfirming && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-950">
                      <span>
                        Hapus respons penilaian dari <strong>{it.respondentLabel}</strong>?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={deletingId === it.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-700"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === it.id}
                          onClick={() => void handleDeleteEvaluation(it.id)}
                          className="min-h-[36px] rounded-lg bg-rose-600 px-3 font-semibold text-white hover:bg-rose-700"
                        >
                          {deletingId === it.id ? "Menghapus..." : "Ya, Hapus"}
                        </button>
                      </div>
                    </div>
                  )}

                  {isEditing && (
                    <div className="mt-2.5 space-y-2.5 rounded-xl border border-blue-200 bg-slate-50/80 p-3.5">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                          <span>Nama / Label Responden</span>
                          <input
                            type="text"
                            value={editLabel}
                            onChange={(e) => setEditLabel(e.target.value)}
                            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                          <span>Skor Rata-rata (1,00 – 4,00)</span>
                          <input
                            type="number"
                            step="0.01"
                            min="1"
                            max="4"
                            value={editScore}
                            onChange={(e) => setEditScore(e.target.value)}
                            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900"
                          />
                        </label>
                      </div>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Saran / Apresiasi</span>
                        <textarea
                          rows={2}
                          value={editComment}
                          onChange={(e) => setEditComment(e.target.value)}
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
                          onClick={() => void handleSaveEdit(it.id)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {savingEdit ? "Menyimpan..." : "Simpan"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <PaperPreview
        title="LAPORAN EVALUASI KEPUASAN PELAYANAN BIMBINGAN DAN KONSELING"
        subtitle={`TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`}
        kop={docMeta.kop}
        signature={docMeta.signature}
        initialPaperSize={docMeta.printSettings.paperSize}
        onExportDocx={async (
          paperSize,
          cityAndDate,
          orientation: PaperOrientation = "portrait"
        ) => {
          await exportDocumentToDocx({
            filename: "Laporan_Penilaian_Layanan_BK_SMP",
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
            documentTitle: "LAPORAN EVALUASI KEPUASAN PELAYANAN BK",
            documentSubtitle: `TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`,
            blocks: [
              {
                type: "paragraph",
                heading: "1. Ringkasan Kepuasan Per Peran",
                body: `Rekapitulasi kepuasan layanan BK dari ${items.length} responden lintas peserta didik, orang tua/wali, serta kepala sekolah dan guru mata pelajaran.`,
              },
              {
                type: "table",
                headers: ["Peran Penilai", "Jumlah Responden", "Rata-rata Skor (Maks 4,00)", "Persentase Kepuasan"],
                rows: summaries.map((s) => [
                  ROLE_LABELS[s.role],
                  String(s.respondentCount),
                  String(s.averageScore),
                  `${s.percentage}%`,
                ]),
                keepTogether: true,
              },
              {
                type: "paragraph",
                heading: "2. Masukan & Saran Responden",
                body: "Daftar skor serta catatan masukan tertulis dari responden survei layanan Bimbingan dan Konseling.",
              },
              {
                type: "table",
                headers: ["Peran Penilai", "Responden", "Skor Rata-rata (1-4)", "Komentar / Masukan"],
                rows: items.map((it) => [
                  ROLE_LABELS[it.role],
                  it.respondentLabel,
                  String(it.averageScore),
                  it.commentText || "-",
                ]),
              },
            ],
            signature: {
              ...docMeta.signature,
              cityAndDate,
            },
          });
          toast.success("Laporan Evaluasi Kepuasan Layanan (.docx) berhasil diunduh.");
        }}
      >
        <h3>1. Ringkasan Kepuasan Per Peran</h3>
        <table className="compact-table">
          <thead>
            <tr>
              <th>Peran Penilai</th>
              <th>Jumlah Responden</th>
              <th>Rata-rata Skor (Maks 4,00)</th>
              <th>Persentase Kepuasan</th>
            </tr>
          </thead>
          <tbody>
            {summaries.map((s) => (
              <tr key={s.role}>
                <td>{ROLE_LABELS[s.role]}</td>
                <td>{s.respondentCount}</td>
                <td>{s.averageScore}</td>
                <td>{s.percentage}%</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3>2. Masukan &amp; Saran Responden</h3>
        <table>
          <thead>
            <tr>
              <th>Peran</th>
              <th>Responden</th>
              <th>Skor</th>
              <th>Saran / Apresiasi</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id}>
                <td>{ROLE_LABELS[it.role]}</td>
                <td>{it.respondentLabel}</td>
                <td>{it.averageScore}</td>
                <td>{it.commentText || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>
    </div>
  );
}
