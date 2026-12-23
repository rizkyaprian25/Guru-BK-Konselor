"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import type { ImuPdItem, NetriClass, PaperSize, ProtaProsemEntry } from "@/contracts";
import { cachedFetchJson } from "@/core/offline/client-cache";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import {
  exportDocumentToDocx,
  type PaperOrientation,
} from "@/core/documents/docx-exporter";
import {
  buildActionPlanPopBkDocxPayload,
  buildProtaProsemPopBkDocxPayload,
  buildSilabusDanTemaTopikDocxPayload,
} from "@/core/documents/official-builders";
import {
  buildPopBkYearlyScheduleRows,
  buildProgramAnalytics,
  generateAutoProtaEntries,
  type AnalyticsResponseInput,
} from "@/core/domain/program-generator";
import { SKKPD_ITEMS_BY_GRADE, type TargetGrade } from "@/core/domain/skkpd-curriculum";
import { PaperPreview } from "@/components/documents/paper-preview";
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
  const [viewTab, setViewTab] = useState<"matriks" | "action_plan" | "silabus">("matriks");
  const [syllabusGrade, setSyllabusGrade] = useState<TargetGrade>("VII");

  const [entries, setEntries] = useState<ProtaProsemEntry[]>([]);
  const [activeSemester, setActiveSemester] = useState<"GANJIL" | "GENAP">("GANJIL");
  const [defaultAcademicYear, setDefaultAcademicYear] = useState("2026/2027");
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [itemsByGrade, setItemsByGrade] = useState<Record<TargetGrade, ImuPdItem[]>>({
    VII: [],
    VIII: [],
    IX: [],
  });
  const [responses, setResponses] = useState<AnalyticsResponseInput[]>([]);
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [progRes, imuRes, schoolJson, ovJson] = await Promise.all([
        fetch("/api/v1/program"),
        fetch("/api/v1/assessments/imupd"),
        cachedFetchJson<{ success: boolean; data?: SchoolSettingsBundle }>("/api/v1/school"),
        cachedFetchJson<{ success: boolean; data?: { classes?: NetriClass[] } }>(
          "/api/v1/netri/overview"
        ),
      ]);
      const [progJson, imuJson] = await Promise.all([progRes.json(), imuRes.json()]);

      if (!progJson.success) {
        throw new Error(progJson.error?.message || "Gagal memuat PROTA/PROSEM.");
      }

      setEntries(progJson.data.protaEntries ?? []);
      if (progJson.data.programBk?.academicYear) {
        setDefaultAcademicYear(progJson.data.programBk.academicYear);
      }

      if (imuJson.success && imuJson.data) {
        setItemsByGrade(
          imuJson.data.itemsByGrade ?? {
            VII: imuJson.data.items ?? [],
            VIII: imuJson.data.items ?? [],
            IX: imuJson.data.items ?? [],
          }
        );
        setResponses(imuJson.data.responses ?? []);
      }

      if (ovJson.success && ovJson.data?.classes) {
        setClasses(ovJson.data.classes);
      }

      if (schoolJson.success && schoolJson.data) {
        setSchoolMeta(buildDocumentMeta(schoolJson.data));
        if (schoolJson.data.netriSchool?.activeAcademicYear) {
          setDefaultAcademicYear(schoolJson.data.netriSchool.activeAcademicYear);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat PROTA/PROSEM.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  const analytics = useMemo(
    () => buildProgramAnalytics(itemsByGrade, responses, classes),
    [itemsByGrade, responses, classes]
  );

  const currentMonths = SEMESTER_MONTHS[activeSemester];

  const visibleEntries = useMemo(
    () =>
      entries
        .filter((e) => e.semester === activeSemester)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [entries, activeSemester]
  );

  const syllabusRows = useMemo(() => {
    const dbItems = itemsByGrade[syllabusGrade];
    if (dbItems && dbItems.length >= 20) return dbItems;
    return SKKPD_ITEMS_BY_GRADE[syllabusGrade];
  }, [itemsByGrade, syllabusGrade]);

  const schedulePreviewRows = useMemo(
    () => buildPopBkYearlyScheduleRows(entries, activeSemester),
    [entries, activeSemester]
  );

  const temaTopikPreviewRows = useMemo(() => {
    const aspectOrder: string[] = [];
    const grouped = new Map<
      string,
      { tataran: string; entries: Array<{ domain: string; materi: string }> }
    >();
    for (const it of syllabusRows) {
      const aspek = it.aspekPerkembangan || "Pengembangan Diri";
      if (!grouped.has(aspek)) {
        aspectOrder.push(aspek);
        grouped.set(aspek, {
          tataran: it.tataranInternalisasi || it.alurCapaian || "-",
          entries: [],
        });
      }
      grouped.get(aspek)?.entries.push({
        domain: it.domain.toUpperCase(),
        materi: it.materiLayanan,
      });
    }
    const rows: Array<{ aspek: string; tataran: string; domain: string; materi: string; key: string }> = [];
    aspectOrder.forEach((aspek) => {
      const bucket = grouped.get(aspek);
      if (!bucket) return;
      bucket.entries.forEach((entry, idx) => {
        rows.push({
          key: `${aspek}-${idx}-${entry.materi}`,
          aspek: idx === 0 ? aspek : "",
          tataran: idx === 0 ? bucket.tataran : "",
          domain: entry.domain,
          materi: entry.materi,
        });
      });
    });
    return rows;
  }, [syllabusRows]);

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

  function handleAutoGenerate() {
    const generated = generateAutoProtaEntries(
      defaultAcademicYear,
      analytics.classTopicRankings,
      itemsByGrade
    );
    if (generated.length === 0) {
      toast.error("Bank soal belum tersedia untuk menyusun jadwal otomatis.");
      return;
    }
    setEntries(generated);
    toast.success(
      `Berhasil menyusun ${generated.length} jadwal Prota/Prosem (Ganjil & Genap) dari prioritas jawaban siswa. Klik Simpan Matriks untuk menyimpan.`
    );
  }

  function handleAddRow() {
    const nextOrder = entries.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1;
    const firstMonth = currentMonths[0];
    setEntries((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        academicYear: defaultAcademicYear,
        semester: activeSemester,
        gradeLevel: "VII",
        sortOrder: nextOrder,
        developmentalAspect: "Kematangan Emosi",
        serviceTopic: "Materi Layanan Bimbingan Baru",
        serviceType: "Bimbingan Klasikal",
        monthSchedule: { [firstMonth]: "v" },
      },
    ]);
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

  async function handleExportMatriksDocx(
    paperSize?: PaperSize,
    cityAndDate?: string,
    orientation?: PaperOrientation
  ) {
    if (!schoolMeta) return;
    await exportDocumentToDocx(
      buildProtaProsemPopBkDocxPayload({
        academicYear: defaultAcademicYear,
        semester: activeSemester,
        protaEntries: entries,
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
        signature: {
          ...schoolMeta.signature,
          cityAndDate:
            cityAndDate ||
            `${schoolMeta.signature.cityName}, ${formatIndonesianDate(new Date().toISOString())}`,
        },
      })
    );
    toast.success(`Berkas Prota/Prosem Tabel 11 POP BK Semester ${activeSemester} berhasil diunduh.`);
  }

  async function handleExportActionPlanDocx(
    paperSize?: PaperSize,
    cityAndDate?: string,
    orientation?: PaperOrientation
  ) {
    if (!schoolMeta) return;
    await exportDocumentToDocx(
      buildActionPlanPopBkDocxPayload({
        academicYear: defaultAcademicYear,
        analytics,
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
        signature: {
          ...schoolMeta.signature,
          cityAndDate:
            cityAndDate ||
            `${schoolMeta.signature.cityName}, ${formatIndonesianDate(new Date().toISOString())}`,
        },
      })
    );
    toast.success("Berkas Rencana Operasional (Action Plan 4 Komponen POP BK) .docx berhasil diunduh.");
  }

  async function handleExportSyllabusDocx(
    paperSize?: PaperSize,
    cityAndDate?: string,
    orientation?: PaperOrientation
  ) {
    if (!schoolMeta) return;
    await exportDocumentToDocx(
      buildSilabusDanTemaTopikDocxPayload({
        academicYear: defaultAcademicYear,
        gradeLevel: syllabusGrade,
        items: syllabusRows,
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
        signature: {
          ...schoolMeta.signature,
          cityAndDate:
            cityAndDate ||
            `${schoolMeta.signature.cityName}, ${formatIndonesianDate(new Date().toISOString())}`,
        },
      })
    );
    toast.success(`Silabus & Tema/Topik Kelas ${syllabusGrade} (.docx) berhasil diunduh.`);
  }

  return (
    <div className="space-y-6">
      <OfflineStatusBanner />

      <PageHeader
        title="Prota, Prosem & Layanan Operasional (POP BK)"
        description="Kelola matriks tahunan/semesteran otomatis dari hasil angket, Rencana Operasional (Action Plan Tabel 10 POP BK), serta Silabus resmi per tingkat (VII/VIII/IX)."
        badge={`TA ${defaultAcademicYear}`}
        guide={{
          title: "Cara Menggunakan Layanan Operasional",
          steps: [
            "Di tab Matriks Prota & Prosem, klik 'Susun Otomatis dari Hasil Angket' untuk mengisi jadwal prioritas Ganjil & Genap secara instan.",
            "Buka tab Rencana Operasional (Action Plan) untuk melihat dan mencetak Tabel 10 POP BK SMP berdasarkan hasil jawaban siswa.",
            "Buka tab Silabus per Tingkat untuk mencetak silabus 30 materi resmi Kelas VII, VIII, atau IX.",
          ],
        }}
      />

      {/* 3 Tab Utama */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "matriks", label: "1. Matriks Prota & Prosem" },
          { key: "action_plan", label: `2. Rencana Operasional / Action Plan (${analytics.actionPlanRows.length})` },
          { key: "silabus", label: "3. Silabus per Tingkat (VII / VIII / IX)" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setViewTab(t.key as "matriks" | "action_plan" | "silabus")}
            className={`min-h-[42px] rounded-xl border px-4 text-sm font-semibold ${
              viewTab === t.key
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-subtle)] bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <LoadingSkeleton rows={4} />}
      {!loading && error && <ErrorState message={error} onRetry={() => void loadData()} />}

      {!loading && !error && viewTab === "matriks" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              {(["GANJIL", "GENAP"] as const).map((sem) => (
                <button
                  key={sem}
                  type="button"
                  onClick={() => setActiveSemester(sem)}
                  className={`min-h-[38px] rounded-lg px-4 text-sm font-semibold ${
                    activeSemester === sem
                      ? "bg-white text-[var(--brand-primary)] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {sem === "GANJIL" ? "Ganjil (Jul–Des)" : "Genap (Jan–Jun)"}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleAutoGenerate}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-bold text-[var(--brand-primary)] hover:bg-blue-100"
              >
                <Sparkles className="h-4 w-4" />
                Susun Otomatis dari Hasil Angket
              </button>
              <button
                type="button"
                onClick={handleAddRow}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" /> Tambah Materi
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan Matriks"}
              </button>
            </div>
          </div>

          <section className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
            {visibleEntries.length === 0 ? (
              <EmptyState
                title={`Belum ada materi Semester ${activeSemester}`}
                description="Klik 'Susun Otomatis dari Hasil Angket' atau 'Tambah Materi' untuk mulai menyusun jadwal."
              />
            ) : (
              <table className="w-full min-w-[920px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="w-20 py-2 pr-2">Kelas</th>
                    <th className="w-48 py-2 pr-2">Aspek Perkembangan</th>
                    <th className="py-2 pr-2">Materi Layanan</th>
                    <th className="w-40 py-2 pr-2">Strategi</th>
                    {currentMonths.map((m) => (
                      <th key={m} className="w-11 py-2 text-center">
                        {m}
                      </th>
                    ))}
                    <th className="w-10 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleEntries.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 pr-2">
                        <select
                          value={row.gradeLevel}
                          onChange={(e) =>
                            updateEntry(row.id, {
                              gradeLevel: e.target.value as "VII" | "VIII" | "IX",
                            })
                          }
                          className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold"
                        >
                          <option value="VII">VII</option>
                          <option value="VIII">VIII</option>
                          <option value="IX">IX</option>
                        </select>
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={row.developmentalAspect}
                          onChange={(e) =>
                            updateEntry(row.id, { developmentalAspect: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={row.serviceTopic}
                          onChange={(e) => updateEntry(row.id, { serviceTopic: e.target.value })}
                          className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={row.serviceType}
                          onChange={(e) => updateEntry(row.id, { serviceType: e.target.value })}
                          className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                        />
                      </td>
                      {currentMonths.map((m) => (
                        <td key={m} className="py-2 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(row.monthSchedule[m])}
                            onChange={() => toggleMonth(row.id, m)}
                            className="h-4 w-4 accent-[var(--brand-primary)]"
                          />
                        </td>
                      ))}
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          aria-label={`Hapus baris ${row.serviceTopic}`}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {schoolMeta && (
            <PaperPreview
              title={`MATRIKS PROTA & PROSEM — SEMESTER ${activeSemester}`}
              subtitle={`Format Tabel 11 POP BK SMP (Persiapan, Pelaksanaan & Evaluasi) • Tahun Ajaran ${defaultAcademicYear}`}
              kop={schoolMeta.kop}
              signature={schoolMeta.signature}
              initialPaperSize={schoolMeta.printSettings.paperSize}
              initialOrientation="landscape"
              onExportDocx={handleExportMatriksDocx}
            >
              <table className="compact-table w-full border-collapse border border-black text-left text-[10px]">
                <thead>
                  <tr>
                    <th className="border border-black bg-slate-100 px-1.5 py-1">No</th>
                    <th className="border border-black bg-slate-100 px-1.5 py-1">Kelompok</th>
                    <th className="border border-black bg-slate-100 px-1.5 py-1">Kls</th>
                    <th className="border border-black bg-slate-100 px-1.5 py-1">Aspek / Kegiatan</th>
                    <th className="border border-black bg-slate-100 px-1.5 py-1">Topik / Materi Layanan</th>
                    <th className="border border-black bg-slate-100 px-1.5 py-1">Strategi</th>
                    {currentMonths.map((m) => (
                      <th key={m} className="border border-black bg-slate-100 px-1.5 py-1 text-center">
                        {m}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {schedulePreviewRows.map((r, idx) => (
                    <tr key={`${r.group}-${r.topic}-${idx}`}>
                      <td className="border border-black px-1.5 py-1 text-center">{idx + 1}</td>
                      <td className="border border-black px-1.5 py-1 text-[9px] font-semibold">{r.group}</td>
                      <td className="border border-black px-1.5 py-1 text-center">{r.gradeLevel}</td>
                      <td className="border border-black px-1.5 py-1">{r.aspect}</td>
                      <td className="border border-black px-1.5 py-1">{r.topic}</td>
                      <td className="border border-black px-1.5 py-1">{r.strategy}</td>
                      {currentMonths.map((m) => (
                        <td key={m} className="border border-black px-1.5 py-1 text-center font-bold">
                          {r.monthSchedule[m] ? "✓" : ""}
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

      {!loading && !error && viewTab === "action_plan" && schoolMeta && (
        <PaperPreview
          title="RENCANA OPERASIONAL (ACTION PLAN) BIMBINGAN DAN KONSELING"
          subtitle={`Format Tabel 10 POP BK SMP • Disusun Otomatis dari Hasil Angket (${analytics.totalRespondents} responden)`}
          kop={schoolMeta.kop}
          signature={schoolMeta.signature}
          initialPaperSize={schoolMeta.printSettings.paperSize}
          initialOrientation="landscape"
          onExportDocx={handleExportActionPlanDocx}
        >
          <table className="compact-table w-full border-collapse border border-black text-left text-[10px]">
            <thead>
              <tr>
                <th className="border border-black bg-slate-100 px-1.5 py-1">Bidang</th>
                <th className="border border-black bg-slate-100 px-1.5 py-1">Tujuan Layanan</th>
                <th className="border border-black bg-slate-100 px-1.5 py-1">Komponen</th>
                <th className="border border-black bg-slate-100 px-1.5 py-1">Strategi</th>
                <th className="border border-black bg-slate-100 px-1.5 py-1">Kls</th>
                <th className="border border-black bg-slate-100 px-1.5 py-1">Materi</th>
                <th className="border border-black bg-slate-100 px-1.5 py-1">Metode</th>
                <th className="border border-black bg-slate-100 px-1.5 py-1">Media</th>
                <th className="border border-black bg-slate-100 px-1.5 py-1">Evaluasi</th>
              </tr>
            </thead>
            <tbody>
              {analytics.actionPlanRows.map((r, i) => (
                <tr key={`${r.kelas}-${r.materi}-${i}`}>
                  <td className="border border-black px-1.5 py-1 font-semibold uppercase">{r.bidang}</td>
                  <td className="border border-black px-1.5 py-1">{r.tujuanLayanan}</td>
                  <td className="border border-black px-1.5 py-1">{r.komponen}</td>
                  <td className="border border-black px-1.5 py-1">{r.strategi}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{r.kelas}</td>
                  <td className="border border-black px-1.5 py-1 font-medium">
                    {r.materi} {r.priorityPct > 0 ? `(${r.priorityPct}%)` : ""}
                  </td>
                  <td className="border border-black px-1.5 py-1">{r.metode}</td>
                  <td className="border border-black px-1.5 py-1">{r.media}</td>
                  <td className="border border-black px-1.5 py-1">{r.evaluasi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </PaperPreview>
      )}

      {!loading && !error && viewTab === "silabus" && schoolMeta && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[var(--brand-primary)]" />
            <span className="text-sm font-semibold text-slate-700">Pilih Silabus Tingkat:</span>
            {(["VII", "VIII", "IX"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSyllabusGrade(g)}
                className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-bold ${
                  syllabusGrade === g
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                Kelas {g}
              </button>
            ))}
          </div>

            <PaperPreview
              title={`SILABUS LAYANAN PROGRAM BIMBINGAN DAN KONSELING — KELAS ${syllabusGrade}`}
              subtitle={`Komponen Program: Layanan Dasar • Tahun Ajaran ${defaultAcademicYear} (${syllabusRows.length} Materi)`}
              kop={schoolMeta.kop}
              signature={schoolMeta.signature}
              initialPaperSize={schoolMeta.printSettings.paperSize}
              initialOrientation="landscape"
              onExportDocx={handleExportSyllabusDocx}
            >
              <table className="compact-table w-full border-collapse border border-black text-left text-[10px]">
                <thead>
                  <tr>
                    <th className="w-[18%] border border-black bg-slate-100 px-1.5 py-1">Aspek Perkembangan</th>
                    <th className="w-[24%] border border-black bg-slate-100 px-1.5 py-1">Alur Capaian Layanan BK</th>
                    <th className="w-[26%] border border-black bg-slate-100 px-1.5 py-1">Tataran Internalisasi Tujuan</th>
                    <th className="w-[10%] border border-black bg-slate-100 px-1.5 py-1">Bidang</th>
                    <th className="w-[22%] border border-black bg-slate-100 px-1.5 py-1">Materi Layanan</th>
                  </tr>
                </thead>
                <tbody>
                  {syllabusRows.map((r, i) => (
                    <tr key={`${r.itemNumber}-${i}`}>
                      <td className="border border-black px-1.5 py-1 font-semibold">{r.aspekPerkembangan || "-"}</td>
                      <td className="border border-black px-1.5 py-1">{r.alurCapaian || "-"}</td>
                      <td className="border border-black px-1.5 py-1">{r.tataranInternalisasi || "-"}</td>
                      <td className="border border-black px-1.5 py-1 uppercase">{r.domain}</td>
                      <td className="border border-black px-1.5 py-1 font-medium">{r.materiLayanan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="doc-page-break pt-5">
                <div className="screen-only-divider mb-3 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-400">
                  — Halaman Baru: Tabel 2 Tema/Topik Layanan BK —
                </div>
                <h3 className="!text-center text-[14px] font-bold uppercase underline">
                  TEMA/TOPIK LAYANAN BIMBINGAN KONSELING
                </h3>
                <p className="mb-3 mt-1 text-center text-[11px] font-bold">
                  Kelas: {syllabusGrade} • Komponen Program: Layanan Dasar • Tahun Ajaran {defaultAcademicYear}
                </p>
                <table className="compact-table w-full border-collapse border border-black text-left text-[10px]">
                  <thead>
                    <tr>
                      <th className="w-[22%] border border-black bg-slate-100 px-1.5 py-1">Aspek Perkembangan</th>
                      <th className="w-[38%] border border-black bg-slate-100 px-1.5 py-1">Tataran Internalisasi Tujuan</th>
                      <th className="w-[12%] border border-black bg-slate-100 px-1.5 py-1">Bidang</th>
                      <th className="w-[28%] border border-black bg-slate-100 px-1.5 py-1">Materi Layanan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {temaTopikPreviewRows.map((row) => (
                      <tr key={row.key}>
                        <td className="border border-black px-1.5 py-1 font-semibold">{row.aspek}</td>
                        <td className="border border-black px-1.5 py-1">{row.tataran}</td>
                        <td className="border border-black px-1.5 py-1 uppercase">{row.domain}</td>
                        <td className="border border-black px-1.5 py-1 font-medium">{row.materi}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </PaperPreview>
        </div>
      )}
    </div>
  );
}
