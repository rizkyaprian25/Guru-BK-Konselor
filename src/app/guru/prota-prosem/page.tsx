"use client";

import { useCallback, useEffect, useState } from "react";
import { Save } from "lucide-react";
import type { ProtaProsemEntry } from "@/contracts";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

const MONTHS = ["Jul", "Ags", "Sep", "Okt", "Nov", "Des"] as const;

// Halaman Program Tahunan (Prota) & Program Semester (Prosem) dengan matriks bulan Jul-Des
export default function GuruProtaProsemPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [entries, setEntries] = useState<ProtaProsemEntry[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [progRes, schRes] = await Promise.all([
        fetch("/api/v1/program"),
        fetch("/api/v1/school"),
      ]);
      const [progJson, schJson] = await Promise.all([progRes.json(), schRes.json()]);
      if (!progJson.success || !schJson.success) {
        throw new Error("Gagal memuat matriks Prota & Prosem.");
      }
      setEntries(progJson.data.protaEntries);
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

  function updateMonthCell(entryId: string, month: string, value: string) {
    setEntries((prev) =>
      prev.map((row) =>
        row.id === entryId
          ? {
              ...row,
              monthSchedule: {
                ...row.monthSchedule,
                [month]: value,
              },
            }
          : row
      )
    );
  }

  async function handleSave() {
    setSaving(true);
    try {
      await fetch("/api/v1/program", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ protaEntries: entries }),
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Data Prota tidak tersedia."}
        onRetry={() => void loadData()}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Program Tahunan &amp; Semester (Prota/Prosem)</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Isi minggu pelaksanaan (misal `1`, `2`, `v`) pada tiap bulan, lalu cetak PDF atau Word.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
        >
          <Save className="h-4 w-4" />
          {saving ? "Menyimpan..." : "Simpan Matriks"}
        </button>
      </div>

      {/* Editor Matriks */}
      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] uppercase text-[var(--text-secondary)]">
              <th className="py-2 pr-3">Kelas</th>
              <th className="py-2 pr-3">Materi Layanan</th>
              {MONTHS.map((m) => (
                <th key={m} className="px-1.5 py-2 text-center">
                  {m}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {entries.map((row) => (
              <tr key={row.id}>
                <td className="py-2.5 pr-3 font-semibold">{row.gradeLevel}</td>
                <td className="py-2.5 pr-3">
                  <div className="font-medium">{row.serviceTopic}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {row.developmentalAspect}
                  </div>
                </td>
                {MONTHS.map((m) => (
                  <td key={m} className="px-1 py-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={row.monthSchedule[m] ?? ""}
                      onChange={(e) => updateMonthCell(row.id, m, e.target.value)}
                      className="w-12 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-1.5 py-1 text-center text-xs"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PaperPreview
        title="PROGRAM TAHUNAN & SEMESTER LAYANAN BIMBINGAN DAN KONSELING"
        subtitle={`TAHUN PELAJARAN ${schoolBundle.netriSchool.activeAcademicYear}`}
        kop={docMeta.kop}
        signature={docMeta.signature}
        initialPaperSize={docMeta.printSettings.paperSize}
        onExportDocx={async (paperSize, cityAndDate) => {
          await exportDocumentToDocx({
            filename: "Prota_Prosem_BK_SMP",
            paperSize,
            kop: {
              agencyLine1: docMeta.kop.agencyLine1,
              agencyLine2: docMeta.kop.agencyLine2,
              schoolName: docMeta.kop.schoolName,
              schoolAddress: docMeta.kop.addressLine,
              schoolContact: docMeta.kop.contactLine,
            },
            documentTitle: "PROGRAM TAHUNAN & SEMESTER BIMBINGAN KONSELING",
            documentSubtitle: `TAHUN PELAJARAN ${schoolBundle.netriSchool.activeAcademicYear}`,
            paragraphs: [],
            table: {
              headers: ["No", "Kelas", "Materi Layanan", ...MONTHS],
              rows: entries.map((r, i) => [
                String(i + 1),
                r.gradeLevel,
                r.serviceTopic,
                ...MONTHS.map((m) => r.monthSchedule[m] ?? ""),
              ]),
            },
            signature: {
              ...docMeta.signature,
              cityAndDate,
            },
          });
        }}
      >
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Kelas</th>
              <th>Aspek Perkembangan &amp; Materi</th>
              {MONTHS.map((m) => (
                <th key={m}>{m}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((row, idx) => (
              <tr key={row.id}>
                <td>{idx + 1}</td>
                <td>{row.gradeLevel}</td>
                <td>
                  <strong>{row.serviceTopic}</strong>
                  <br />
                  <span>{row.developmentalAspect}</span>
                </td>
                {MONTHS.map((m) => (
                  <td key={m} style={{ textAlign: "center" }}>
                    {row.monthSchedule[m] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>
    </div>
  );
}
