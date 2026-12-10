"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Plus, CheckCircle2 } from "lucide-react";
import { findSmpDocumentModule } from "@/core/domain/smp-document-catalog";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, formatIndonesianDate, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

interface ServiceDocRow {
  id: string;
  moduleSlug: string;
  title: string;
  targetSubject: string;
  documentDate: string;
  fields: Record<string, string>;
  confidentialNotes: string;
}

// Halaman Dinamis untuk seluruh modul di Pusat Dokumen RPL (Home Visit, Konferensi Kasus, Alih Kasus, Supervisi, Audit, Akreditasi, dll.)
export default function GuruDynamicDokumenPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const moduleDef = findSmpDocumentModule(slug);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [docs, setDocs] = useState<ServiceDocRow[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);

  const [title, setTitle] = useState("");
  const [targetSubject, setTargetSubject] = useState("");
  const [documentDate, setDocumentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [confidentialNotes, setConfidentialNotes] = useState("");
  const [savedMsg, setSavedMsg] = useState(false);

  const loadData = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const [resDoc, resSch] = await Promise.all([
        fetch(`/api/v1/documents?slug=${encodeURIComponent(slug)}`),
        fetch("/api/v1/school"),
      ]);
      const [jsonDoc, jsonSch] = await Promise.all([resDoc.json(), resSch.json()]);
      if (!jsonDoc.success || !jsonSch.success) {
        throw new Error("Gagal memuat arsip dokumen layanan.");
      }
      const list = jsonDoc.data as ServiceDocRow[];
      setDocs(list);
      if (list.length > 0 && !selectedDocId) {
        setSelectedDocId(list[0].id);
      }
      setSchoolBundle(jsonSch.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, [slug, selectedDocId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!moduleDef) return;
    const defaults: Record<string, string> = {};
    for (const f of moduleDef.fields) {
      if (f.defaultValue) defaults[f.key] = f.defaultValue;
    }
    setFieldValues(defaults);
    setTitle(`${moduleDef.title}`);
  }, [moduleDef]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!moduleDef) return;
    setSavedMsg(false);
    const res = await fetch("/api/v1/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        moduleSlug: moduleDef.slug,
        title: title.trim() || moduleDef.title,
        targetSubject: targetSubject.trim(),
        documentDate,
        fields: fieldValues,
        confidentialNotes: confidentialNotes.trim() || undefined,
        idempotencyKey: crypto.randomUUID(),
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setSavedMsg(true);
      setTargetSubject("");
      setConfidentialNotes("");
      setSelectedDocId(json.data.id);
      await loadData();
    }
  }

  if (!moduleDef) {
    return (
      <EmptyState
        title="Modul dokumen tidak ditemukan"
        description="Kembali ke Pusat Dokumen RPL untuk memilih salah satu dari 28 modul layanan SMP."
      />
    );
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !schoolBundle) {
    return <ErrorState message={error ?? "Gagal memuat."} onRetry={() => void loadData()} />;
  }

  const docMeta = buildDocumentMeta(schoolBundle);
  const activeDoc = docs.find((d) => d.id === selectedDocId) ?? docs[0] ?? null;

  const previewFields = activeDoc ? activeDoc.fields : fieldValues;
  const previewTitle = activeDoc ? activeDoc.title : title || moduleDef.title;
  const previewSubject = activeDoc ? activeDoc.targetSubject : targetSubject || "Peserta Didik SMP";
  const previewDate = activeDoc ? activeDoc.documentDate : documentDate;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/guru/pusat-dokumen"
            className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Pusat Dokumen RPL (28 Modul)
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{moduleDef.title}</h1>
          <p className="text-sm text-[var(--text-secondary)]">{moduleDef.subtitle}</p>
        </div>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-900">
          <CheckCircle2 className="h-4 w-4" />
          Dokumen berhasil disimpan ke arsip terenkripsi dan siap dicetak PDF/Word.
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 xl:col-span-5"
        >
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Plus className="h-4 w-4 text-[var(--brand-primary)]" />
            Buat Dokumen Baru
          </h2>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Judul Dokumen</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium">Sasaran (Siswa / Kelas)</span>
              <input
                type="text"
                required
                placeholder="Contoh: Kelas VIII-A / Dimas"
                value={targetSubject}
                onChange={(e) => setTargetSubject(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium">Tanggal Dokumen</span>
              <input
                type="date"
                required
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>
          </div>

          {moduleDef.fields.map((field) => (
            <label key={field.key} className="flex flex-col gap-1 text-xs">
              <span className="font-medium">{field.label}</span>
              {field.type === "textarea" ? (
                <textarea
                  rows={3}
                  required
                  placeholder={field.placeholder}
                  value={fieldValues[field.key] ?? ""}
                  onChange={(e) =>
                    setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-sm"
                />
              ) : (
                <input
                  type="text"
                  required
                  placeholder={field.placeholder}
                  value={fieldValues[field.key] ?? ""}
                  onChange={(e) =>
                    setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                />
              )}
            </label>
          ))}

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Catatan Rahasia Guru BK (Terenkripsi AES-256-GCM)</span>
            <textarea
              rows={2}
              placeholder="Opsional, tidak ikut dicetak bila bersifat rahasia..."
              value={confidentialNotes}
              onChange={(e) => setConfidentialNotes(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-sm"
            />
          </label>

          <button
            type="submit"
            className="min-h-[44px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
          >
            Simpan Dokumen
          </button>
        </form>

        <section className="space-y-3 xl:col-span-7">
          {docs.length > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
              <span className="text-xs font-semibold">Arsip Tersimpan:</span>
              <select
                value={activeDoc?.id ?? ""}
                onChange={(e) => setSelectedDocId(e.target.value)}
                className="min-h-[36px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 text-xs"
              >
                {docs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.documentDate} — {d.title} ({d.targetSubject})
                  </option>
                ))}
              </select>
            </div>
          )}

          <PaperPreview
            title={moduleDef.title.toUpperCase()}
            subtitle={`${previewTitle} • Tanggal: ${formatIndonesianDate(previewDate)}`}
            kop={docMeta.kop}
            signature={docMeta.signature}
            initialPaperSize={docMeta.printSettings.paperSize}
            onExportDocx={async (paperSize, cityAndDate) => {
              await exportDocumentToDocx({
                filename: `${moduleDef.slug}_${previewDate}`,
                paperSize,
                kop: {
                  agencyLine1: docMeta.kop.agencyLine1,
                  agencyLine2: docMeta.kop.agencyLine2,
                  schoolName: docMeta.kop.schoolName,
                  schoolAddress: docMeta.kop.addressLine,
                  schoolContact: docMeta.kop.contactLine,
                },
                documentTitle: moduleDef.title.toUpperCase(),
                documentSubtitle: `Sasaran: ${previewSubject} | Tanggal: ${formatIndonesianDate(previewDate)}`,
                paragraphs: moduleDef.fields.map((f) => ({
                  heading: f.label,
                  body: previewFields[f.key] || "-",
                })),
                signature: {
                  ...docMeta.signature,
                  cityAndDate,
                },
              });
            }}
          >
            <p>
              <strong>Sasaran / Subjek:</strong> {previewSubject}
              <br />
              <strong>Tanggal Pelaksanaan:</strong> {formatIndonesianDate(previewDate)}
            </p>
            <table>
              <tbody>
                {moduleDef.fields.map((f) => (
                  <tr key={f.key}>
                    <th style={{ width: "32%" }}>{f.label}</th>
                    <td style={{ whiteSpace: "pre-line" }}>{previewFields[f.key] || "-"}</td>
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
