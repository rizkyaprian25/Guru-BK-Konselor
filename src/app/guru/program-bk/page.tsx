"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, CheckCircle2 } from "lucide-react";
import type { ClassNeedProfile, ProgramBkDocument } from "@/contracts";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

// Split-Screen Live Editor + Live Preview PDF & DOCX Program BK Tahunan/Semesteran
export default function GuruProgramBkPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [programBk, setProgramBk] = useState<ProgramBkDocument | null>(null);
  const [classProfiles, setClassProfiles] = useState<ClassNeedProfile[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [progRes, imuRes, schRes] = await Promise.all([
        fetch("/api/v1/program"),
        fetch("/api/v1/assessments/imupd"),
        fetch("/api/v1/school"),
      ]);
      const [progJson, imuJson, schJson] = await Promise.all([
        progRes.json(),
        imuRes.json(),
        schRes.json(),
      ]);

      if (!progJson.success || !schJson.success) {
        throw new Error("Gagal memuat dokumen Program BK.");
      }

      setProgramBk(progJson.data.programBk);
      setClassProfiles(imuJson.success ? imuJson.data.classProfiles : []);
      setSchoolBundle(schJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSave() {
    if (!programBk) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await fetch("/api/v1/program", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programBk: {
            visionMissionHtml: programBk.visionMissionHtml,
            needDescriptionHtml: programBk.needDescriptionHtml,
          },
        }),
      });
      if (res.ok) setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !programBk || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Dokumen Program BK belum tersedia."}
        onRetry={() => void loadData()}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Program Bimbingan &amp; Konseling</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Editor langsung di kiri &amp; pratinjau dokumen otomatis dari hasil IMU-PD di kanan.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
        >
          <Save className="h-4 w-4" />
          {saving ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-900">
          <CheckCircle2 className="h-4 w-4" />
          Program BK berhasil disimpan dan diperbarui di pratinjau.
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Panel Editor Kiri */}
        <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 xl:col-span-5">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold">A. Visi &amp; Misi Sekolah / BK</span>
            <textarea
              rows={7}
              value={programBk.visionMissionHtml}
              onChange={(e) =>
                setProgramBk({ ...programBk, visionMissionHtml: e.target.value })
              }
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3 text-xs leading-relaxed"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold">B. Deskripsi Kebutuhan (Berbasis IMU-PD)</span>
            <textarea
              rows={7}
              value={programBk.needDescriptionHtml}
              onChange={(e) =>
                setProgramBk({ ...programBk, needDescriptionHtml: e.target.value })
              }
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3 text-xs leading-relaxed"
            />
          </label>
        </section>

        {/* Panel Live Preview Kanan */}
        <section className="xl:col-span-7">
          <PaperPreview
            title="PROGRAM BIMBINGAN DAN KONSELING"
            subtitle={`TAHUN PELAJARAN ${programBk.academicYear} — SEMESTER ${programBk.semester}`}
            kop={docMeta.kop}
            signature={docMeta.signature}
            initialPaperSize={docMeta.printSettings.paperSize}
            onExportDocx={async (paperSize, cityAndDate) => {
              await exportDocumentToDocx({
                filename: `Program_BK_${programBk.academicYear.replace("/", "-")}`,
                paperSize,
                kop: {
                  agencyLine1: docMeta.kop.agencyLine1,
                  agencyLine2: docMeta.kop.agencyLine2,
                  schoolName: docMeta.kop.schoolName,
                  schoolAddress: docMeta.kop.addressLine,
                  schoolContact: docMeta.kop.contactLine,
                },
                documentTitle: "PROGRAM BIMBINGAN DAN KONSELING",
                documentSubtitle: `TAHUN PELAJARAN ${programBk.academicYear} — SEMESTER ${programBk.semester}`,
                paragraphs: [
                  { heading: "A. Visi dan Misi", body: programBk.visionMissionHtml },
                  { heading: "B. Deskripsi Kebutuhan Peserta Didik", body: programBk.needDescriptionHtml },
                ],
                table: {
                  headers: ["Kelas", "Responden", "Pribadi", "Sosial", "Belajar", "Karir"],
                  rows: classProfiles.map((cp) => [
                    cp.className,
                    `${cp.respondentCount}/${cp.totalStudents}`,
                    `${cp.averagePercentageByDomain.pribadi}%`,
                    `${cp.averagePercentageByDomain.sosial}%`,
                    `${cp.averagePercentageByDomain.belajar}%`,
                    `${cp.averagePercentageByDomain.karir}%`,
                  ]),
                },
                signature: {
                  ...docMeta.signature,
                  cityAndDate,
                },
              });
            }}
          >
            <h3>A. Visi dan Misi</h3>
            <p style={{ whiteSpace: "pre-line" }}>{programBk.visionMissionHtml}</p>

            <h3>B. Deskripsi Kebutuhan (Hasil Asesmen IMU-PD)</h3>
            <p style={{ whiteSpace: "pre-line" }}>{programBk.needDescriptionHtml}</p>

            <h3>C. Rekapitulasi Kebutuhan Per Kelas</h3>
            <table>
              <thead>
                <tr>
                  <th>Kelas</th>
                  <th>Responden</th>
                  <th>Pribadi</th>
                  <th>Sosial</th>
                  <th>Belajar</th>
                  <th>Karir</th>
                </tr>
              </thead>
              <tbody>
                {classProfiles.map((cp) => (
                  <tr key={cp.classId}>
                    <td>{cp.className}</td>
                    <td>
                      {cp.respondentCount}/{cp.totalStudents}
                    </td>
                    <td>{cp.averagePercentageByDomain.pribadi}%</td>
                    <td>{cp.averagePercentageByDomain.sosial}%</td>
                    <td>{cp.averagePercentageByDomain.belajar}%</td>
                    <td>{cp.averagePercentageByDomain.karir}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </PaperPreview>
        </section>
      </div>
    </div>
  );
}
