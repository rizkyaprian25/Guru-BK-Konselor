"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupportAssessmentResult, SupportInstrumentType } from "@/contracts";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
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

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [resSupp, resSch] = await Promise.all([
        fetch("/api/v1/assessments/support"),
        fetch("/api/v1/school"),
      ]);
      const [jsonSupp, jsonSch] = await Promise.all([resSupp.json(), resSch.json()]);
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
  const filtered = responses.filter((r) => r.instrumentType === activeTab);
  const docMeta = buildDocumentMeta(schoolBundle);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Instrumen Pendukung Siswa SMP"
        description="Hasil pemetaan otomatis untuk bimbingan pemilihan SMA/SMK/MA, gaya belajar VAK, ekstrakurikuler, dan tipe kepribadian."
      />

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.key
                ? "bg-[var(--brand-primary)] text-white"
                : "border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada siswa yang mengisi instrumen ini"
          description="Arahkan siswa kelas VII–IX membuka Portal Siswa (/akses-siswa) bagian Tes Minat & Gaya Belajar."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((row) => (
              <article
                key={row.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold">{row.studentName}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">Kelas {row.className}</p>
                  </div>
                  <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-bold text-[var(--brand-primary)]">
                    {row.result.dominantCode}
                  </span>
                </div>
                <div className="mt-3 text-sm font-semibold">{row.result.dominantLabel}</div>
                {row.result.secondaryLabel && (
                  <div className="text-xs text-[var(--text-secondary)]">
                    Pendukung: {row.result.secondaryLabel}
                  </div>
                )}
                <p className="mt-3 rounded-xl bg-[var(--surface-canvas)] p-3 text-xs leading-relaxed">
                  {row.result.smpRecommendation}
                </p>
              </article>
            ))}
          </div>

          <PaperPreview
            title={activeTabMeta.docTitle}
            subtitle={`TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear} — SEMESTER ${schoolBundle.netriSchool.activeSemester}`}
            kop={docMeta.kop}
            signature={docMeta.signature}
            initialPaperSize={docMeta.printSettings.paperSize}
            onExportDocx={async (paperSize, cityAndDate) => {
              await exportDocumentToDocx({
                filename: `Rekap_${activeTab}_SMP`,
                paperSize,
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
                paragraphs: [],
                table: {
                  headers: ["No", "Nama Siswa", "Kelas", "Dominan", "Rekomendasi SMP"],
                  rows: filtered.map((r, i) => [
                    String(i + 1),
                    r.studentName,
                    r.className,
                    `${r.result.dominantCode} (${r.result.dominantLabel})`,
                    r.result.smpRecommendation,
                  ]),
                },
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
