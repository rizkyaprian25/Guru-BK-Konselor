"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus, Save, Trash2 } from "lucide-react";
import type { PaperSize, ProtaProsemEntry } from "@/contracts";
import { cachedFetchJson } from "@/core/offline/client-cache";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import {
  exportDocumentToDocx,
  type PaperOrientation,
} from "@/core/documents/docx-exporter";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast-provider";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  OfflineStatusBanner,
} from "@/components/ui/screen-states";

const SEMESTER_MONTHS: Record<"GANJIL" | "GENAP", string[]> = {
  GANJIL: ["Jul", "Ags", "Sep", "Okt", "Nov", "Des"],
  GENAP: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun"],
};

export default function ProtaProsemPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<ProtaProsemEntry[]>([]);
  const [activeSemester, setActiveSemester] = useState<"GANJIL" | "GENAP">("GANJIL");
  const [defaultAcademicYear, setDefaultAcademicYear] = useState("2026/2027");
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [progRes, schoolJson] = await Promise.all([
        fetch("/api/v1/program"),
        cachedFetchJson<{ success: boolean; data?: SchoolSettingsBundle }>(
          "/api/v1/school"
        ),
      ]);
      const progJson = await progRes.json();

      if (!progJson.success) {
        throw new Error(progJson.error?.message || "Gagal memuat PROTA/PROSEM.");
      }

      const loadedEntries: ProtaProsemEntry[] = progJson.data.protaEntries ?? [];
      setEntries(loadedEntries);
      if (progJson.data.programBk?.academicYear) {
        setDefaultAcademicYear(progJson.data.programBk.academicYear);
      }

      if (schoolJson.success && schoolJson.data) {
        const bundle = schoolJson.data;
        setSchoolMeta(buildDocumentMeta(bundle));
        if (bundle.netriSchool?.activeAcademicYear) {
          setDefaultAcademicYear(bundle.netriSchool.activeAcademicYear);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat PROTA/PROSEM.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const currentMonths = SEMESTER_MONTHS[activeSemester];

  const visibleEntries = useMemo(
    () =>
      entries
        .filter((e) => e.semester === activeSemester)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [entries, activeSemester]
  );

  function updateEntry(id: string, patch: Partial<ProtaProsemEntry>) {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }

  function toggleMonth(entryId: string, month: string) {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.id !== entryId) return e;
        const curr = { ...e.monthSchedule };
        if (curr[month]) {
          delete curr[month];
        } else {
          curr[month] = "v";
        }
        return { ...e, monthSchedule: curr };
      })
    );
  }

  function handleAddRow() {
    const nextOrder =
      entries.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1;
    const firstMonth = currentMonths[0];
    const newRow: ProtaProsemEntry = {
      id: crypto.randomUUID(),
      academicYear: defaultAcademicYear,
      semester: activeSemester,
      gradeLevel: "VII",
      sortOrder: nextOrder,
      developmentalAspect: "Kematangan Emosi & Sosial",
      serviceTopic: "Materi Layanan Bimbingan Baru",
      serviceType: "Bimbingan Klasikal",
      monthSchedule: { [firstMonth]: "v" },
    };
    setEntries((prev) => [...prev, newRow]);
    toast.info(`Baris baru ditambahkan untuk Semester ${activeSemester}.`);
  }

  function handleDeleteRow(id: string) {
    setEntries((prev) => prev.filter((item) => item.id !== id));
    toast.info("Baris materi layanan dihapus dari draf matriks.");
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/v1/program", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ protaEntries: entries }),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message || "Gagal menyimpan PROTA/PROSEM.");
      }
      toast.success("Matriks Prota & Prosem berhasil disimpan ke database.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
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
    await exportDocumentToDocx({
      filename: `Prota_Prosem_BK_${activeSemester}_${defaultAcademicYear.replace("/", "-")}`,
      paperSize: paperSize ?? schoolMeta.printSettings.paperSize,
      orientation: orientation ?? "landscape",
      kop: {
        agencyLine1: schoolMeta.kop.agencyLine1,
        agencyLine2: schoolMeta.kop.agencyLine2,
        schoolName: schoolMeta.kop.schoolName,
        schoolAddress: schoolMeta.kop.addressLine,
        schoolContact: schoolMeta.kop.contactLine,
        agencyLogoDataUri: schoolMeta.kop.agencyLogoDataUri,
        schoolLogoDataUri: schoolMeta.kop.schoolLogoDataUri,
      },
      documentTitle: `PROGRAM TAHUNAN & SEMESTER (PROTA / PROSEM) BK`,
      documentSubtitle: `Semester ${activeSemester} (${currentMonths[0]}–${currentMonths[currentMonths.length - 1]}) • Tahun Pelajaran ${defaultAcademicYear}`,
      blocks: [
        {
          type: "paragraph",
          body: `Distribusi layanan bimbingan dan konseling SMP Negeri 3 Cibungbulang pada Semester ${activeSemester} dirancang berdasarkan pemetaan kebutuhan peserta didik kelas VII, VIII, dan IX serta Standar Kompetensi Kemandirian Peserta Didik (SKKPD).`,
        },
        {
          type: "table",
          headers: ["No", "Kelas", "Aspek SKKPD", "Topik Layanan", "Jenis", ...currentMonths],
          rows: visibleEntries.map((row, idx) => [
            String(idx + 1),
            row.gradeLevel,
            row.developmentalAspect,
            row.serviceTopic,
            row.serviceType,
            ...currentMonths.map((m) => (row.monthSchedule[m] ? "✓" : "-")),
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
    toast.success(`Berkas Prota/Prosem Semester ${activeSemester} berhasil diunduh.`);
  }

  return (
    <div className="space-y-6">
      <OfflineStatusBanner />

      <PageHeader
        title="Program Tahunan & Semester (Prota / Prosem)"
        description="Atur penjadwalan layanan klasikal, kelompok, dan responsif per jenjang kelas serta distribusi bulan tiap semester secara terpadu."
        badge={`TA ${defaultAcademicYear}`}
        guide={{
          title: "Cara Mengelola Matriks Prota & Prosem",
          steps: [
            "Pilih tab Semester Ganjil atau Genap lalu centang bulan pelaksanaan pada setiap topik layanan.",
            "Klik Tambah Materi untuk menyisipkan topik baru, atau ikon tempat sampah untuk menghapus baris yang tidak diperlukan.",
            "Klik Simpan Matriks sebelum mengunduh dokumen resmi melalui Pratinjau di bagian bawah.",
          ],
        }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-bold text-slate-800 shadow-xs transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
            >
              <Plus className="h-4 w-4" />
              Tambah Materi
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Menyimpan..." : "Simpan Matriks"}
            </button>
          </div>
        }
      />

      {loading && <LoadingSkeleton rows={4} />}
      {!loading && error && <ErrorState message={error} onRetry={loadData} />}

      {!loading && !error && (
        <div className="space-y-6">
          {/* Switcher Semester */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-white p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[var(--brand-primary)]" />
              <span className="text-sm font-bold text-slate-700">Pilih Semester:</span>
              <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setActiveSemester("GANJIL")}
                  className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                    activeSemester === "GANJIL"
                      ? "bg-[var(--brand-primary)] text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Ganjil (Jul–Des)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSemester("GENAP")}
                  className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                    activeSemester === "GENAP"
                      ? "bg-[var(--brand-primary)] text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Genap (Jan–Jun)
                </button>
              </div>
            </div>
            <p className="text-sm text-slate-500">
              {visibleEntries.length} materi layanan pada Semester {activeSemester}
            </p>
          </div>

          {/* Tabel Input Interaktif */}
          {visibleEntries.length === 0 ? (
            <EmptyState
              title={`Belum ada materi di Semester ${activeSemester}`}
              description="Klik tombol Tambah Materi untuk menyusun jadwal program semester ini."
              actionLabel="Tambah Materi"
              onAction={handleAddRow}
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-xs">
              <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="min-w-[130px] px-3.5 py-3">Jenjang</th>
                    <th className="min-w-[190px] px-3.5 py-3">Aspek SKKPD</th>
                    <th className="min-w-[200px] px-3.5 py-3">Materi / Topik Layanan</th>
                    <th className="min-w-[160px] px-3.5 py-3">Jenis Layanan</th>
                    {currentMonths.map((m) => (
                      <th key={m} className="px-2 py-3 text-center">
                        {m}
                      </th>
                    ))}
                    <th className="px-3 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visibleEntries.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-3.5 py-2.5">
                        <select
                          aria-label="Pilih jenjang kelas"
                          value={row.gradeLevel}
                          onChange={(e) =>
                            updateEntry(row.id, {
                              gradeLevel: e.target.value as "VII" | "VIII" | "IX",
                            })
                          }
                          className="min-h-[42px] rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-bold text-slate-900"
                        >
                          <option value="VII">Kelas VII</option>
                          <option value="VIII">Kelas VIII</option>
                          <option value="IX">Kelas IX</option>
                        </select>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <input
                          aria-label="Aspek SKKPD"
                          value={row.developmentalAspect}
                          onChange={(e) =>
                            updateEntry(row.id, { developmentalAspect: e.target.value })
                          }
                          className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900"
                        />
                      </td>
                      <td className="px-3.5 py-2.5">
                        <input
                          aria-label="Topik layanan"
                          value={row.serviceTopic}
                          onChange={(e) =>
                            updateEntry(row.id, { serviceTopic: e.target.value })
                          }
                          className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-900"
                        />
                      </td>
                      <td className="px-3.5 py-2.5">
                        <input
                          aria-label="Jenis layanan"
                          value={row.serviceType}
                          onChange={(e) =>
                            updateEntry(row.id, { serviceType: e.target.value })
                          }
                          className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700"
                        />
                      </td>
                      {currentMonths.map((m) => (
                        <td key={m} className="px-2 py-2.5 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${row.serviceTopic} bulan ${m}`}
                            checked={Boolean(row.monthSchedule[m])}
                            onChange={() => toggleMonth(row.id, m)}
                            className="h-5 w-5 cursor-pointer rounded accent-[var(--brand-primary)]"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          aria-label={`Hapus baris ${row.serviceTopic}`}
                          onClick={() => handleDeleteRow(row.id)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pratinjau Cetak & Ekspor .docx */}
          {schoolMeta && (
            <PaperPreview
              title={`MATRIKS PROTA & PROSEM BK — SEMESTER ${activeSemester}`}
              subtitle={`SMP Negeri 3 Cibungbulang • Tahun Pelajaran ${defaultAcademicYear}`}
              kop={schoolMeta.kop}
              signature={schoolMeta.signature}
              initialPaperSize={schoolMeta.printSettings.paperSize}
              initialOrientation="landscape"
              onExportDocx={handleExportDocx}
            >
              <table className="w-full border-collapse border border-black text-left text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-black px-2 py-1 text-center">No</th>
                    <th className="border border-black px-2 py-1 text-center">Kelas</th>
                    <th className="border border-black px-2 py-1">Aspek SKKPD</th>
                    <th className="border border-black px-2 py-1">Topik Layanan</th>
                    <th className="border border-black px-2 py-1">Jenis</th>
                    {currentMonths.map((m) => (
                      <th key={m} className="border border-black px-1.5 py-1 text-center">
                        {m}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleEntries.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="border border-black px-2 py-1 text-center">
                        {idx + 1}
                      </td>
                      <td className="border border-black px-2 py-1 text-center font-bold">
                        {row.gradeLevel}
                      </td>
                      <td className="border border-black px-2 py-1">
                        {row.developmentalAspect}
                      </td>
                      <td className="border border-black px-2 py-1">{row.serviceTopic}</td>
                      <td className="border border-black px-2 py-1">{row.serviceType}</td>
                      {currentMonths.map((m) => (
                        <td
                          key={m}
                          className="border border-black px-1.5 py-1 text-center font-bold"
                        >
                          {row.monthSchedule[m] ? "✓" : ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </PaperPreview>
          )}
        </div>
      )}
    </div>
  );
}
