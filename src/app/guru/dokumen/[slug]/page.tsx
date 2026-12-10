"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { FilePlus2, Lock, ShieldCheck } from "lucide-react";
import { findSmpDocumentModule } from "@/core/domain/smp-document-catalog";
import type { StoredServiceDocument } from "@/core/data/bk-fase3-store";
import { enqueueOfflineMutation } from "@/core/offline/idb-queue";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import {
  PaperPreview,
  type DocumentSignatureLayout,
} from "@/components/documents/paper-preview";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast-provider";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  OfflineStatusBanner,
} from "@/components/ui/screen-states";

const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

function resolveSignatureLayout(slug: string): DocumentSignatureLayout {
  if (
    slug.includes("kunjungan-rumah") ||
    slug.includes("alih-tangan") ||
    slug.includes("konferensi-kasus") ||
    slug.includes("perjanjian")
  ) {
    return "with_parent";
  }
  if (slug.includes("supervisi") || slug.includes("audit")) {
    return "with_supervisor";
  }
  return "standard";
}

export default function DynamicDocumentModulePage() {
  const toast = useToast();
  const params = useParams<{ slug: string }>();
  const slug = typeof params.slug === "string" ? params.slug : "";
  const mod = useMemo(() => findSmpDocumentModule(slug), [slug]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<StoredServiceDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );

  // State formulir dinamis
  const [targetSubject, setTargetSubject] = useState("");
  const [documentDate, setDocumentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [confidentialNotes, setConfidentialNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [mobilePane, setMobilePane] = useState<"form" | "preview">("form");

  async function loadAll() {
    if (!mod) return;
    setLoading(true);
    setError(null);
    try {
      const [docsRes, schoolRes] = await Promise.all([
        fetch(`/api/v1/documents?slug=${encodeURIComponent(mod.slug)}`),
        fetch("/api/v1/school"),
      ]);
      const [docsJson, schoolJson] = await Promise.all([
        docsRes.json(),
        schoolRes.json(),
      ]);

      if (!docsJson.success) {
        throw new Error(docsJson.error?.message || "Gagal memuat arsip dokumen.");
      }

      const list: StoredServiceDocument[] = docsJson.data ?? [];
      setDocuments(list);
      if (list.length > 0 && !selectedDocId) {
        setSelectedDocId(list[0].id);
      }
      if (schoolJson.success) {
        setSchoolMeta(buildDocumentMeta(schoolJson.data as SchoolSettingsBundle));
      }

      const defaults: Record<string, string> = {};
      for (const f of mod.fields) {
        defaults[f.key] = "";
      }
      setFieldValues((prev) => ({ ...defaults, ...prev }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat modul dokumen.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod?.slug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!mod) return;
    setSaving(true);
    const idempotencyKey = crypto.randomUUID();
    const payload = {
      moduleSlug: mod.slug,
      category: mod.category,
      title: mod.title,
      targetSubject,
      documentDate,
      fields: fieldValues,
      confidentialNotes: confidentialNotes.trim() || undefined,
      idempotencyKey,
    };

    try {
      const res = await fetch("/api/v1/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message || "Gagal menyimpan dokumen.");
      }

      setTargetSubject("");
      setConfidentialNotes("");
      const cleared: Record<string, string> = {};
      for (const f of mod.fields) {
        cleared[f.key] = "";
      }
      setFieldValues(cleared);
      setSelectedDocId(json.data.id);
      toast.success("Dokumen resmi berhasil disimpan ke arsip sekolah.");
      await loadAll();
    } catch (err) {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueueOfflineMutation({
          endpoint: "/api/v1/documents",
          method: "POST",
          payload,
          idempotencyKey,
        });
        toast.info("Sedang offline: dokumen masuk antrean sinkronisasi lokal.");
      } else {
        toast.error(err instanceof Error ? err.message : "Gagal menyimpan dokumen.");
      }
    } finally {
      setSaving(false);
    }
  }

  const activeDoc =
    documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  const sigLayout = resolveSignatureLayout(mod?.slug ?? "");
  const isConfidentialDoc = Boolean(
    mod &&
      (mod.category === "responsif" ||
        mod.slug.includes("konseling") ||
        mod.slug.includes("kasus") ||
        mod.slug.includes("kunjungan-rumah") ||
        mod.slug.includes("alih-tangan"))
  );

  async function handleExportDocx(doc: StoredServiceDocument) {
    if (!mod || !schoolMeta) return;

    const sectionParagraphs = mod.fields.map((f, idx) => ({
      heading: `${ROMAN_NUMERALS[idx] ?? idx + 1}. ${f.label}`,
      body: doc.fields[f.key]?.trim() || "-",
    }));

    const parentFallback =
      doc.fields.namaOrtu || doc.fields.orangTua || "Orang Tua / Wali Peserta Didik";

    await exportDocumentToDocx({
      filename: `${mod.slug}_${doc.targetSubject.replace(/\s+/g, "_")}`,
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
      confidentialStamp: isConfidentialDoc
        ? "RAHASIA — ARSIP INTERNAL BIMBINGAN DAN KONSELING"
        : undefined,
      documentTitle: mod.title.toUpperCase(),
      documentSubtitle: mod.subtitle,
      table: {
        headers: ["Informasi Administrasi Dokumen", "Keterangan Resmi"],
        rows: [
          ["Judul Dokumen", mod.title],
          ["Tanggal Pelaksanaan", formatIndonesianDate(doc.documentDate)],
          ["Sasaran / Subjek Layanan", doc.targetSubject],
          ["Guru BK Pelaksana", schoolMeta.signature.counselorName],
          ["Kategori Administrasi", mod.category.toUpperCase()],
        ],
      },
      paragraphs: sectionParagraphs,
      signature: {
        principalTitle: schoolMeta.signature.principalTitle,
        principalName: schoolMeta.signature.principalName,
        principalNip: schoolMeta.signature.principalNip,
        cityAndDate: `${schoolMeta.signature.cityName}, ${formatIndonesianDate(
          doc.documentDate
        )}`,
        counselorTitle: schoolMeta.signature.counselorTitle,
        counselorName: schoolMeta.signature.counselorName,
        counselorIdLabel: schoolMeta.signature.counselorIdLabel,
        counselorNip: schoolMeta.signature.counselorNip,
      },
      signatureLayout: sigLayout,
      extraSigners:
        sigLayout === "with_parent"
          ? { parentName: parentFallback }
          : sigLayout === "with_supervisor"
            ? {
                supervisorTitle: "Kepala Sekolah / Pengawas",
                supervisorName: schoolMeta.signature.principalName,
              }
            : undefined,
    });
    toast.success("Berkas .docx dokumen berhasil diunduh.");
  }

  if (!mod) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Modul Dokumen Tidak Ditemukan"
          backHref="/guru/pusat-dokumen"
          backLabel="Kembali ke Pusat Dokumen"
        />
        <ErrorState message="Tautan modul dokumen BK SMP tidak terdaftar pada katalog." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <OfflineStatusBanner />

      <PageHeader
        title={mod.title}
        description={mod.subtitle}
        backHref="/guru/pusat-dokumen"
        backLabel="Kembali ke Pusat Dokumen"
        badge={isConfidentialDoc ? "Arsip Rahasia BK" : mod.category}
        guide={{
          title: "Cara Mengisi & Mencetak Dokumen",
          steps: [
            "Lengkapi subjek/sasaran layanan dan tanggal pelaksanaan pada formulir di samping.",
            "Isi setiap kolom berita acara atau catatan layanan, lalu klik Simpan & Buat Pratinjau.",
            "Pilih dokumen dari daftar Arsip Tersimpan lalu cetak PDF atau unduh berkas Word ber-kop resmi.",
          ],
        }}
      />

      {loading && <LoadingSkeleton rows={3} />}
      {!loading && error && <ErrorState message={error} onRetry={loadAll} />}

      {!loading && !error && (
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
            {/* Kolom Formulir + Arsip */}
            <div
              className={`min-w-0 space-y-5 xl:col-span-5 ${
                mobilePane === "form" ? "block" : "hidden xl:block"
              }`}
            >
              <form
                onSubmit={handleSubmit}
                className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <span className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
                    <FilePlus2 className="h-4 w-4 text-[var(--brand-primary)]" />
                    Buat Laporan Baru
                  </span>
                  {isConfidentialDoc && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">
                      <Lock className="h-3.5 w-3.5" />
                      Rahasia BK
                    </span>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-semibold text-slate-700">
                      Sasaran / Subjek (Siswa / Kelas)
                    </span>
                    <input
                      value={targetSubject}
                      onChange={(e) => setTargetSubject(e.target.value)}
                      required
                      placeholder="Contoh: Ahmad / Kelas 8B"
                      className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-semibold text-slate-700">
                      Tanggal Pelaksanaan
                    </span>
                    <input
                      type="date"
                      value={documentDate}
                      onChange={(e) => setDocumentDate(e.target.value)}
                      required
                      className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                    />
                  </label>
                </div>

                {mod.fields.map((field) => (
                  <label key={field.key} className="flex flex-col gap-1.5 text-sm">
                    <span className="font-semibold text-slate-700">{field.label}</span>
                    {field.type === "textarea" ? (
                      <textarea
                        rows={3}
                        required
                        value={fieldValues[field.key] ?? ""}
                        onChange={(e) =>
                          setFieldValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        placeholder={field.placeholder}
                        className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900"
                      />
                    ) : (
                      <input
                        type="text"
                        required
                        value={fieldValues[field.key] ?? ""}
                        onChange={(e) =>
                          setFieldValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        placeholder={field.placeholder}
                        className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900"
                      />
                    )}
                  </label>
                ))}

                {isConfidentialDoc && (
                  <label className="flex flex-col gap-1.5 rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 text-sm">
                    <span className="flex items-center gap-1.5 font-bold text-rose-900">
                      <ShieldCheck className="h-4 w-4" />
                      Catatan Klinis Rahasia (Opsional • Internal Konselor)
                    </span>
                    <textarea
                      rows={2}
                      value={confidentialNotes}
                      onChange={(e) => setConfidentialNotes(e.target.value)}
                      placeholder="Contoh: Catatan asesmen sensitif khusus konselor..."
                      className="rounded-lg border border-rose-200 bg-white p-2.5 text-sm text-slate-900"
                    />
                  </label>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                >
                  {saving ? "Menyimpan..." : "Simpan & Buat Pratinjau"}
                </button>
              </form>

              {/* Daftar Arsip Tersimpan */}
              <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-xs">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Arsip Tersimpan ({documents.length})
                </p>
                {documents.length === 0 ? (
                  <EmptyState
                    title="Belum ada arsip untuk modul ini"
                    description="Isi formulir di atas untuk menerbitkan berita acara atau laporan pertama."
                  />
                ) : (
                  <div className="space-y-2">
                    {documents.map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setSelectedDocId(doc.id)}
                        className={`min-h-[44px] w-full rounded-xl border p-3.5 text-left text-sm transition-all ${
                          activeDoc?.id === doc.id
                            ? "border-[var(--brand-primary)] bg-blue-50 text-blue-950 shadow-xs"
                            : "border-[var(--border-subtle)] bg-slate-50 text-slate-700 hover:bg-white"
                        }`}
                      >
                        <p className="font-bold">{doc.targetSubject}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatIndonesianDate(doc.documentDate)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Kolom Pratinjau Berita Acara Formal */}
            <div
              className={`min-w-0 xl:col-span-7 ${
                mobilePane === "preview" ? "block" : "hidden xl:block"
              }`}
            >
            {activeDoc && schoolMeta && (
              <PaperPreview
                title={mod.title.toUpperCase()}
                subtitle={mod.subtitle}
                confidentialStamp={
                  isConfidentialDoc
                    ? "RAHASIA — ARSIP INTERNAL BIMBINGAN DAN KONSELING"
                    : undefined
                }
                signatureLayout={sigLayout}
                extraSigners={
                  sigLayout === "with_parent"
                    ? {
                        parentName:
                          activeDoc.fields.namaOrtu ||
                          activeDoc.fields.orangTua ||
                          "Orang Tua / Wali Peserta Didik",
                      }
                    : sigLayout === "with_supervisor"
                      ? {
                          supervisorTitle: "Kepala Sekolah / Pengawas",
                          supervisorName: schoolMeta.signature.principalName,
                        }
                      : undefined
                }
                kop={schoolMeta.kop}
                signature={schoolMeta.signature}
                initialPaperSize={schoolMeta.printSettings.paperSize}
                onExportDocx={() => handleExportDocx(activeDoc)}
              >
                <div className="space-y-4 text-[11.5px] leading-relaxed">
                  <table className="w-full border-collapse border border-black text-left">
                    <tbody>
                      <tr>
                        <td className="w-[34%] border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          Sasaran / Subjek Layanan
                        </td>
                        <td className="border border-black px-2.5 py-1.5 font-semibold">
                          {activeDoc.targetSubject}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          Hari / Tanggal Pelaksanaan
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {formatIndonesianDate(activeDoc.documentDate)}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black bg-slate-50 px-2.5 py-1.5 font-bold">
                          Guru BK Pelaksana
                        </td>
                        <td className="border border-black px-2.5 py-1.5">
                          {schoolMeta.signature.counselorName}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="space-y-3">
                    {mod.fields.map((f, idx) => (
                      <section key={f.key} className="space-y-1">
                        <h4 className="font-bold text-slate-900">
                          {ROMAN_NUMERALS[idx] ?? idx + 1}. {f.label}
                        </h4>
                        <div className="border-l-2 border-slate-300 pl-3 text-justify">
                          {(activeDoc.fields[f.key] || "-")
                            .split("\n")
                            .map((line, lIdx) => (
                              <p key={lIdx}>{line}</p>
                            ))}
                        </div>
                      </section>
                    ))}
                  </div>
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
