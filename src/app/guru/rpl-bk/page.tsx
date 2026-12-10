"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, CheckCircle2 } from "lucide-react";
import type { RplApproach, RplDocument } from "@/contracts";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

const APPROACH_INFO: Record<RplApproach, string> = {
  POPBK: "POPBK Kurikulum Merdeka",
  DL: "Deep Learning (Pembelajaran Mendalam)",
  KBC: "Kurikulum Berbasis Cinta (KBC)",
};

// Halaman RPL BK dengan 3 pilihan pendekatan (POPBK, DL, KBC) + Split-Screen Editor & PDF/DOCX
export default function GuruRplBkPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const [rplDocs, setRplDocs] = useState<RplDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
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
        throw new Error("Gagal memuat daftar RPL BK.");
      }
      const docs = progJson.data.rplDocuments as RplDocument[];
      setRplDocs(docs);
      if (docs.length > 0 && !selectedId) {
        setSelectedId(docs[0].id);
      }
      setSchoolBundle(schJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat RPL.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeDoc = rplDocs.find((d) => d.id === selectedId) ?? rplDocs[0] ?? null;

  function updateActiveDoc(patch: Partial<RplDocument>) {
    if (!activeDoc) return;
    setRplDocs((prev) =>
      prev.map((d) => (d.id === activeDoc.id ? { ...d, ...patch } : d))
    );
  }

  async function handleSave() {
    if (!activeDoc) return;
    setSaving(true);
    setSavedMsg(false);
    try {
      const res = await fetch("/api/v1/program", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rplDocument: activeDoc }),
      });
      if (res.ok) setSavedMsg(true);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !activeDoc || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Dokumen RPL tidak tersedia."}
        onRetry={() => void loadData()}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);
  const plainBody = activeDoc.contentHtml
    .replace(/<\/(p|h3|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">RPL BK (3 Pendekatan Kurikulum)</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Pilih topik layanan, ubah pendekatan (POPBK, Deep Learning, KBC), dan unduh
            PDF atau Word (.docx).
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
        >
          <Save className="h-4 w-4" />
          {saving ? "Menyimpan..." : "Simpan RPL"}
        </button>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-900">
          <CheckCircle2 className="h-4 w-4" />
          RPL BK berhasil disimpan.
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 xl:col-span-5">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold">Pilih Materi Layanan</span>
            <select
              value={activeDoc.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2.5 text-sm"
            >
              {rplDocs.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  [{doc.approach}] {doc.topicTitle}
                </option>
              ))}
            </select>
          </label>

          <div>
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Pendekatan Kurikulum RPL
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(["POPBK", "DL", "KBC"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateActiveDoc({ approach: mode })}
                  className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-xs font-bold transition-colors ${
                    activeDoc.approach === mode
                      ? "border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--surface-canvas)]"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
              Aktif: {APPROACH_INFO[activeDoc.approach]}
            </p>
          </div>

          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold">Topik Layanan</span>
            <input
              type="text"
              value={activeDoc.topicTitle}
              onChange={(e) => updateActiveDoc({ topicTitle: e.target.value })}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold">Isi Langkah &amp; Materi RPL (HTML/Teks)</span>
            <textarea
              rows={10}
              value={activeDoc.contentHtml}
              onChange={(e) => updateActiveDoc({ contentHtml: e.target.value })}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3 font-mono text-xs"
            />
          </label>
        </section>

        <section className="xl:col-span-7">
          <PaperPreview
            title={`RENCANA PELAKSANAAN LAYANAN (${activeDoc.approach})`}
            subtitle={`Topik: ${activeDoc.topicTitle}`}
            kop={docMeta.kop}
            signature={docMeta.signature}
            initialPaperSize={docMeta.printSettings.paperSize}
            onExportDocx={async (paperSize, cityAndDate) => {
              await exportDocumentToDocx({
                filename: `RPL_${activeDoc.approach}_${activeDoc.topicTitle.replace(/\s+/g, "_")}`,
                paperSize,
                kop: {
                  agencyLine1: docMeta.kop.agencyLine1,
                  agencyLine2: docMeta.kop.agencyLine2,
                  schoolName: docMeta.kop.schoolName,
                  schoolAddress: docMeta.kop.addressLine,
                  schoolContact: docMeta.kop.contactLine,
                },
                documentTitle: `RENCANA PELAKSANAAN LAYANAN (${APPROACH_INFO[activeDoc.approach]})`,
                documentSubtitle: `Topik: ${activeDoc.topicTitle}`,
                paragraphs: [
                  { heading: "Alur Capaian Layanan", body: activeDoc.alurCapaian },
                  { heading: "Rincian Skenario Layanan", body: plainBody },
                ],
                signature: {
                  ...docMeta.signature,
                  cityAndDate,
                },
              });
            }}
          >
            <p>
              <strong>Pendekatan:</strong> {APPROACH_INFO[activeDoc.approach]}
            </p>
            <p>
              <strong>Alur Capaian:</strong> {activeDoc.alurCapaian}
            </p>
            <div dangerouslySetInnerHTML={{ __html: activeDoc.contentHtml }} />
          </PaperPreview>
        </section>
      </div>
    </div>
  );
}
