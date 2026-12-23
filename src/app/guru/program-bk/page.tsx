"use client";

import { useEffect, useMemo, useState } from "react";
import { BookMarked, Plus, Save, Trash2 } from "lucide-react";
import type {
  ImuPdItem,
  NetriClass,
  NetriSchool,
  PaperSize,
  ProgramBkDocument,
} from "@/contracts";
import { cachedFetchJson, invalidateClientCache } from "@/core/offline/client-cache";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import {
  type DocxContentBlock,
  type PaperOrientation,
} from "@/core/documents/docx-exporter";
import { buildFullProgramTahunanDocxPayload } from "@/core/documents/official-builders";
import {
  DEFAULT_BUDGET_ITEMS,
  DEFAULT_PROGRAM_NARRATIVES,
  SKKPD_TEN_ASPECTS,
  type BudgetItemRow,
  type TargetGrade,
} from "@/core/domain/skkpd-curriculum";
import {
  buildProgramAnalytics,
  type AnalyticsResponseInput,
} from "@/core/domain/program-generator";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast-provider";
import {
  ErrorState,
  LoadingSkeleton,
  OfflineStatusBanner,
} from "@/components/ui/screen-states";

function htmlToEditableText(raw: string): string {
  return raw
    .replace(/<\/(p|li|h\d|div)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function editableTextToHtml(raw: string): string {
  return raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const escaped = line
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
      return `<p>${escaped}</p>`;
    })
    .join("\n");
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

export default function ProgramBkPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"narasi" | "analisis" | "anggaran">("narasi");

  const [doc, setDoc] = useState<ProgramBkDocument | null>(null);
  const [visionText, setVisionText] = useState("");
  const [needText, setNeedText] = useState("");
  const [kataPengantar, setKataPengantar] = useState(DEFAULT_PROGRAM_NARRATIVES.kataPengantar);
  const [rasional, setRasional] = useState(DEFAULT_PROGRAM_NARRATIVES.rasional);
  const [dasarHukum, setDasarHukum] = useState(DEFAULT_PROGRAM_NARRATIVES.dasarHukum);
  const [komponenProgram, setKomponenProgram] = useState(DEFAULT_PROGRAM_NARRATIVES.komponenProgram);
  const [bidangLayanan, setBidangLayanan] = useState(DEFAULT_PROGRAM_NARRATIVES.bidangLayanan);
  const [rencanaKegiatanIntro, setRencanaKegiatanIntro] = useState(DEFAULT_PROGRAM_NARRATIVES.rencanaKegiatanIntro);
  const [temaTopikIntro, setTemaTopikIntro] = useState(DEFAULT_PROGRAM_NARRATIVES.temaTopikIntro);
  const [evaluasiText, setEvaluasiText] = useState(DEFAULT_PROGRAM_NARRATIVES.evaluasiPelaporanTindakLanjut);
  const [approvalDay, setApprovalDay] = useState("Kamis");
  const [approvalDateLabel, setApprovalDateLabel] = useState("");
  const [budgetItems, setBudgetItems] = useState<BudgetItemRow[]>([...DEFAULT_BUDGET_ITEMS]);

  const [netriSchool, setNetriSchool] = useState<NetriSchool | null>(null);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [totalStudents, setTotalStudents] = useState<number>(0);
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );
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
        cachedFetchJson<{ success: boolean; data?: SchoolSettingsBundle }>(
          "/api/v1/school"
        ),
        cachedFetchJson<{
          success: boolean;
          data?: { classes?: NetriClass[]; totalStudents?: number; totalActiveStudents?: number };
        }>("/api/v1/netri/overview"),
      ]);
      const [progJson, imuJson] = await Promise.all([progRes.json(), imuRes.json()]);

      if (!progJson.success) {
        throw new Error(progJson.error?.message || "Gagal memuat Program BK.");
      }

      const loadedDoc: ProgramBkDocument = progJson.data.programBk;
      setDoc(loadedDoc);
      setVisionText(htmlToEditableText(loadedDoc.visionMissionHtml));
      setNeedText(htmlToEditableText(loadedDoc.needDescriptionHtml));

      const cs = loadedDoc.customSections ?? {};
      if (cs.kataPengantar) setKataPengantar(cs.kataPengantar);
      if (cs.rasional) setRasional(cs.rasional);
      if (cs.dasarHukum) setDasarHukum(cs.dasarHukum);
      if (cs.komponenProgram) setKomponenProgram(cs.komponenProgram);
      if (cs.bidangLayanan) setBidangLayanan(cs.bidangLayanan);
      if (cs.rencanaKegiatanIntro) setRencanaKegiatanIntro(cs.rencanaKegiatanIntro);
      if (cs.temaTopikIntro) setTemaTopikIntro(cs.temaTopikIntro);
      if (cs.evaluasiText) setEvaluasiText(cs.evaluasiText);
      if (cs.approvalDay) setApprovalDay(cs.approvalDay);
      setApprovalDateLabel(cs.approvalDateLabel || formatIndonesianDate(loadedDoc.updatedAt));
      if (cs.budgetItems) {
        try {
          const parsed = JSON.parse(cs.budgetItems) as BudgetItemRow[];
          if (Array.isArray(parsed)) setBudgetItems(parsed);
        } catch {
          // biarkan default
        }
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

      if (schoolJson.success && schoolJson.data) {
        setNetriSchool(schoolJson.data.netriSchool);
        setSchoolMeta(buildDocumentMeta(schoolJson.data));
      }

      if (ovJson.success && ovJson.data) {
        setClasses(ovJson.data.classes ?? []);
        setTotalStudents(ovJson.data.totalStudents ?? ovJson.data.totalActiveStudents ?? 0);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat Program BK.");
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

  const totalBudget = useMemo(
    () => budgetItems.reduce((sum, item) => sum + (item.qty || 0) * (item.unitPrice || 0), 0),
    [budgetItems]
  );

  const classesWithResponses = useMemo(
    () => analytics.classTopicRankings.filter((c) => c.respondentCount > 0),
    [analytics.classTopicRankings]
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!doc) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/program", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programBk: {
            visionMissionHtml: editableTextToHtml(visionText),
            needDescriptionHtml: editableTextToHtml(needText),
            customSections: {
              kataPengantar,
              rasional,
              dasarHukum,
              komponenProgram,
              bidangLayanan,
              rencanaKegiatanIntro,
              temaTopikIntro,
              evaluasiText,
              approvalDay,
              approvalDateLabel,
              budgetItems: JSON.stringify(budgetItems),
            },
          },
        }),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message || "Gagal menyimpan Program BK.");
      }
      setDoc(json.data.programBk);
      invalidateClientCache("/api/v1/program");
      toast.success("Program Tahunan BK (Bagian A–L & Anggaran) berhasil disimpan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  function addBudgetRow() {
    setBudgetItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), name: "Kebutuhan Baru", spec: "-", qty: 1, unitPrice: 0 },
    ]);
  }

  function updateBudgetRow(id: string, patch: Partial<BudgetItemRow>) {
    setBudgetItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function removeBudgetRow(id: string) {
    setBudgetItems((prev) => prev.filter((r) => r.id !== id));
  }

  async function handleExportDocx(
    paperSize?: PaperSize,
    cityAndDate?: string,
    orientation?: PaperOrientation
  ) {
    if (!doc || !schoolMeta) return;
    const { exportDocumentToDocx } = await import("@/core/documents/docx-exporter");
    const effectiveCityAndDate =
      cityAndDate ||
      `${schoolMeta.signature.cityName}, ${formatIndonesianDate(doc.updatedAt)}`;

    const payload = buildFullProgramTahunanDocxPayload({
      filename: `Program_Tahunan_BK_SMPN3_${doc.academicYear.replace("/", "-")}.docx`,
      paperSize: paperSize ?? schoolMeta.printSettings.paperSize,
      orientation: orientation ?? "portrait",
      academicYear: doc.academicYear,
      semester: doc.semester,
      schoolName: netriSchool?.name || "SMP Negeri 3 Cibungbulang",
      npsn: netriSchool?.npsn || "20200602",
      schoolAddress:
        netriSchool?.address ||
        "Jalan Raya Cemplang - Cibatok KM. 04, Cibungbulang, Kab. Bogor 16630",
      districtCity: netriSchool?.districtCity || "Kabupaten Bogor",
      totalStudents: totalStudents || 884,
      classCount: classes.length || 22,
      approvalDay: approvalDay.trim() || "Kamis",
      approvalDateLabel: approvalDateLabel.trim() || formatIndonesianDate(doc.updatedAt),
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
        cityAndDate: effectiveCityAndDate,
      },
      narratives: {
        kataPengantar,
        rasional,
        dasarHukum,
        visiMisi: visionText,
        deskripsiKebutuhanIntro: needText,
        komponenProgram,
        bidangLayanan,
        rencanaKegiatanIntro,
        temaTopikIntro,
        evaluasiPelaporanTindakLanjut: evaluasiText,
      },
      analytics,
      itemsByGrade,
      budgetItems,
    });
    await exportDocumentToDocx(payload);
    toast.success(
      "Program Tahunan BK (.docx) lengkap Cover, Pengesahan, Kata Pengantar & Bab A–L berhasil diunduh."
    );
  }
  void (null as unknown as DocxContentBlock);

  return (
    <div className="space-y-6">
      <OfflineStatusBanner />

      <PageHeader
        title="Program Tahunan BK (Template Resmi A–L)"
        description="Otomatis terhubung dengan hasil Angket 10 Tugas Perkembangan (VII–IX): memuat Lembar Pengesahan, Rasional, 10 Capaian Fase D, Kebutuhan Layanan, Ranking Materi, Action Plan, dan Rencana Anggaran."
        badge={`${analytics.totalRespondents} Responden Aktif`}
        guide={{
          title: "Alur Otomatis Program Tahunan BK",
          steps: [
            "Hasil jawaban siswa pada Angket 10 Tugas Perkembangan otomatis mengisi persentase Bagian E (Kebutuhan), Bagian F (Ranking Materi), dan Bagian I (Action Plan).",
            "Sunting Rasional, Dasar Hukum, Visi-Misi, dan Rencana Anggaran Biaya pada tab di bawah lalu klik Simpan Program BK.",
            "Cetak dokumen resmi lengkap A–L ke PDF (A4/F4) atau Microsoft Word (.docx) melalui kotak Pratinjau.",
          ],
        }}
      />

      {loading && <LoadingSkeleton rows={3} />}
      {!loading && error && <ErrorState message={error} onRetry={() => void loadData()} />}

      {!loading && !error && doc && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { key: "narasi", label: "A–C. Narasi, Visi-Misi & Dasar Hukum" },
                { key: "analisis", label: `D–F. Hasil Otomatis Angket (${analytics.totalRespondents})` },
                { key: "anggaran", label: `L. Anggaran Biaya (${formatRupiah(totalBudget)})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key as "narasi" | "analisis" | "anggaran")}
                  className={`min-h-[42px] rounded-xl border px-4 text-sm font-semibold ${
                    activeTab === t.key
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      : "border-[var(--border-subtle)] bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <a
              href="#pratinjau-program-bk"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-[var(--brand-primary)] hover:bg-blue-50"
            >
              Pratinjau &amp; Cetak ↓
            </a>
          </div>

          <form
            onSubmit={handleSave}
            className="w-full space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 sm:p-6 shadow-xs"
          >
            {activeTab === "narasi" && (
              <div className="grid gap-4 lg:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Kata Pengantar</span>
                  <textarea
                    rows={5}
                    value={kataPengantar}
                    onChange={(e) => setKataPengantar(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">A. Rasional</span>
                  <textarea
                    rows={5}
                    value={rasional}
                    onChange={(e) => setRasional(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm lg:col-span-2">
                  <span className="font-semibold text-slate-700">B. Dasar Hukum (Permendiknas/Permendikbudristek)</span>
                  <textarea
                    rows={6}
                    value={dasarHukum}
                    onChange={(e) => setDasarHukum(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">C. Visi dan Misi BK</span>
                  <textarea
                    rows={6}
                    value={visionText}
                    onChange={(e) => setVisionText(e.target.value)}
                    required
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">E. Pengantar Deskripsi Kebutuhan</span>
                  <textarea
                    rows={6}
                    value={needText}
                    onChange={(e) => setNeedText(e.target.value)}
                    required
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Hari Pengesahan (Lembar Pengesahan)</span>
                  <input
                    type="text"
                    value={approvalDay}
                    onChange={(e) => setApprovalDay(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Tanggal Pengesahan (Lembar Pengesahan)</span>
                  <input
                    type="text"
                    value={approvalDateLabel}
                    onChange={(e) => setApprovalDateLabel(e.target.value)}
                    placeholder="Contoh: 17 April 2026"
                    className="min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">G. Komponen Program (Permendikbud 111/2014)</span>
                  <textarea
                    rows={5}
                    value={komponenProgram}
                    onChange={(e) => setKomponenProgram(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">H. Bidang Layanan (Pribadi, Sosial, Belajar, Karier)</span>
                  <textarea
                    rows={5}
                    value={bidangLayanan}
                    onChange={(e) => setBidangLayanan(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">I. Pengantar Action Plan (10 Komponen)</span>
                  <textarea
                    rows={4}
                    value={rencanaKegiatanIntro}
                    onChange={(e) => setRencanaKegiatanIntro(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">J. Tema/Topik Layanan &amp; K. Evaluasi</span>
                  <textarea
                    rows={4}
                    value={temaTopikIntro}
                    onChange={(e) => setTemaTopikIntro(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm lg:col-span-2">
                  <span className="font-semibold text-slate-700">K. Rencana Evaluasi, Pelaporan &amp; Tindak Lanjut</span>
                  <textarea
                    rows={5}
                    value={evaluasiText}
                    onChange={(e) => setEvaluasiText(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed"
                  />
                </label>
              </div>
            )}

            {activeTab === "analisis" && (
              <div className="space-y-5">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
                    <p className="text-xs font-bold uppercase text-blue-900">Kebutuhan Layanan Dasar</p>
                    <ul className="mt-2 space-y-1 text-sm text-slate-800">
                      <li className="flex justify-between">
                        <span>Bimbingan Kelas Besar</span>
                        <strong className="tabular-nums">{analytics.layananDasarSplit.kelasBesarPct}%</strong>
                      </li>
                      <li className="flex justify-between">
                        <span>Bimbingan Klasikal</span>
                        <strong className="tabular-nums">{analytics.layananDasarSplit.klasikalPct}%</strong>
                      </li>
                      <li className="flex justify-between">
                        <span>Media (Poster/Leaflet)</span>
                        <strong className="tabular-nums">{analytics.layananDasarSplit.mediaPct}%</strong>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4">
                    <p className="text-xs font-bold uppercase text-teal-900">Layanan Responsif (Siswa)</p>
                    <ul className="mt-2 space-y-1 text-sm text-slate-800">
                      <li className="flex justify-between">
                        <span>Konseling Individu</span>
                        <strong className="tabular-nums">{analytics.layananResponsifCounts.konselingIndividu}</strong>
                      </li>
                      <li className="flex justify-between">
                        <span>Konseling Kelompok</span>
                        <strong className="tabular-nums">{analytics.layananResponsifCounts.konselingKelompok}</strong>
                      </li>
                      <li className="flex justify-between">
                        <span>Bimbingan Kelompok</span>
                        <strong className="tabular-nums">{analytics.layananResponsifCounts.bimbinganKelompok}</strong>
                      </li>
                      <li className="flex justify-between">
                        <span>Layanan Konsultasi</span>
                        <strong className="tabular-nums">{analytics.layananResponsifCounts.layananKonsultasi}</strong>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-bold uppercase text-slate-700">Analisis 4 Bidang per Tingkat</p>
                    <div className="mt-2 space-y-1.5 text-xs">
                      {(["VII", "VIII", "IX"] as const).map((g) => (
                        <div key={g} className="flex flex-wrap justify-between gap-1">
                          <strong>Kls {g}:</strong>
                          <span className="tabular-nums text-slate-700">
                            P {analytics.domainByGrade[g].pribadi}% • S {analytics.domainByGrade[g].sosial}% • B {analytics.domainByGrade[g].belajar}% • K {analytics.domainByGrade[g].karir}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Tabel 1. 10 Aspek Perkembangan &amp; Alur Capaian Layanan BK Fase D
                  </h3>
                  <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-700">
                        <tr>
                          <th className="p-2.5">No</th>
                          <th className="p-2.5">Aspek Perkembangan</th>
                          <th className="p-2.5">Alur Capaian Layanan BK</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {SKKPD_TEN_ASPECTS.map((a) => (
                          <tr key={a.number}>
                            <td className="p-2.5 font-bold tabular-nums">{a.number}</td>
                            <td className="p-2.5 font-semibold text-slate-900">{a.aspek}</td>
                            <td className="p-2.5 text-slate-600">{a.alurCapaian}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "anggaran" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    L. Rencana Anggaran Biaya Program BK
                  </h3>
                  <button
                    type="button"
                    onClick={addBudgetRow}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah Pos Anggaran
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-2 pr-2">Nama Kebutuhan</th>
                        <th className="py-2 pr-2">Spesifikasi</th>
                        <th className="w-20 py-2 pr-2">Jumlah</th>
                        <th className="w-36 py-2 pr-2">Harga Satuan (Rp)</th>
                        <th className="w-36 py-2 pr-2 text-right">Subtotal</th>
                        <th className="w-10 py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {budgetItems.map((b) => (
                        <tr key={b.id}>
                          <td className="py-2 pr-2">
                            <input
                              type="text"
                              value={b.name}
                              onChange={(e) => updateBudgetRow(b.id, { name: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              type="text"
                              value={b.spec}
                              onChange={(e) => updateBudgetRow(b.id, { spec: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              type="number"
                              min={0}
                              value={b.qty}
                              onChange={(e) =>
                                updateBudgetRow(b.id, { qty: Math.max(0, Number(e.target.value)) })
                              }
                              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm tabular-nums"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={b.unitPrice}
                              onChange={(e) =>
                                updateBudgetRow(b.id, {
                                  unitPrice: Math.max(0, Number(e.target.value)),
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm tabular-nums"
                            />
                          </td>
                          <td className="py-2 pr-2 text-right font-semibold tabular-nums">
                            {formatRupiah(b.qty * b.unitPrice)}
                          </td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() => removeBudgetRow(b.id)}
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                              aria-label="Hapus baris anggaran"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-slate-300 font-bold text-slate-900">
                        <td colSpan={4} className="py-3 text-right pr-3">
                          TOTAL ANGGARAN
                        </td>
                        <td className="py-3 text-right pr-2 tabular-nums text-[var(--brand-primary)]">
                          {formatRupiah(totalBudget)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <BookMarked className="h-4 w-4 text-[var(--brand-primary)]" />
                <span>
                  {totalStudents || 884} Siswa • {classes.length || 22} Rombel • {analytics.totalRespondents} Responden Angket
                </span>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-6 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan Program BK"}
              </button>
            </div>
          </form>

          {/* Pratinjau Cetak Resmi Buku Program Tahunan Lengkap (Cover + Pengesahan + Kata Pengantar + Bab A–L) */}
          <section id="pratinjau-program-bk" className="min-w-0">
            {schoolMeta && (
              <PaperPreview
                title=""
                hideKop
                hideFooterSignature
                kop={schoolMeta.kop}
                signature={schoolMeta.signature}
                initialPaperSize={schoolMeta.printSettings.paperSize}
                onExportDocx={handleExportDocx}
              >
                <div className="space-y-5 text-justify text-[11px] leading-relaxed">
                  {/* HALAMAN 1: COVER PAGE */}
                  <div className="cover-page-sheet flex min-h-[540px] flex-col items-center justify-between py-6 text-center">
                    <div className="space-y-1">
                      <p className="text-[18px] font-bold uppercase tracking-wide">
                        PROGRAM PELAKSANAAN
                      </p>
                      <p className="text-[16px] font-bold uppercase tracking-wide">
                        LAYANAN BIMBINGAN DAN KONSELING
                      </p>
                      <p className="text-[14px] font-bold uppercase">
                        TAHUN AJARAN {doc.academicYear}
                      </p>
                    </div>
                    <img
                      src={schoolMeta.kop.schoolLogoDataUri || "/logos/logo-smpn3-cibungbulang.webp"}
                      alt="Logo Sekolah"
                      className="my-6 h-28 w-28 object-contain"
                    />
                    <div className="space-y-1">
                      <p className="text-[12px] font-bold uppercase">DISUSUN OLEH:</p>
                      <p className="text-[13px] font-bold uppercase">
                        {schoolMeta.signature.counselorName}
                      </p>
                      <p className="text-[12px] font-bold">
                        {schoolMeta.signature.counselorIdLabel || "NIP"}. {schoolMeta.signature.counselorNip || "-"}
                      </p>
                    </div>
                    <div className="mt-6 space-y-0.5 text-[12px] font-bold uppercase">
                      <p>{netriSchool?.name || "SMP Negeri 3 Cibungbulang"}</p>
                      <p className="text-[10.5px]">{netriSchool?.address || "Jalan Raya Cemplang - Cibatok KM. 04, Cibungbulang"}</p>
                      <p>{netriSchool?.districtCity || "KABUPATEN BOGOR"}</p>
                      <p>{doc.academicYear.split("/").pop()}</p>
                    </div>
                  </div>

                  {/* HALAMAN 2: LEMBAR PENGESAHAN */}
                  <div className="doc-page-break pt-6">
                    <div className="screen-only-divider mb-4 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-400">
                      — Halaman 2: Lembar Pengesahan —
                    </div>
                    <h3 className="!text-center text-[15px] font-bold uppercase underline">
                      LEMBAR PENGESAHAN
                    </h3>
                    <p className="mt-6 text-center text-[12px]">
                      Program Bimbingan dan Konseling {netriSchool?.name || "SMP Negeri 3 Cibungbulang"} Tahun Pelajaran {doc.academicYear} (Semester {doc.semester}) ini telah disetujui dan disahkan pada :
                    </p>
                    <table className="mx-auto mt-5 !w-64 !border-0 text-[12px]">
                      <tbody>
                        <tr>
                          <td className="!border-0 !bg-transparent !py-1">Hari</td>
                          <td className="!border-0 !bg-transparent !py-1">: {approvalDay}</td>
                        </tr>
                        <tr>
                          <td className="!border-0 !bg-transparent !py-1">Tanggal</td>
                          <td className="!border-0 !bg-transparent !py-1">
                            : {approvalDateLabel || formatIndonesianDate(doc.updatedAt)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <div className="mt-12 grid grid-cols-2 gap-8 text-[12px]">
                      <div>
                        <p>Mengetahui,</p>
                        <p>{schoolMeta.signature.principalTitle}</p>
                        <div className="h-16" />
                        <p className="font-bold underline">{schoolMeta.signature.principalName}</p>
                        <p>NIP. {schoolMeta.signature.principalNip || "-"}</p>
                      </div>
                      <div>
                        <p>{schoolMeta.signature.cityName},</p>
                        <p>{schoolMeta.signature.counselorTitle}</p>
                        <div className="h-16" />
                        <p className="font-bold underline">{schoolMeta.signature.counselorName}</p>
                        <p>
                          {schoolMeta.signature.counselorIdLabel || "NIP"}. {schoolMeta.signature.counselorNip || "-"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* HALAMAN 3: KATA PENGANTAR */}
                  <div className="doc-page-break pt-6">
                    <div className="screen-only-divider mb-4 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-400">
                      — Halaman 3: Kata Pengantar —
                    </div>
                    <h3 className="!text-center text-[15px] font-bold uppercase">KATA PENGANTAR</h3>
                    <p className="mt-3 whitespace-pre-line">{kataPengantar}</p>
                    <div className="mt-8 grid grid-cols-2">
                      <div />
                      <div className="text-[12px]">
                        <p>
                          {schoolMeta.signature.cityName}, {approvalDateLabel || formatIndonesianDate(doc.updatedAt)}
                        </p>
                        <p>Guru Bimbingan dan Konseling,</p>
                        <div className="h-14" />
                        <p className="font-bold underline">{schoolMeta.signature.counselorName}</p>
                        <p>
                          {schoolMeta.signature.counselorIdLabel || "NIP"}. {schoolMeta.signature.counselorNip || "-"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* HALAMAN 4+: PROGRAM TAHUNAN BAB A–L */}
                  <div className="doc-page-break space-y-4 pt-6">
                    <div className="screen-only-divider mb-4 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-400">
                      — Halaman 4+: Program Tahunan (Bab A s.d. L) —
                    </div>
                    <h3 className="!text-center text-[15px] font-bold uppercase">PROGRAM TAHUNAN</h3>

                    <section>
                      <h4 className="font-bold text-slate-900">A. Rasional</h4>
                      <p className="mt-1 whitespace-pre-line">{rasional}</p>
                    </section>

                    <section>
                      <h4 className="font-bold text-slate-900">B. Dasar Hukum</h4>
                      <p className="mt-1 whitespace-pre-line">{dasarHukum}</p>
                    </section>

                    <section>
                      <h4 className="font-bold text-slate-900">C. Visi dan Misi</h4>
                      <p className="mt-1 whitespace-pre-line">{visionText}</p>
                    </section>

                    <section>
                      <h4 className="font-bold text-slate-900">
                        D. Identifikasi Capaian Layanan Bimbingan dan Konseling
                      </h4>
                      <p className="mt-1 whitespace-pre-line">
                        {DEFAULT_PROGRAM_NARRATIVES.identifikasiCapaianIntro}
                      </p>
                      <table className="compact-table mt-2 w-full border-collapse border border-black text-left">
                        <thead>
                          <tr>
                            <th className="w-8 border border-black bg-slate-100 px-1.5 py-1">No</th>
                            <th className="w-[34%] border border-black bg-slate-100 px-1.5 py-1">Aspek Perkembangan</th>
                            <th className="border border-black bg-slate-100 px-1.5 py-1">Alur Capaian Layanan BK</th>
                          </tr>
                        </thead>
                        <tbody>
                          {SKKPD_TEN_ASPECTS.map((a) => (
                            <tr key={a.number}>
                              <td className="border border-black px-1.5 py-1 text-center">{a.number}</td>
                              <td className="border border-black px-1.5 py-1 font-semibold">{a.aspek}</td>
                              <td className="border border-black px-1.5 py-1">{a.alurCapaian}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </section>

                    <section>
                      <h4 className="font-bold text-slate-900">
                        E. Deskripsi Kebutuhan (Otomatis dari {analytics.totalRespondents} Responden)
                      </h4>
                      <p className="mt-1 whitespace-pre-line">{needText}</p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <table className="compact-table w-full border-collapse border border-black text-left">
                          <thead>
                            <tr>
                              <th className="border border-black bg-slate-100 px-2 py-1">Layanan Dasar</th>
                              <th className="border border-black bg-slate-100 px-2 py-1 text-right">Persentase</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="border border-black px-2 py-1">Bimbingan Kelas Besar</td>
                              <td className="border border-black px-2 py-1 text-right">{analytics.layananDasarSplit.kelasBesarPct.toFixed(2)}%</td>
                            </tr>
                            <tr>
                              <td className="border border-black px-2 py-1">Bimbingan Klasikal</td>
                              <td className="border border-black px-2 py-1 text-right">{analytics.layananDasarSplit.klasikalPct.toFixed(2)}%</td>
                            </tr>
                            <tr>
                              <td className="border border-black px-2 py-1">Media (Poster/Leaflet)</td>
                              <td className="border border-black px-2 py-1 text-right">{analytics.layananDasarSplit.mediaPct.toFixed(2)}%</td>
                            </tr>
                            <tr className="font-bold">
                              <td className="border border-black px-2 py-1">Jumlah</td>
                              <td className="border border-black px-2 py-1 text-right">100.00%</td>
                            </tr>
                          </tbody>
                        </table>

                        <table className="compact-table w-full border-collapse border border-black text-left">
                          <thead>
                            <tr>
                              <th className="border border-black bg-slate-100 px-2 py-1">Layanan Responsif</th>
                              <th className="border border-black bg-slate-100 px-2 py-1 text-right">Jml Siswa</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="border border-black px-2 py-1">Konseling Individu</td>
                              <td className="border border-black px-2 py-1 text-right">{analytics.layananResponsifCounts.konselingIndividu}</td>
                            </tr>
                            <tr>
                              <td className="border border-black px-2 py-1">Konseling Kelompok</td>
                              <td className="border border-black px-2 py-1 text-right">{analytics.layananResponsifCounts.konselingKelompok}</td>
                            </tr>
                            <tr>
                              <td className="border border-black px-2 py-1">Bimbingan Kelompok</td>
                              <td className="border border-black px-2 py-1 text-right">{analytics.layananResponsifCounts.bimbinganKelompok}</td>
                            </tr>
                            <tr>
                              <td className="border border-black px-2 py-1">Layanan Konsultasi</td>
                              <td className="border border-black px-2 py-1 text-right">{analytics.layananResponsifCounts.layananKonsultasi}</td>
                            </tr>
                            <tr className="font-bold">
                              <td className="border border-black px-2 py-1">Jumlah Keseluruhan</td>
                              <td className="border border-black px-2 py-1 text-right">
                                {analytics.layananResponsifCounts.konselingIndividu +
                                  analytics.layananResponsifCounts.konselingKelompok +
                                  analytics.layananResponsifCounts.bimbinganKelompok +
                                  analytics.layananResponsifCounts.layananKonsultasi}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-3">
                        {(["VII", "VIII", "IX"] as const).map((g) => (
                          <table key={g} className="compact-table w-full border-collapse border border-black text-left">
                            <thead>
                              <tr>
                                <th colSpan={2} className="border border-black bg-slate-100 px-2 py-1">
                                  Bidang Kelas {g}
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr><td className="border border-black px-2 py-0.5">Pribadi</td><td className="border border-black px-2 py-0.5 text-right">{analytics.domainByGrade[g].pribadi.toFixed(2)}%</td></tr>
                              <tr><td className="border border-black px-2 py-0.5">Sosial</td><td className="border border-black px-2 py-0.5 text-right">{analytics.domainByGrade[g].sosial.toFixed(2)}%</td></tr>
                              <tr><td className="border border-black px-2 py-0.5">Belajar</td><td className="border border-black px-2 py-0.5 text-right">{analytics.domainByGrade[g].belajar.toFixed(2)}%</td></tr>
                              <tr><td className="border border-black px-2 py-0.5">Karir</td><td className="border border-black px-2 py-0.5 text-right">{analytics.domainByGrade[g].karir.toFixed(2)}%</td></tr>
                            </tbody>
                          </table>
                        ))}
                      </div>
                    </section>

                    {classesWithResponses.length > 0 && (
                      <section className="doc-page-break pt-4">
                        <h4 className="font-bold text-slate-900">
                          F. Tujuan Layanan BK — Peringkat Lengkap 30 Materi per Kelas
                        </h4>
                        <p className="mt-1 whitespace-pre-line">{DEFAULT_PROGRAM_NARRATIVES.tujuanLayananIntro}</p>
                        {classesWithResponses.map((cls) => (
                          <div key={cls.classId} className="mt-3">
                            <p className="font-semibold">
                              Tingkatan Kelas {cls.gradeLevel} — Kelas {cls.className} ({cls.respondentCount} responden)
                            </p>
                            <table className="compact-table mt-1 w-full border-collapse border border-black text-left">
                              <thead>
                                <tr>
                                  <th className="w-8 border border-black bg-slate-100 px-1.5 py-0.5">No</th>
                                  <th className="border border-black bg-slate-100 px-1.5 py-0.5">Materi Layanan</th>
                                  <th className="w-20 border border-black bg-slate-100 px-1.5 py-0.5 text-right">Persentase</th>
                                </tr>
                              </thead>
                              <tbody>
                                {cls.topics.map((tp, idx) => (
                                  <tr key={tp.itemNumber}>
                                    <td className="border border-black px-1.5 py-0.5 text-center">{idx + 1}</td>
                                    <td className="border border-black px-1.5 py-0.5">{tp.materiLayanan}</td>
                                    <td className="border border-black px-1.5 py-0.5 text-right">{tp.sharePercentage.toFixed(2)}%</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ))}
                      </section>
                    )}

                    <section className="doc-page-break pt-4">
                      <h4 className="font-bold text-slate-900">G. Komponen Program</h4>
                      <p className="mt-1 whitespace-pre-line">{komponenProgram}</p>
                    </section>

                    <section>
                      <h4 className="font-bold text-slate-900">H. Bidang Layanan</h4>
                      <p className="mt-1 whitespace-pre-line">{bidangLayanan}</p>
                    </section>

                    <section>
                      <h4 className="font-bold text-slate-900">I. Rencana Kegiatan (Action Plan) / Silabus</h4>
                      <p className="mt-1 whitespace-pre-line">{rencanaKegiatanIntro}</p>
                    </section>

                    <section>
                      <h4 className="font-bold text-slate-900">J. Tema/Topik Layanan Bimbingan dan Konseling</h4>
                      <p className="mt-1 whitespace-pre-line">{temaTopikIntro}</p>
                    </section>

                    <section>
                      <h4 className="font-bold text-slate-900">
                        K. Rencana Evaluasi, Pelaporan dan Tindak Lanjut
                      </h4>
                      <p className="mt-1 whitespace-pre-line">{evaluasiText}</p>
                    </section>

                    <section>
                      <h4 className="font-bold text-slate-900">
                        L. Anggaran Biaya Program dan Pelayanan BK
                      </h4>
                      <p className="mt-1">{DEFAULT_PROGRAM_NARRATIVES.anggaranIntro}</p>
                      <table className="compact-table mt-2 w-full border-collapse border border-black text-left">
                        <thead>
                          <tr>
                            <th className="w-8 border border-black bg-slate-100 px-1.5 py-1">No</th>
                            <th className="border border-black bg-slate-100 px-1.5 py-1">Nama Kebutuhan</th>
                            <th className="w-14 border border-black bg-slate-100 px-1.5 py-1 text-center">Jml</th>
                            <th className="w-24 border border-black bg-slate-100 px-1.5 py-1 text-right">Harga</th>
                            <th className="w-24 border border-black bg-slate-100 px-1.5 py-1 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {budgetItems.map((b, idx) => (
                            <tr key={b.id}>
                              <td className="border border-black px-1.5 py-1 text-center">{idx + 1}</td>
                              <td className="border border-black px-1.5 py-1">{b.name}</td>
                              <td className="border border-black px-1.5 py-1 text-center">{b.qty}</td>
                              <td className="border border-black px-1.5 py-1 text-right">{formatRupiah(b.unitPrice)}</td>
                              <td className="border border-black px-1.5 py-1 text-right">{formatRupiah(b.qty * b.unitPrice)}</td>
                            </tr>
                          ))}
                          <tr>
                            <td colSpan={4} className="border border-black px-1.5 py-1 text-right font-bold">
                              Total Anggaran
                            </td>
                            <td className="border border-black px-1.5 py-1 text-right font-bold">
                              {formatRupiah(totalBudget)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </section>
                  </div>
                </div>
              </PaperPreview>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
