"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, Check, Copy, Plus, Save, Sparkles } from "lucide-react";
import type { NetriClass, RplApproach, RplDocument } from "@/contracts";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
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
  const [mobilePane, setMobilePane] = useState<"form" | "preview">("form");

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [progRes, ovRes, schoolRes] = await Promise.all([
        fetch("/api/v1/program"),
        fetch("/api/v1/netri/overview"),
        fetch("/api/v1/school"),
      ]);
      const [progJson, ovJson, schoolJson] = await Promise.all([
        progRes.json(),
        ovRes.json(),
        schoolRes.json(),
      ]);

      if (!progJson.success) {
        throw new Error(progJson.error?.message || "Gagal memuat dokumen RPL.");
      }

      const loadedDocs: RplDocument[] = progJson.data.rplDocuments ?? [];
      setDocs(loadedDocs);
      if (loadedDocs.length > 0) {
        setFields(parseRplFields(loadedDocs[0]));
      }

      if (ovJson.success) {
        setClasses(ovJson.data.classes ?? []);
      }

      if (schoolJson.success) {
        setSchoolMeta(buildDocumentMeta(schoolJson.data as SchoolSettingsBundle));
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

  async function handleExportDocx() {
    if (!activeDoc || !schoolMeta) return;
    await exportDocumentToDocx({
      filename: `RPL_BK_${activeDoc.approach}_${activeDoc.topicTitle.replace(/\s+/g, "_")}`,
      paperSize: schoolMeta.printSettings.paperSize,
      kop: {
        agencyLine1: schoolMeta.kop.agencyLine1,
        agencyLine2: schoolMeta.kop.agencyLine2,
        schoolName: schoolMeta.kop.schoolName,
        schoolAddress: schoolMeta.kop.addressLine,
        schoolContact: schoolMeta.kop.contactLine,
        agencyLogoDataUri: schoolMeta.kop.agencyLogoDataUri,
        schoolLogoDataUri: schoolMeta.kop.schoolLogoDataUri,
      },
      documentTitle: "RENCANA PELAKSANAAN LAYANAN (RPL) BIMBINGAN DAN KONSELING",
      documentSubtitle: `${APPROACH_LABELS[activeDoc.approach]} • Kelas ${targetClassLabel}`,
      table: {
        headers: ["Komponen RPL (Standar Permendikbud No. 111/2014)", "Rincian Layanan"],
        rows: [
          ["A. Komponen Layanan", fields.komponenLayanan],
          ["B. Bidang Layanan", fields.bidangLayanan],
          ["C. Topik / Tema Layanan", activeDoc.topicTitle],
          ["D. Sasaran / Kelas", `Peserta Didik Kelas ${targetClassLabel}`],
          ["E. Alokasi Waktu", fields.alokasiWaktu],
          ["F. Fungsi Layanan", fields.fungsiLayanan],
          ["G. Capaian Layanan", activeDoc.alurCapaian],
          ["H. Metode / Teknik & Media", `${fields.metodeTeknik} | Media: ${fields.mediaAlat}`],
        ],
      },
      paragraphs: [
        { heading: "1. Tujuan Umum", body: fields.tujuanUmum },
        { heading: "2. Tujuan Khusus", body: fields.tujuanKhusus },
        { heading: "3. Tahap Awal / Pendahuluan", body: fields.tahapAwal },
        {
          heading: `4. Tahap Inti (${activeDoc.approach})`,
          body: fields.tahapInti,
        },
        { heading: "5. Tahap Penutup", body: fields.tahapPenutup },
        { heading: "6. Evaluasi Proses", body: fields.evaluasiProses },
        { heading: "7. Evaluasi Hasil", body: fields.evaluasiHasil },
      ],
      signature: {
        principalTitle: schoolMeta.signature.principalTitle,
        principalName: schoolMeta.signature.principalName,
        principalNip: schoolMeta.signature.principalNip,
        cityAndDate: `${schoolMeta.signature.cityName}, ${formatIndonesianDate(
          activeDoc.updatedAt
        )}`,
        counselorTitle: schoolMeta.signature.counselorTitle,
        counselorName: schoolMeta.signature.counselorName,
        counselorIdLabel: schoolMeta.signature.counselorIdLabel,
        counselorNip: schoolMeta.signature.counselorNip,
      },
    });
    toast.success("Berkas RPL .docx berhasil diunduh.");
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
        <div className="space-y-4">
          <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 xl:hidden">
            <button
              type="button"
              onClick={() => setMobilePane("form")}
              className={`min-h-[44px] flex-1 rounded-xl text-sm font-semibold ${
                mobilePane === "form" ? "bg-[var(--brand-primary)] text-white" : "text-slate-600"
              }`}
            >
              1. Isi Formulir
            </button>
            <button
              type="button"
              onClick={() => setMobilePane("preview")}
              className={`min-h-[44px] flex-1 rounded-xl text-sm font-semibold ${
                mobilePane === "preview" ? "bg-[var(--brand-primary)] text-white" : "text-slate-600"
              }`}
            >
              2. Pratinjau &amp; Cetak
            </button>
          </div>

          <div className="grid gap-6 xl:grid-cols-12">
            {/* Kolom Form Terstruktur RPL */}
            <form
              onSubmit={handleSaveRpl}
              className={`min-w-0 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-xs xl:col-span-5 ${
                mobilePane === "form" ? "block" : "hidden xl:block"
              }`}
            >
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
                      className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition-all ${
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

              <button
                type="submit"
                disabled={saving}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan RPL BK"}
              </button>
            </form>

            {/* Pratinjau RPL Resmi Berstandar Kemendikbud */}
            <div
              className={`min-w-0 xl:col-span-7 ${
                mobilePane === "preview" ? "block" : "hidden xl:block"
              }`}
            >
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
                  <table className="w-full border-collapse border border-black text-left">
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
                </div>
              </PaperPreview>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
