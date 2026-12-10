"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, X } from "lucide-react";
import type { ImuPdAnalysisResult, ImuPdItem } from "@/contracts";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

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
      return "bg-red-500/15 text-red-700 dark:text-red-300";
    case "segera":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
    case "kurang_segera":
      return "bg-sky-500/15 text-sky-700 dark:text-sky-300";
    default:
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
}

// Halaman Profil Individu Hasil IMU-PD + Pratinjau Cetak Rahasia (A4/F4)
export default function GuruProfilIndividuPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [responses, setResponses] = useState<IndividualProfileRow[]>([]);
  const [items, setItems] = useState<ImuPdItem[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);
  const [selectedRow, setSelectedRow] = useState<IndividualProfileRow | null>(null);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [imuRes, schRes] = await Promise.all([
        fetch("/api/v1/assessments/imupd"),
        fetch("/api/v1/school"),
      ]);
      const [imuJson, schJson] = await Promise.all([imuRes.json(), schRes.json()]);
      if (!imuJson.success || !schJson.success) {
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Profil Individu Siswa (IMU-PD)</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Skoring otomatis 4 bidang (Pribadi, Sosial, Belajar, Karir) &amp; skala prioritas
          layanan rahasia.
        </p>
      </div>

      {responses.length === 0 ? (
        <EmptyState
          title="Belum ada siswa yang mengisi IMU-PD"
          description="Arahkan siswa membuka Portal Siswa (/akses-siswa) menggunakan NISN dan Tanggal Lahir."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {responses.map((row) => (
            <article
              key={row.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">{row.studentName}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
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

              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                {row.analysis.domainScores.map((ds) => (
                  <div
                    key={ds.domain}
                    className="rounded-xl bg-[var(--surface-canvas)] px-3 py-2"
                  >
                    <div className="capitalize text-[var(--text-secondary)]">{ds.domain}</div>
                    <div className="font-bold tabular-nums">{ds.percentage}%</div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                <span className="text-xs font-semibold text-[var(--brand-primary)]">
                  Rekomendasi: {row.analysis.recommendedService}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedRow(row)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview &amp; Cetak PDF
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Pratinjau PDF Profil Individu Rahasia */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-6 w-full max-w-4xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">
                Preview Profil Individu — {selectedRow.studentName}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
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
            >
              <p>
                <strong>Nama Peserta Didik:</strong> {selectedRow.studentName} |{" "}
                <strong>Kelas:</strong> {selectedRow.className} |{" "}
                <strong>Rekomendasi Layanan:</strong> {selectedRow.analysis.recommendedService} (
                {selectedRow.analysis.urgencyLabel})
              </p>

              <h3>1. Hasil Analisis Per Bidang</h3>
              <table>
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
              <table>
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

              <p style={{ fontStyle: "italic", fontSize: "10px" }}>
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
