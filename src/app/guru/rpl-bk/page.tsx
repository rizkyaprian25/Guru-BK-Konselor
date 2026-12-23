"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, Check, Copy, NotebookPen, Plus, Save, Sparkles } from "lucide-react";
import type {
  ImuPdItem,
  NetriClass,
  PaperSize,
  ProgramBkDocument,
  RplApproach,
  RplDocument,
} from "@/contracts";
import {
  buildProgramAnalytics,
  buildYearlyModuleRoadmap,
  type AnalyticsResponseInput,
  type YearlyModuleItem,
} from "@/core/domain/program-generator";
import {
  buildModuleTeachingPackage,
  type ModuleTeachingPackage,
  type TargetGrade,
} from "@/core/domain/skkpd-curriculum";
import { cachedFetchJson, invalidateClientCache } from "@/core/offline/client-cache";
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
import { buildFullRplWithAttachmentsDocxPayload } from "@/core/documents/official-builders";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast-provider";
import {
  ErrorState,
  LoadingSkeleton,
  OfflineStatusBanner,
} from "@/components/ui/screen-states";

const APPROACH_LABELS: Record<RplApproach, string> = {
  POPBK: "POP BK — Panduan Operasional BK SMP",
  DL: "Deep Learning (Berkesadaran, Bermakna, Menggembirakan)",
  KBC: "Kurikulum Berbasis Cinta (KBC — Empati & Karakter)",
};

const CORE_STAGE_TEMPLATES: Record<RplApproach, string> = {
  POPBK:
    "1. Guru BK menayangkan pengantar konteks kasus SMP dan memandu curah pendapat klasikal.\n2. Peserta didik mengisi lembar kerja refleksi diri secara berkelompok.\n3. Perwakilan kelompok mempresentasikan kesepakatan sikap positif dan langkah tindak lanjut.",
  DL:
    "1. Berkesadaran (Mindful): Guru BK memandu jeda refleksi pengalaman nyata peserta didik.\n2. Bermakna (Meaningful): Peserta didik memetakan sebab-akibat perilaku serta nilai karakter yang relevan.\n3. Menggembirakan (Joyful): Simulasi peran singkat & komitmen aksi nyata di kelas.",
  KBC:
    "1. Cinta Ilmu & Diri: Guru BK membangun ruang aman yang menghargai martabat setiap peserta didik.\n2. Cinta Sesama: Aktivitas empati berpasangan untuk mendengarkan tanpa menghakimi.\n3. Komitmen Kasih & Respek: Penyusunan kesepakatan anti-perundungan di lingkungan kelas.",
};

interface RplStructuredFields {
  komponenLayanan: string;
  bidangLayanan: string;
  alokasiWaktu: string;
  fungsiLayanan: string;
  sumberMateri: string;
  tujuanUmum: string;
  tujuanKhusus: string;
  metodeTeknik: string;
  mediaAlat: string;
  tahapAwal: string;
  tahapInti: string;
  tahapPenutup: string;
  evaluasiProses: string;
  evaluasiHasil: string;
}

const DEFAULT_RPL_FIELDS: RplStructuredFields = {
  komponenLayanan: "Layanan Dasar (Bimbingan Klasikal)",
  bidangLayanan: "Pribadi & Sosial",
  alokasiWaktu: "1 x 40 Menit (1 Pertemuan)",
  fungsiLayanan: "Pemahaman dan Pengembangan",
  sumberMateri:
    "Panduan Operasional Penyelenggaraan (POP) BK SMP Kemendikbudristek, Model Layanan BK SMP Fase D, dan Referensi Layanan BK.",
  tujuanUmum:
    "Peserta didik mampu memahami nilai karakter, membangun komunikasi asertif, dan menjaga iklim kelas yang saling menghormati.",
  tujuanKhusus:
    "1. Mengidentifikasi perilaku menghargai perbedaan antar teman sebaya.\n2. Mempraktikkan cara menolak ajakan negatif secara santun.\n3. Menyepakati komitmen kelas aman dan nyaman.",
  metodeTeknik: "Curah Pendapat, Diskusi Kelompok Kecil, Refleksi Terbimbing",
  mediaAlat: "Papan tulis, lembar kerja refleksi peserta didik, alat tulis",
  tahapAwal:
    "Guru BK membuka layanan dengan salam, doa, presensi, ice breaking singkat, serta menjelaskan tujuan dan alur kegiatan.",
  tahapInti: CORE_STAGE_TEMPLATES.POPBK,
  tahapPenutup:
    "Peserta didik menyimpulkan pembelajaran, Guru BK memberi penguatan positif, menyampaikan rencana tindak lanjut, dan menutup kegiatan dengan doa.",
  evaluasiProses:
    "Guru BK mengamati keaktifan diskusi, antusiasme peserta didik, serta kesesuaian waktu pelaksanaan langkah layanan.",
  evaluasiHasil:
    "Peserta didik mengisi refleksi singkat terkait pemahaman baru, sikap positif yang dirasakan, dan rencana aksi pribadi.",
};

const STRUCTURED_MARKER_START = "<!-- RPL_JSON:";
const STRUCTURED_MARKER_END = "-->";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&nbsp;", " ")
    .replace(/\s+/g, " ")
    .trim();
}

function serializeRplContentHtml(fields: RplStructuredFields): string {
  const encodedJson = JSON.stringify(fields).replaceAll("-->", "-- >");
  return `${STRUCTURED_MARKER_START}${encodedJson}${STRUCTURED_MARKER_END}
<section>
  <h4>Identitas &amp; Tujuan Layanan</h4>
  <p><strong>Komponen:</strong> ${escapeHtml(fields.komponenLayanan)} | <strong>Bidang:</strong> ${escapeHtml(fields.bidangLayanan)}</p>
  <p><strong>Tujuan Umum:</strong> ${escapeHtml(fields.tujuanUmum)}</p>
  <p><strong>Tujuan Khusus:</strong> ${escapeHtml(fields.tujuanKhusus)}</p>
  <h4>Langkah Pelaksanaan</h4>
  <p><strong>Tahap Awal:</strong> ${escapeHtml(fields.tahapAwal)}</p>
  <p><strong>Tahap Inti:</strong> ${escapeHtml(fields.tahapInti)}</p>
  <p><strong>Tahap Penutup:</strong> ${escapeHtml(fields.tahapPenutup)}</p>
  <h4>Evaluasi</h4>
  <p><strong>Evaluasi Proses:</strong> ${escapeHtml(fields.evaluasiProses)}</p>
  <p><strong>Evaluasi Hasil:</strong> ${escapeHtml(fields.evaluasiHasil)}</p>
</section>`;
}

function parseRplFields(doc: RplDocument): RplStructuredFields {
  const startIdx = doc.contentHtml.indexOf(STRUCTURED_MARKER_START);
  if (startIdx >= 0) {
    const jsonStart = startIdx + STRUCTURED_MARKER_START.length;
    const endIdx = doc.contentHtml.indexOf(STRUCTURED_MARKER_END, jsonStart);
    if (endIdx > jsonStart) {
      try {
        const parsed = JSON.parse(doc.contentHtml.slice(jsonStart, endIdx));
        return { ...DEFAULT_RPL_FIELDS, ...parsed };
      } catch {
        // Gunakan fallback standar bila penanda lama rusak
      }
    }
  }

  const plain = stripHtmlTags(doc.contentHtml);
  return {
    ...DEFAULT_RPL_FIELDS,
    tahapInti:
      plain && plain.length > 15
        ? plain
        : CORE_STAGE_TEMPLATES[doc.approach] || DEFAULT_RPL_FIELDS.tahapInti,
  };
}

export default function RplBkPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [docs, setDocs] = useState<RplDocument[]>([]);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [fields, setFields] = useState<RplStructuredFields>(DEFAULT_RPL_FIELDS);
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [copiedEval, setCopiedEval] = useState(false);

  // State Paket Modul 1 Tahun ke Depan (otomatis dari jawaban angket siswa)
  const [programBk, setProgramBk] = useState<ProgramBkDocument | null>(null);
  const [itemsByGrade, setItemsByGrade] = useState<Record<TargetGrade, ImuPdItem[]>>({
    VII: [],
    VIII: [],
    IX: [],
  });
  const [responses, setResponses] = useState<AnalyticsResponseInput[]>([]);
  const [completedKeys, setCompletedKeys] = useState<string[]>([]);
  const [moduleClassId, setModuleClassId] = useState("");
  const [activePackage, setActivePackage] = useState<ModuleTeachingPackage | null>(null);
  const [selectedModuleKey, setSelectedModuleKey] = useState<string | null>(null);
  const [loggingJournal, setLoggingJournal] = useState(false);
  const [includeAttachments, setIncludeAttachments] = useState(true);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [progRes, imuRes, ovJson, schoolJson] = await Promise.all([
        fetch("/api/v1/program"),
        fetch("/api/v1/assessments/imupd"),
        cachedFetchJson<{ success: boolean; data?: { classes?: NetriClass[] } }>(
          "/api/v1/netri/overview"
        ),
        cachedFetchJson<{ success: boolean; data?: SchoolSettingsBundle }>(
          "/api/v1/school"
        ),
      ]);
      const [progJson, imuJson] = await Promise.all([progRes.json(), imuRes.json()]);

      if (!progJson.success) {
        throw new Error(progJson.error?.message || "Gagal memuat dokumen RPL.");
      }

      const loadedDocs: RplDocument[] = progJson.data.rplDocuments ?? [];
      setDocs(loadedDocs);
      if (loadedDocs.length > 0) {
        setFields(parseRplFields(loadedDocs[0]));
      }

      const loadedProg: ProgramBkDocument | undefined = progJson.data.programBk;
      if (loadedProg) {
        setProgramBk(loadedProg);
        const rawCompleted = loadedProg.customSections?.completedModuleKeys;
        if (rawCompleted) {
          try {
            const parsed = JSON.parse(rawCompleted) as string[];
            if (Array.isArray(parsed)) setCompletedKeys(parsed);
          } catch {
            // abaikan
          }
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

      if (ovJson.success && ovJson.data) {
        const clsList = ovJson.data.classes ?? [];
        setClasses(clsList);
        if (clsList.length > 0 && !moduleClassId) {
          setModuleClassId(clsList[0].id);
        }
      }

      if (schoolJson.success && schoolJson.data) {
        setSchoolMeta(buildDocumentMeta(schoolJson.data));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat RPL BK.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const activeDoc = docs[activeIndex] ?? null;

  const classMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of classes) {
      map.set(c.id, c.name);
    }
    return map;
  }, [classes]);

  const analytics = useMemo(
    () => buildProgramAnalytics(itemsByGrade, responses, classes),
    [itemsByGrade, responses, classes]
  );

  const selectedModuleClass = useMemo(
    () => classes.find((c) => c.id === moduleClassId) ?? classes[0] ?? null,
    [classes, moduleClassId]
  );

  const yearlyModules = useMemo(() => {
    const grade: TargetGrade = (selectedModuleClass?.gradeLevel as TargetGrade) ?? "VII";
    const classRank = selectedModuleClass
      ? analytics.classTopicRankings.find((r) => r.classId === selectedModuleClass.id)
      : undefined;
    return buildYearlyModuleRoadmap(grade, classRank, itemsByGrade, completedKeys);
  }, [selectedModuleClass, analytics.classTopicRankings, itemsByGrade, completedKeys]);

  function handleApplyModule(mod: YearlyModuleItem) {
    if (!activeDoc) return;
    const approach = activeDoc.approach;
    const pkg = buildModuleTeachingPackage(mod, approach);
    const nextFields: RplStructuredFields = {
      ...fields,
      komponenLayanan: "Layanan Dasar (Bimbingan Klasikal)",
      bidangLayanan: mod.domain.charAt(0).toUpperCase() + mod.domain.slice(1),
      tujuanUmum: mod.alurCapaian || fields.tujuanUmum,
      tujuanKhusus: mod.tataranInternalisasi || fields.tujuanKhusus,
      tahapAwal: pkg.tahapAwal,
      tahapInti: pkg.tahapInti,
      tahapPenutup: pkg.tahapPenutup,
      evaluasiProses: pkg.evaluasiProses,
      evaluasiHasil: pkg.evaluasiHasil,
    };
    setFields(nextFields);
    setActivePackage(pkg);
    setSelectedModuleKey(mod.moduleKey);
    updateActiveDoc({
      netriClassId: selectedModuleClass?.id ?? activeDoc.netriClassId,
      topicTitle: mod.materiLayanan,
      alurCapaian: mod.alurCapaian,
      contentHtml: serializeRplContentHtml(nextFields),
    });
    toast.success(`Modul "${mod.materiLayanan}" dimuat beserta Bahan Ajar & LKPD Refleksi!`);
  }

  async function handleCompleteAndLogJournal() {
    if (!activeDoc || !selectedModuleClass) {
      toast.error("Pilih kelas sasaran terlebih dahulu.");
      return;
    }
    setLoggingJournal(true);
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const journalRes = await fetch("/api/v1/journals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          academicYear: programBk?.academicYear ?? "2026/2027",
          semester: programBk?.semester === "GENAP" ? "GENAP" : "GANJIL",
          activityDate: todayIso,
          targetSubject: `Kelas ${selectedModuleClass.name} (Sekelas - ${selectedModuleClass.studentCount} Siswa)`,
          serviceActivity: "Bimbingan Klasikal",
          descriptionText: `Pelaksanaan modul layanan (${activeDoc.approach}): "${activeDoc.topicTitle}". ${fields.tahapInti.slice(0, 160)}`,
          achievedOutcome:
            "Peserta didik mengikuti layanan dengan baik dan menyelesaikan LKPD refleksi diri.",
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      if (!journalRes.ok) {
        throw new Error("Gagal mencatat jurnal harian otomatis.");
      }

      if (selectedModuleKey && programBk) {
        const nextKeys = Array.from(new Set([...completedKeys, selectedModuleKey]));
        setCompletedKeys(nextKeys);
        await fetch("/api/v1/program", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            programBk: {
              visionMissionHtml: programBk.visionMissionHtml,
              needDescriptionHtml: programBk.needDescriptionHtml,
              customSections: { completedModuleKeys: JSON.stringify(nextKeys) },
            },
          }),
        });
      }
      toast.success(
        `Modul "${activeDoc.topicTitle}" ditandai selesai & otomatis tercatat ke Jurnal Harian Kelas ${selectedModuleClass.name}!`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mencatat ke jurnal.");
    } finally {
      setLoggingJournal(false);
    }
  }

  function handleSelectDoc(idx: number) {
    setActiveIndex(idx);
    if (docs[idx]) {
      setFields(parseRplFields(docs[idx]));
    }
  }

  function handleAddNewRpl() {
    const firstClassId = classes[0]?.id ?? "cls-7a";
    const newDoc: RplDocument = {
      id: crypto.randomUUID(),
      netriSchoolId: activeDoc?.netriSchoolId ?? "default",
      netriClassId: firstClassId,
      approach: "POPBK",
      topicTitle: "RPL Layanan Bimbingan Klasikal Baru",
      alurCapaian: "Kematangan Emosi & Komunikasi Positif Antar Peserta Didik",
      contentHtml: serializeRplContentHtml(DEFAULT_RPL_FIELDS),
      updatedAt: new Date().toISOString(),
    };
    const nextDocs = [newDoc, ...docs];
    setDocs(nextDocs);
    setActiveIndex(0);
    setFields(DEFAULT_RPL_FIELDS);
    toast.info("Draf RPL baru dibuat. Lengkapi isi layanan lalu simpan ke database.");
  }

  function updateActiveDoc(patch: Partial<RplDocument>) {
    if (!activeDoc) return;
    setDocs((prev) =>
      prev.map((d, i) => (i === activeIndex ? { ...d, ...patch } : d))
    );
  }

  function updateField<K extends keyof RplStructuredFields>(
    key: K,
    val: RplStructuredFields[K]
  ) {
    setFields((prev) => {
      const next = { ...prev, [key]: val };
      updateActiveDoc({ contentHtml: serializeRplContentHtml(next) });
      return next;
    });
  }

  function handleSwitchApproach(nextApproach: RplApproach) {
    const isDefaultCore = Object.values(CORE_STAGE_TEMPLATES).includes(
      fields.tahapInti
    );
    const nextInti = isDefaultCore
      ? CORE_STAGE_TEMPLATES[nextApproach]
      : fields.tahapInti;
    const nextFields = { ...fields, tahapInti: nextInti };
    setFields(nextFields);
    updateActiveDoc({
      approach: nextApproach,
      contentHtml: serializeRplContentHtml(nextFields),
    });
  }

  async function handleSaveRpl(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDoc) return;
    setSaving(true);
    try {
      const payloadDoc: RplDocument = {
        ...activeDoc,
        contentHtml: serializeRplContentHtml(fields),
        updatedAt: new Date().toISOString(),
      };
      const res = await fetch("/api/v1/program", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rplDocument: payloadDoc }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message || "Gagal menyimpan RPL.");
      toast.success("Rencana Pelaksanaan Layanan (RPL) berhasil disimpan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan RPL.");
    } finally {
      setSaving(false);
    }
  }

  const targetClassLabel = activeDoc
    ? classMap.get(activeDoc.netriClassId) || activeDoc.netriClassId
    : "-";

  async function handleExportDocx(
    paperSize?: PaperSize,
    cityAndDate?: string,
    orientation?: PaperOrientation
  ) {
    if (!activeDoc || !schoolMeta) return;
    invalidateClientCache("/api/v1/program");
    await exportDocumentToDocx(
      buildFullRplWithAttachmentsDocxPayload({
        filename: `RPL_BK_${activeDoc.approach}_${activeDoc.topicTitle.replace(/\s+/g, "_")}.docx`,
        academicYear: programBk?.academicYear ?? "2026/2027",
        paperSize: paperSize ?? schoolMeta.printSettings.paperSize,
        orientation: orientation ?? "portrait",
        approach: activeDoc.approach,
        approachLabel: APPROACH_LABELS[activeDoc.approach],
        targetClassLabel,
        topicTitle: activeDoc.topicTitle,
        alurCapaian: activeDoc.alurCapaian,
        fields,
        teachingPackage: activePackage ?? undefined,
        includeAttachments,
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
          principalTitle: schoolMeta.signature.principalTitle,
          principalName: schoolMeta.signature.principalName,
          principalNip: schoolMeta.signature.principalNip,
          cityAndDate:
            cityAndDate ||
            `${schoolMeta.signature.cityName}, ${formatIndonesianDate(activeDoc.updatedAt)}`,
          counselorTitle: schoolMeta.signature.counselorTitle,
          counselorName: schoolMeta.signature.counselorName,
          counselorIdLabel: schoolMeta.signature.counselorIdLabel,
          counselorNip: schoolMeta.signature.counselorNip,
        },
      })
    );
    toast.success(
      includeAttachments
        ? "Berkas RPL .docx lengkap Lampiran 1–3 (Bahan Ajar, LKPD & Evaluasi) berhasil diunduh."
        : "Berkas RPL ringkas .docx berhasil diunduh."
    );
  }

  async function handleCopyEvalLink() {
    const url = `${window.location.origin}/form-penilaian?peran=siswa`;
    await navigator.clipboard.writeText(url);
    setCopiedEval(true);
    toast.success("Tautan Evaluasi Klasikal Siswa berhasil disalin.");
    setTimeout(() => setCopiedEval(false), 2000);
  }

  return (
    <div className="space-y-6">
      <OfflineStatusBanner />

      <PageHeader
        title="RPL Bimbingan dan Konseling"
        description="Penyusunan Rencana Pelaksanaan Layanan terstruktur mendukung pendekatan POP BK SMP, Deep Learning, dan Kurikulum Berbasis Cinta (KBC)."
        badge="Permendikbud 111/2014"
        guide={{
          title: "Cara Menyusun & Evaluasi RPL",
          steps: [
            "Pilih draf RPL yang tersedia atau klik Tambah RPL untuk membuat pertemuan baru.",
            "Pilih pendekatan (POP BK, Deep Learning, atau KBC) dan lengkapi tujuan serta langkah kegiatan.",
            "Setelah mengajar di kelas, bagikan Tautan Evaluasi Siswa untuk merekam umpan balik hasil layanan.",
          ],
        }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyEvalLink()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copiedEval ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copiedEval ? "Tautan Evaluasi Disalin" : "Salin Tautan Evaluasi"}
            </button>
            <button
              type="button"
              onClick={handleAddNewRpl}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-bold text-slate-800 shadow-xs transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
            >
              <Plus className="h-4 w-4" />
              Tambah RPL
            </button>
          </div>
        }
      />

      {loading && <LoadingSkeleton rows={4} />}
      {!loading && error && <ErrorState message={error} onRetry={loadData} />}

      {!loading && !error && activeDoc && (
        <div className="space-y-6">
          {/* Paket Modul & Materi 1 Tahun ke Depan (Otomatis dari Angket 10 Tugas) */}
          <section className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Sparkles className="h-4 w-4 text-[var(--brand-primary)]" />
                  Paket Modul &amp; Materi 1 Tahun ke Depan (Otomatis dari Jawaban Siswa)
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Urutan modul menyesuaikan persentase kebutuhan tertinggi dari hasil angket kelas. Klik <strong>Pakai Modul</strong> untuk memuat RPL + Bahan Ajar + LKPD.
                </p>
              </div>
              <select
                value={moduleClassId}
                onChange={(e) => setModuleClassId(e.target.value)}
                className="min-h-[40px] rounded-xl border border-blue-200 bg-white px-3 text-sm font-semibold text-slate-800"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Kelas {c.name} ({c.gradeLevel})
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {yearlyModules.slice(0, 9).map((mod, idx) => (
                <div
                  key={mod.moduleKey}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-xs ${
                    mod.isCompleted
                      ? "border-emerald-200 bg-emerald-50/60"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-[var(--brand-primary)]">
                        #{idx + 1} • {mod.recommendedMonth} • {mod.domain.toUpperCase()}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold tabular-nums text-slate-700">
                        {mod.priorityPct}%
                      </span>
                    </div>
                    <p className="mt-1 font-bold text-slate-900">{mod.materiLayanan}</p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                      {mod.aspekPerkembangan}
                    </p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-semibold ${
                        mod.isCompleted ? "text-emerald-700" : "text-slate-500"
                      }`}
                    >
                      {mod.isCompleted ? "✓ Selesai" : "Belum dilaksanakan"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleApplyModule(mod)}
                      className="rounded-lg bg-[var(--brand-primary)] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[var(--brand-primary-hover)]"
                    >
                      Pakai Modul
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Form Penyusunan RPL Lebar Penuh (Atas) */}
          <form
            onSubmit={handleSaveRpl}
            className="w-full space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 sm:p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Daftar Dokumen RPL ({docs.length})
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {docs.map((d, idx) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handleSelectDoc(idx)}
                      className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-left text-sm font-semibold transition-all ${
                        idx === activeIndex
                          ? "border-[var(--brand-primary)] bg-blue-50 text-blue-900"
                          : "border-[var(--border-subtle)] bg-slate-50 text-slate-700 hover:bg-white"
                      }`}
                    >
                      {d.approach} — {d.topicTitle}
                    </button>
                  ))}
                </div>
              </div>

              <a
                href="#pratinjau-rpl-bk"
                className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-[var(--brand-primary)] hover:bg-blue-50"
              >
                Pratinjau &amp; Cetak ↓
              </a>
            </div>

              <div className="grid gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Pendekatan Pedagogik</span>
                  <select
                    value={activeDoc.approach}
                    onChange={(e) => handleSwitchApproach(e.target.value as RplApproach)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                  >
                    <option value="POPBK">POP BK SMP</option>
                    <option value="DL">Deep Learning (DL)</option>
                    <option value="KBC">Kurikulum Berbasis Cinta (KBC)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Sasaran Kelas</span>
                  <select
                    value={activeDoc.netriClassId}
                    onChange={(e) => updateActiveDoc({ netriClassId: e.target.value })}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                  >
                    {classes.length > 0 ? (
                      classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          Kelas {c.name} ({c.gradeLevel})
                        </option>
                      ))
                    ) : (
                      <option value={activeDoc.netriClassId}>{activeDoc.netriClassId}</option>
                    )}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Komponen Layanan</span>
                  <select
                    value={fields.komponenLayanan}
                    onChange={(e) => updateField("komponenLayanan", e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                  >
                    <option value="Layanan Dasar (Bimbingan Klasikal)">Layanan Dasar</option>
                    <option value="Layanan Peminatan dan Perencanaan Individual">
                      Peminatan &amp; Perencanaan Individual
                    </option>
                    <option value="Layanan Responsif (Konseling)">Layanan Responsif</option>
                    <option value="Dukungan Sistem">Dukungan Sistem</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Bidang Layanan</span>
                  <select
                    value={fields.bidangLayanan}
                    onChange={(e) => updateField("bidangLayanan", e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                  >
                    <option value="Pribadi">Pribadi</option>
                    <option value="Sosial">Sosial</option>
                    <option value="Pribadi & Sosial">Pribadi &amp; Sosial</option>
                    <option value="Belajar">Belajar</option>
                    <option value="Karier">Karier</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">Topik / Judul Layanan</span>
                <input
                  value={activeDoc.topicTitle}
                  onChange={(e) => updateActiveDoc({ topicTitle: e.target.value })}
                  required
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">
                  Capaian Layanan / Standar Kompetensi Kemandirian
                </span>
                <input
                  value={activeDoc.alurCapaian}
                  onChange={(e) => updateActiveDoc({ alurCapaian: e.target.value })}
                  required
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Alokasi Waktu</span>
                  <input
                    value={fields.alokasiWaktu}
                    onChange={(e) => updateField("alokasiWaktu", e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Fungsi Layanan</span>
                  <input
                    value={fields.fungsiLayanan}
                    onChange={(e) => updateField("fungsiLayanan", e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">Tujuan Umum</span>
                <textarea
                  rows={2}
                  value={fields.tujuanUmum}
                  onChange={(e) => updateField("tujuanUmum", e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">Tujuan Khusus</span>
                <textarea
                  rows={3}
                  value={fields.tujuanKhusus}
                  onChange={(e) => updateField("tujuanKhusus", e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Metode / Teknik</span>
                  <input
                    value={fields.metodeTeknik}
                    onChange={(e) => updateField("metodeTeknik", e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Media / Alat</span>
                  <input
                    value={fields.mediaAlat}
                    onChange={(e) => updateField("mediaAlat", e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">J. Sumber Materi (Lampiran 9 POP BK)</span>
                <input
                  value={fields.sumberMateri}
                  onChange={(e) => updateField("sumberMateri", e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={includeAttachments}
                  onChange={(e) => setIncludeAttachments(e.target.checked)}
                  className="h-4 w-4 accent-[var(--brand-primary)]"
                />
                Sertakan Lampiran 1–3 (Bahan Ajar, LKPD Refleksi &amp; Instrumen Evaluasi POP BK) di cetak PDF &amp; Word
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">1. Tahap Awal / Pendahuluan</span>
                <textarea
                  rows={2}
                  value={fields.tahapAwal}
                  onChange={(e) => updateField("tahapAwal", e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">
                    2. Tahap Inti ({activeDoc.approach})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateField("tahapInti", CORE_STAGE_TEMPLATES[activeDoc.approach])
                    }
                    className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Isi Kerangka {activeDoc.approach}
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={fields.tahapInti}
                  onChange={(e) => updateField("tahapInti", e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">3. Tahap Penutup</span>
                <textarea
                  rows={2}
                  value={fields.tahapPenutup}
                  onChange={(e) => updateField("tahapPenutup", e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Evaluasi Proses</span>
                  <textarea
                    rows={2}
                    value={fields.evaluasiProses}
                    onChange={(e) => updateField("evaluasiProses", e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-700">Evaluasi Hasil</span>
                  <textarea
                    rows={2}
                    value={fields.evaluasiHasil}
                    onChange={(e) => updateField("evaluasiHasil", e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                  />
                </label>
              </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleCompleteAndLogJournal()}
                disabled={loggingJournal}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
              >
                <NotebookPen className="h-4 w-4" />
                {loggingJournal ? "Mencatat..." : "Tandai Selesai & Catat ke Jurnal"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-6 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan RPL BK"}
              </button>
            </div>
          </form>

          {activePackage && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Lampiran Paket Siap Mengajar: Bahan Ajar &amp; LKPD Refleksi ({activeDoc.topicTitle})
              </h3>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-bold uppercase text-[var(--brand-primary)]">
                    Uraian Ringkas Bahan Ajar
                  </p>
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                    {activePackage.ringkasanMateri}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-bold uppercase text-teal-800">
                    LKPD Refleksi Peserta Didik
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                    {activePackage.lkpdQuestions.map((qText) => (
                      <li key={qText}>{qText}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* Pratinjau RPL Resmi Berstandar Kemendikbud (Bawah) */}
          <section id="pratinjau-rpl-bk" className="min-w-0">
            {schoolMeta && (
              <PaperPreview
                title="RENCANA PELAKSANAAN LAYANAN (RPL) BIMBINGAN DAN KONSELING"
                subtitle={`${APPROACH_LABELS[activeDoc.approach]} • Kelas ${targetClassLabel}`}
                kop={schoolMeta.kop}
                signature={schoolMeta.signature}
                initialPaperSize={schoolMeta.printSettings.paperSize}
                onExportDocx={handleExportDocx}
              >
                <div className="space-y-4 text-[11.5px] leading-relaxed">
                  <table className="compact-table w-full border-collapse border border-black text-left">
                    <tbody>
                      <tr>
                        <td className="w-[34%] border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          A. Komponen Layanan
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {fields.komponenLayanan}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          B. Bidang Layanan
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {fields.bidangLayanan}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          C. Topik / Tema Layanan
                        </td>
                        <td className="border border-black px-2.5 py-1.5 font-bold">
                          {activeDoc.topicTitle}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          D. Sasaran / Kelas
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          Peserta Didik Kelas {targetClassLabel}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          E. Alokasi Waktu &amp; Fungsi
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {fields.alokasiWaktu} — {fields.fungsiLayanan}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          F. Alur Capaian Layanan
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {activeDoc.alurCapaian}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          G. Metode &amp; Media
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {fields.metodeTeknik} | Media: {fields.mediaAlat}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          J. Sumber Materi
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {fields.sumberMateri || DEFAULT_RPL_FIELDS.sumberMateri}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="space-y-2 border border-black p-3">
                    <p className="flex items-center gap-1.5 font-bold uppercase text-slate-900">
                      <BookOpenCheck className="h-3.5 w-3.5" />
                      H. Tujuan Layanan
                    </p>
                    <p>
                      <strong>Tujuan Umum:</strong> {fields.tujuanUmum}
                    </p>
                    <div>
                      <strong>Tujuan Khusus:</strong>
                      {fields.tujuanKhusus.split("\n").map((line, i) => (
                        <p key={i} className="pl-3">
                          {line}
                        </p>
                      ))}
                    </div>
                  </div>

                  <table className="w-full border-collapse border border-black text-left">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="w-[26%] border border-black px-2.5 py-1.5 font-bold">
                          Tahap Kegiatan
                        </th>
                        <th className="border border-black px-2.5 py-1.5 font-bold">
                          Uraian Langkah Pelaksanaan Layanan
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black px-2.5 py-1.5 font-bold align-top">
                          1. Tahap Awal / Pendahuluan
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {fields.tahapAwal}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black px-2.5 py-1.5 font-bold align-top">
                          2. Tahap Inti ({activeDoc.approach})
                        </td>
                        <td className="border border-black px-2.5 py-1.5 space-y-1">
                          {fields.tahapInti.split("\n").map((line, i) => (
                            <p key={i}>{line}</p>
                          ))}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black px-2.5 py-1.5 font-bold align-top">
                          3. Tahap Penutup
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {fields.tahapPenutup}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <table className="w-full border-collapse border border-black text-left">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="w-1/2 border border-black px-2.5 py-1.5 font-bold">
                          Evaluasi Proses
                        </th>
                        <th className="w-1/2 border border-black px-2.5 py-1.5 font-bold">
                          Evaluasi Hasil
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black px-2.5 py-1.5 align-top">
                          {fields.evaluasiProses}
                        </td>
                        <td className="border border-black px-2.5 py-1.5 align-top">
                          {fields.evaluasiHasil}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {includeAttachments && (() => {
                    const previewPkg =
                      activePackage ??
                      buildModuleTeachingPackage(
                        {
                          materiLayanan: activeDoc.topicTitle,
                          aspekPerkembangan: activeDoc.alurCapaian,
                          alurCapaian: activeDoc.alurCapaian,
                          tataranInternalisasi: fields.tujuanKhusus,
                          domain: fields.bidangLayanan.toLowerCase().includes("sosial")
                            ? "sosial"
                            : fields.bidangLayanan.toLowerCase().includes("belajar")
                              ? "belajar"
                              : fields.bidangLayanan.toLowerCase().includes("karir") ||
                                  fields.bidangLayanan.toLowerCase().includes("karier")
                                ? "karir"
                                : "pribadi",
                          gradeLevel: targetClassLabel,
                        },
                        activeDoc.approach
                      );
                    return (
                      <>
                        <div className="doc-page-break pt-5">
                          <div className="screen-only-divider mb-3 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-400">
                            — Halaman Baru: Lampiran 1 Bahan Ajar —
                          </div>
                          <h3 className="!text-center text-[14px] font-bold uppercase underline">
                            LAMPIRAN 1: URAIAN MATERI / BAHAN AJAR LAYANAN
                          </h3>
                          <p className="mb-3 mt-1 text-center text-[11px] font-bold">
                            Topik: {activeDoc.topicTitle} • Kelas {targetClassLabel}
                          </p>
                          <p className="whitespace-pre-line">{previewPkg.ringkasanMateri}</p>
                        </div>

                        <div className="doc-page-break pt-5 space-y-3">
                          <div className="screen-only-divider mb-3 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-400">
                            — Halaman Baru: Lampiran 2 LKPD &amp; Lampiran 3 Evaluasi —
                          </div>
                          <h3 className="!text-center text-[14px] font-bold uppercase underline">
                            LAMPIRAN 2: LEMBAR KERJA PESERTA DIDIK (LKPD)
                          </h3>
                          <table className="compact-table w-full border-collapse border border-black text-left">
                            <tbody>
                              <tr><td className="w-[30%] border border-black px-2 py-1 font-bold">Nama Lengkap</td><td className="border border-black px-2 py-1">............................................................</td></tr>
                              <tr><td className="border border-black px-2 py-1 font-bold">Kelas / Absen</td><td className="border border-black px-2 py-1">{targetClassLabel} / .........</td></tr>
                              <tr><td className="border border-black px-2 py-1 font-bold">Tanggal</td><td className="border border-black px-2 py-1">............................................................</td></tr>
                            </tbody>
                          </table>
                          <ol className="ml-5 list-decimal space-y-2">
                            {previewPkg.lkpdQuestions.map((qText) => (
                              <li key={qText}>{qText.replace(/^\d+\.\s*/, "")}</li>
                            ))}
                          </ol>

                          <h3 className="!mt-6 !text-center text-[13.5px] font-bold uppercase underline">
                            LAMPIRAN 3: INSTRUMEN EVALUASI PROSES &amp; HASIL (POP BK)
                          </h3>
                          <table className="compact-table w-full border-collapse border border-black text-left text-[10.5px]">
                            <thead>
                              <tr className="bg-slate-100">
                                <th className="w-8 border border-black px-1.5 py-1">No</th>
                                <th className="border border-black px-1.5 py-1">Indikator Evaluasi Proses</th>
                                <th className="w-40 border border-black px-1.5 py-1">Pilihan</th>
                              </tr>
                            </thead>
                            <tbody>
                              {previewPkg.rubrikEvaluasiProses.map((ind, idx) => (
                                <tr key={ind}>
                                  <td className="border border-black px-1.5 py-1 text-center">{idx + 1}</td>
                                  <td className="border border-black px-1.5 py-1">{ind.replace(/^\d+\.\s*/, "")}</td>
                                  <td className="border border-black px-1.5 py-1">[ ] Baik [ ] Cukup [ ] Kurang</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <table className="compact-table w-full border-collapse border border-black text-left text-[10.5px]">
                            <thead>
                              <tr className="bg-slate-100">
                                <th className="w-8 border border-black px-1.5 py-1">No</th>
                                <th className="border border-black px-1.5 py-1">Indikator Evaluasi Hasil</th>
                                <th className="w-40 border border-black px-1.5 py-1">Pilihan</th>
                              </tr>
                            </thead>
                            <tbody>
                              {previewPkg.rubrikEvaluasiHasil.map((ind, idx) => (
                                <tr key={ind}>
                                  <td className="border border-black px-1.5 py-1 text-center">{idx + 1}</td>
                                  <td className="border border-black px-1.5 py-1">{ind.replace(/^\d+\.\s*/, "")}</td>
                                  <td className="border border-black px-1.5 py-1">[ ] Sangat Baik [ ] Baik [ ] Kurang</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </PaperPreview>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
