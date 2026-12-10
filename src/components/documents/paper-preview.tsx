"use client";

import { useRef, useState } from "react";
import { Printer, FileText, Settings2 } from "lucide-react";
import type { PaperSize } from "@/contracts";

export interface PaperPreviewProps {
  title: string;
  subtitle?: string;
  kop: {
    agencyLine1: string;
    agencyLine2: string;
    schoolName: string;
    addressLine: string;
    contactLine: string;
    agencyLogoDataUri?: string | null;
    schoolLogoDataUri?: string | null;
  };
  signature: {
    principalTitle: string;
    principalName: string;
    principalNip: string;
    cityName: string;
    counselorTitle: string;
    counselorName: string;
    counselorNip: string;
  };
  initialPaperSize?: PaperSize;
  initialPaddingPx?: number;
  initialLineHeight?: number;
  onExportDocx?: (paperSize: PaperSize, printDateLabel: string) => Promise<void>;
  children: React.ReactNode;
}

// Komponen Live Preview Kertas A4/F4 + Cetak/Simpan PDF 100% di sisi klien
// Menghemat kuota Vercel Serverless & Supabase Storage (0 byte disimpan di server)
export function PaperPreview({
  title,
  subtitle,
  kop,
  signature,
  initialPaperSize = "A4",
  initialPaddingPx = 8,
  initialLineHeight = 1.4,
  onExportDocx,
  children,
}: PaperPreviewProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [paperSize, setPaperSize] = useState<PaperSize>(initialPaperSize);
  const [cellPaddingPx, setCellPaddingPx] = useState<number>(initialPaddingPx);
  const [lineHeight, setLineHeight] = useState<number>(initialLineHeight);
  const [printDateOverride, setPrintDateOverride] = useState<string>("");
  const [showFormatControls, setShowFormatControls] = useState<boolean>(false);
  const [exportingDocx, setExportingDocx] = useState<boolean>(false);

  const formattedDate =
    printDateOverride.trim() ||
    new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());

  const cityAndDate = `${signature.cityName}, ${formattedDate}`;

  function handlePrintPdf() {
    const contentEl = sheetRef.current;
    if (!contentEl) return;

    const printWindow = window.open("", "_blank", "width=900,height=1100");
    if (!printWindow) {
      window.print();
      return;
    }

    const pageSizeCss = paperSize === "F4" ? "215mm 330mm" : "A4 portrait";
    printWindow.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page { size: ${pageSizeCss}; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Times New Roman", Times, serif;
      color: #111827;
      margin: 0;
      padding: 0;
      font-size: 11pt;
      line-height: ${lineHeight};
    }
    .kop { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 3px double #111827; padding-bottom: 8px; margin-bottom: 14px; }
    .kop-logo { width: 64px; height: 64px; object-fit: contain; }
    .kop-text { flex: 1; text-align: center; }
    .kop-text h1, .kop-text h2, .kop-text p { margin: 0; }
    .kop-line1, .kop-line2 { font-size: 11pt; font-weight: 700; text-transform: uppercase; }
    .kop-school { font-size: 13pt; font-weight: 700; text-transform: uppercase; margin-top: 2px; }
    .kop-meta { font-size: 9pt; margin-top: 2px; }
    .doc-title { text-align: center; font-weight: 700; text-transform: uppercase; font-size: 12pt; margin: 10px 0 4px; }
    .doc-subtitle { text-align: center; font-weight: 600; font-size: 10.5pt; margin: 0 0 12px; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 10pt; }
    th, td { border: 1px solid #374151; padding: ${cellPaddingPx}px; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; font-weight: 700; }
    h3 { font-size: 11pt; margin: 12px 0 4px; }
    p, li { margin: 4px 0; }
    .signature-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-top: 28px; page-break-inside: avoid; }
    .signature-space { height: 60px; }
  </style>
</head>
<body>
  ${contentEl.innerHTML}
</body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  }

  async function handleDocxClick() {
    if (!onExportDocx) return;
    setExportingDocx(true);
    try {
      await onExportDocx(paperSize, cityAndDate);
    } finally {
      setExportingDocx(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar Pratinjau Dokumen */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold">
            Kertas: {paperSize}
          </span>
          <button
            type="button"
            onClick={() => setShowFormatControls((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--surface-muted)]"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Format PDF
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onExportDocx && (
            <button
              type="button"
              disabled={exportingDocx}
              onClick={handleDocxClick}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--brand-soft)]/50 disabled:opacity-60"
            >
              <FileText className="h-4 w-4" />
              {exportingDocx ? "Menyiapkan DOCX..." : "Unduh Word (.docx)"}
            </button>
          )}
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
          >
            <Printer className="h-4 w-4" />
            Cetak / Simpan PDF ({paperSize})
          </button>
        </div>
      </div>

      {/* Pengaturan Format Kertas, Padding Sel, Line Height & Override Tanggal */}
      {showFormatControls && (
        <div className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 sm:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Ukuran Kertas</span>
            <select
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as PaperSize)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 py-1.5 text-xs"
            >
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="F4">F4 / Folio (215 × 330 mm)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Padding Tabel ({cellPaddingPx}px)
            </span>
            <input
              type="range"
              min={4}
              max={16}
              value={cellPaddingPx}
              onChange={(e) => setCellPaddingPx(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Kerapatan Baris ({lineHeight.toFixed(1)})
            </span>
            <input
              type="range"
              min={1.1}
              max={2.0}
              step={0.1}
              value={lineHeight}
              onChange={(e) => setLineHeight(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Tanggal Cetak</span>
            <input
              type="text"
              placeholder="Contoh: 25 Agustus 2026"
              value={printDateOverride}
              onChange={(e) => setPrintDateOverride(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 py-1.5 text-xs"
            />
          </label>
        </div>
      )}

      {/* Kanvas Kertas Pratinjau */}
      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-slate-200/70 p-4 dark:bg-slate-900/60">
        <div
          ref={sheetRef}
          style={{
            lineHeight,
            ["--cell-pad" as string]: `${cellPaddingPx}px`,
          }}
          className={`mx-auto bg-white p-6 text-slate-900 shadow-sm sm:p-8 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-400 [&_td]:p-[var(--cell-pad)] [&_th]:border [&_th]:border-slate-400 [&_th]:bg-slate-100 [&_th]:p-[var(--cell-pad)] [&_th]:text-left ${
            paperSize === "F4" ? "max-w-[780px] min-h-[1060px]" : "max-w-[740px] min-h-[960px]"
          }`}
        >
          {/* Kop Surat Resmi 2 Logo */}
          <div className="kop mb-4 flex items-center justify-between gap-3 border-b-[3px] border-double border-slate-900 pb-2.5">
            {kop.agencyLogoDataUri ? (
              <img
                src={kop.agencyLogoDataUri}
                alt="Logo Instansi"
                className="kop-logo h-14 w-14 object-contain"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded border border-dashed border-slate-300 text-[10px] text-slate-400">
                Logo Dinas
              </div>
            )}

            <div className="kop-text flex-1 text-center font-serif">
              <p className="kop-line1 text-xs font-bold uppercase">{kop.agencyLine1}</p>
              <p className="kop-line2 text-xs font-bold uppercase">{kop.agencyLine2}</p>
              <h1 className="kop-school text-sm font-bold uppercase sm:text-base">
                {kop.schoolName}
              </h1>
              <p className="kop-meta text-[11px] text-slate-700">{kop.addressLine}</p>
              <p className="kop-meta text-[11px] text-slate-700">{kop.contactLine}</p>
            </div>

            {kop.schoolLogoDataUri ? (
              <img
                src={kop.schoolLogoDataUri}
                alt="Logo Sekolah"
                className="kop-logo h-14 w-14 object-contain"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded border border-dashed border-slate-300 text-[10px] text-slate-400">
                Logo Sekolah
              </div>
            )}
          </div>

          <div className="font-serif">
            <h2 className="doc-title text-center text-sm font-bold uppercase">{title}</h2>
            {subtitle && (
              <p className="doc-subtitle mb-3 text-center text-xs font-semibold">{subtitle}</p>
            )}

            <div className="mt-3 space-y-3 text-xs sm:text-[13px]">{children}</div>

            {/* Blok Tanda Tangan Resmi */}
            <div className="signature-grid mt-8 grid grid-cols-2 gap-8 text-xs">
              <div>
                <p>Mengetahui,</p>
                <p>{signature.principalTitle}</p>
                <div className="signature-space h-14" />
                <p className="font-bold underline">{signature.principalName}</p>
                <p>NIP. {signature.principalNip || "-"}</p>
              </div>
              <div>
                <p>{cityAndDate}</p>
                <p>{signature.counselorTitle}</p>
                <div className="signature-space h-14" />
                <p className="font-bold underline">{signature.counselorName}</p>
                <p>NIP. {signature.counselorNip || "-"}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
