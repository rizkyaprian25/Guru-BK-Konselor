"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Plus, Save } from "lucide-react";
import type { BkDomain, ClassNeedProfile, ImuPdItem, NetriClass } from "@/contracts";
import { cachedFetchJson } from "@/core/offline/client-cache";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildAsesmenKebutuhanReportDocxPayload } from "@/core/documents/official-builders";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import {
  buildProgramAnalytics,
  type AnalyticsResponseInput,
} from "@/core/domain/program-generator";
import { SKKPD_TEN_ASPECTS, type TargetGrade } from "@/core/domain/skkpd-curriculum";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

// Halaman Agregasi Profil Kebutuhan Kelas & Bank Soal 10 Tugas Perkembangan (VII / VIII / IX)
export default function GuruProfilKelasPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classProfiles, setClassProfiles] = useState<ClassNeedProfile[]>([]);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [responses, setResponses] = useState<AnalyticsResponseInput[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [itemsByGrade, setItemsByGrade] = useState<Record<TargetGrade, ImuPdItem[]>>({
    VII: [],
    VIII: [],
    IX: [],
  });
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);
  const [gradeFilter, setGradeFilter] = useState<"ALL" | TargetGrade>("ALL");
  const [bankGrade, setBankGrade] = useState<TargetGrade>("VII");
  const [savingItem, setSavingItem] = useState(false);

  const [newNumber, setNewNumber] = useState(31);
  const [newDomain, setNewDomain] = useState<BkDomain>("pribadi");
  const [newAspect, setNewAspect] = useState(SKKPD_TEN_ASPECTS[0].aspek);
  const [newStatement, setNewStatement] = useState("");
  const [newAlur, setNewAlur] = useState(SKKPD_TEN_ASPECTS[0].alurCapaian);
  const [newTataran, setNewTataran] = useState("");
  const [newMateri, setNewMateri] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [imuRes, schJson, ovJson] = await Promise.all([
        fetch("/api/v1/assessments/imupd"),
        cachedFetchJson<{ success: boolean; data?: SchoolSettingsBundle }>(
          "/api/v1/school"
        ),
        cachedFetchJson<{
          success: boolean;
          data?: { classes?: NetriClass[]; totalStudents?: number; totalActiveStudents?: number };
        }>("/api/v1/netri/overview"),
      ]);
      const json = await imuRes.json();
      if (!json.success || !schJson.success || !schJson.data) {
        throw new Error("Gagal memuat profil kelas & bank soal.");
      }
      setClassProfiles(json.data.classProfiles);
      setResponses(json.data.responses ?? []);
      if (ovJson.success && ovJson.data) {
        setClasses(ovJson.data.classes ?? []);
        setTotalStudents(ovJson.data.totalStudents ?? ovJson.data.totalActiveStudents ?? 0);
      }
      const byG: Record<TargetGrade, ImuPdItem[]> = json.data.itemsByGrade ?? {
        VII: json.data.items,
        VIII: json.data.items,
        IX: json.data.items,
      };
      setItemsByGrade(byG);
      setSchoolBundle(schJson.data);
      setNewNumber((byG[bankGrade]?.length ?? 0) + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, [bankGrade]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function handleSelectAspect(aspekName: string) {
    setNewAspect(aspekName);
    const meta = SKKPD_TEN_ASPECTS.find((a) => a.aspek === aspekName);
    if (meta) setNewAlur(meta.alurCapaian);
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newStatement.trim() || !newMateri.trim()) return;
    setSavingItem(true);
    try {
      const res = await fetch("/api/v1/assessments/imupd", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemNumber: newNumber,
          targetGrade: bankGrade,
          domain: newDomain,
          aspekPerkembangan: newAspect,
          tataranInternalisasi: newTataran.trim() || newAlur.trim(),
          statementText: newStatement.trim(),
          alurCapaian: newAlur.trim() || "Capaian layanan sesuai kebutuhan peserta didik",
          materiLayanan: newMateri.trim(),
          isActive: true,
        }),
      });
      if (res.ok) {
        setNewStatement("");
        setNewTataran("");
        setNewMateri("");
        toast.success(`Butir soal Kelas ${bankGrade} berhasil disimpan ke bank soal.`);
        await loadData();
      } else {
        toast.error("Gagal menyimpan butir soal.");
      }
    } finally {
      setSavingItem(false);
    }
  }

  const analytics = useMemo(
    () => buildProgramAnalytics(itemsByGrade, responses, classes),
    [itemsByGrade, responses, classes]
  );

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Data profil kelas tidak tersedia."}
        onRetry={() => void loadData()}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);
  const filteredClasses = classProfiles.filter((cp) => {
    if (gradeFilter === "ALL") return true;
    return cp.gradeLevel === gradeFilter;
  });
  const activeBankItems = itemsByGrade[bankGrade] ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Profil Kelas & Bank Soal 10 Tugas Perkembangan"
        description="Agregasi otomatis kebutuhan per rombongan belajar kelas VII–IX beserta bank soal 90 butir resmi (30 VII, 30 VIII, 30 IX) yang mengalir ke Program Tahunan & Modul 1 Tahun."
        badge={`${classProfiles.length} Kelas • 90 Butir`}
        actions={
          <button
            type="button"
            onClick={async () => {
              await exportDocumentToDocx(
                buildAsesmenKebutuhanReportDocxPayload({
                  academicYear: schoolBundle.netriSchool.activeAcademicYear,
                  analytics,
                  totalStudents: totalStudents || 884,
                  kop: {
                    agencyLine1: docMeta.kop.agencyLine1,
                    agencyLine2: docMeta.kop.agencyLine2,
                    schoolName: docMeta.kop.schoolName,
                    schoolAddress: docMeta.kop.addressLine,
                    schoolContact: docMeta.kop.contactLine,
                    agencyLogoDataUri: docMeta.kop.agencyLogoDataUri,
                    schoolLogoDataUri: docMeta.kop.schoolLogoDataUri,
                  },
                  signature: {
                    ...docMeta.signature,
                    cityAndDate: `${docMeta.signature.cityName}, ${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date())}`,
                  },
                })
              );
              toast.success("Laporan Analisis Kebutuhan SKKPD (.docx) lengkap 30 materi berhasil diunduh.");
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
          >
            <Download className="h-4 w-4" />
            Unduh Laporan Kebutuhan (.docx)
          </button>
        }
        guide={{
          title: "Panduan Profil Kelas & Bank Soal",
          steps: [
            "Filter jenjang VII, VIII, atau IX untuk melihat persentase kebutuhan 4 bidang dan topik layanan prioritas tiap rombel.",
            "Gunakan tab Kelas VII / VIII / IX di bagian Bank Soal untuk meninjau atau menambah butir pernyataan per 10 Aspek Perkembangan.",
            "Cetak Laporan Profil Kelas dalam format PDF atau Word (.docx) melalui kotak Pratinjau.",
          ],
        }}
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "ALL", label: `Semua Jenjang (${classProfiles.length})` },
            { key: "VII", label: "Kelas VII" },
            { key: "VIII", label: "Kelas VIII" },
            { key: "IX", label: "Kelas IX" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setGradeFilter(tab.key)}
            className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold ${
              gradeFilter === tab.key
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-subtle)] bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Ringkasan Per Kelas */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredClasses.map((cp) => (
          <article
            key={cp.classId}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Kelas {cp.className}</h2>
              <span className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold tabular-nums">
                {cp.respondentCount}/{cp.totalStudents} Siswa
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              {(["pribadi", "sosial", "belajar", "karir"] as const).map((d) => (
                <div
                  key={d}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"
                >
                  <span className="capitalize text-slate-600">{d}</span>
                  <span className="font-bold tabular-nums text-slate-900">
                    {cp.averagePercentageByDomain[d] ?? 0}%
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Topik Prioritas Teratas
              </p>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                {cp.topPriorityTopics.slice(0, 3).map((tp) => (
                  <li key={tp.itemNumber} className="flex items-center justify-between gap-2">
                    <span className="truncate">{tp.materiLayanan}</span>
                    <span className="shrink-0 font-bold tabular-nums text-[var(--brand-primary)]">
                      {tp.affectedPercentage}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>

      <PaperPreview
        title="LAPORAN PROFIL KEBUTUHAN PESERTA DIDIK PER KELAS"
        subtitle={`Tahun Ajaran ${schoolBundle.netriSchool.activeAcademicYear} (${schoolBundle.netriSchool.activeSemester})`}
        kop={docMeta.kop}
        signature={docMeta.signature}
        initialPaperSize={schoolBundle.schoolProfile.printSettings.paperSize}
        onExportDocx={async (paperSize, cityAndDate, orientation) => {
          await exportDocumentToDocx({
            filename: `Laporan_Profil_Kelas_BK_${gradeFilter}`,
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
            documentTitle: "LAPORAN PROFIL KEBUTUHAN PESERTA DIDIK PER KELAS",
            blocks: [
              {
                type: "table",
                headers: ["Kelas", "Responden", "Pribadi", "Sosial", "Belajar", "Karir", "Topik Prioritas Utama"],
                rows: filteredClasses.map((cp) => [
                  cp.className,
                  `${cp.respondentCount}/${cp.totalStudents}`,
                  `${cp.averagePercentageByDomain.pribadi}%`,
                  `${cp.averagePercentageByDomain.sosial}%`,
                  `${cp.averagePercentageByDomain.belajar}%`,
                  `${cp.averagePercentageByDomain.karir}%`,
                  cp.topPriorityTopics[0]?.materiLayanan ?? "-",
                ]),
              },
            ],
            signature: {
              ...docMeta.signature,
              cityAndDate,
            },
          });
          toast.success("Laporan Profil Kelas (.docx) berhasil diunduh.");
        }}
      >
        <table>
          <thead>
            <tr>
              <th>Kelas</th>
              <th>Responden</th>
              <th>Pribadi</th>
              <th>Sosial</th>
              <th>Belajar</th>
              <th>Karir</th>
              <th>Topik Prioritas Utama</th>
            </tr>
          </thead>
          <tbody>
            {filteredClasses.map((cp) => (
              <tr key={cp.classId}>
                <td>{cp.className}</td>
                <td>
                  {cp.respondentCount}/{cp.totalStudents}
                </td>
                <td>{cp.averagePercentageByDomain.pribadi}%</td>
                <td>{cp.averagePercentageByDomain.sosial}%</td>
                <td>{cp.averagePercentageByDomain.belajar}%</td>
                <td>{cp.averagePercentageByDomain.karir}%</td>
                <td>{cp.topPriorityTopics[0]?.materiLayanan ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>

      {/* Bank Soal 10 Tugas Perkembangan per Tingkat VII / VIII / IX */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Plus className="h-4 w-4 text-[var(--brand-primary)]" />
              Bank Soal 10 Tugas Perkembangan (SKKPD Fase D)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Pilih tingkat kelas untuk meninjau atau menambah/memperbarui butir angket (nomor yang sama akan memperbarui butir lama).
            </p>
          </div>
          <div className="flex gap-2">
            {(["VII", "VIII", "IX"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setBankGrade(g);
                  setNewNumber((itemsByGrade[g]?.length ?? 0) + 1);
                }}
                className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-bold ${
                  bankGrade === g
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Kelas {g} ({itemsByGrade[g]?.length ?? 0})
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleAddItem} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Nomor Item (Kelas {bankGrade})</span>
            <input
              type="number"
              min={1}
              value={newNumber}
              onChange={(e) => setNewNumber(Number(e.target.value))}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Bidang Layanan</span>
            <select
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value as BkDomain)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            >
              <option value="pribadi">Pribadi</option>
              <option value="sosial">Sosial</option>
              <option value="belajar">Belajar</option>
              <option value="karir">Karir</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Aspek Perkembangan (10 Tugas Fase D)</span>
            <select
              value={newAspect}
              onChange={(e) => handleSelectAspect(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            >
              {SKKPD_TEN_ASPECTS.map((a) => (
                <option key={a.number} value={a.aspek}>
                  {a.number}. {a.aspek}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Pernyataan Angket Siswa*</span>
            <input
              type="text"
              required
              placeholder="Contoh: Saya merasa kesulitan menjaga fokus belajar di rumah."
              value={newStatement}
              onChange={(e) => setNewStatement(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Materi Layanan (RPL / Modul)*</span>
            <input
              type="text"
              required
              placeholder="Contoh: Manajemen Waktu Bermain Gawai"
              value={newMateri}
              onChange={(e) => setNewMateri(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Tataran Internalisasi Tujuan</span>
            <input
              type="text"
              placeholder="Menyesuaikan jenjang (Pengenalan/Akomodasi/Tindakan)"
              value={newTataran}
              onChange={(e) => setNewTataran(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <div className="flex justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={savingItem}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
            >
              <Save className="h-4 w-4" />
              {savingItem ? "Menyimpan..." : `Simpan Butir Kelas ${bankGrade}`}
            </button>
          </div>
        </form>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                <th className="py-2.5 pr-3">No</th>
                <th className="py-2.5 pr-3">Aspek Perkembangan</th>
                <th className="py-2.5 pr-3">Bidang</th>
                <th className="py-2.5 pr-3">Pernyataan Angket</th>
                <th className="py-2.5">Materi Layanan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {activeBankItems.map((it) => (
                <tr key={it.id}>
                  <td className="py-2.5 pr-3 font-semibold tabular-nums">{it.itemNumber}</td>
                  <td className="py-2.5 pr-3 text-xs text-slate-600">{it.aspekPerkembangan || "-"}</td>
                  <td className="py-2.5 pr-3 capitalize">{it.domain}</td>
                  <td className="py-2.5 pr-3">{it.statementText}</td>
                  <td className="py-2.5 font-medium text-[var(--brand-primary)]">
                    {it.materiLayanan}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
