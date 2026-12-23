"use client";

import { useRef, useState } from "react";
import { FileText, Printer, Settings2 } from "lucide-react";
import type { PaperSize } from "@/contracts";
import type { PaperOrientation } from "@/core/documents/docx-exporter";

export interface LetterMetaItem {
  label: string;
  value: string;
}

export type DocumentSignatureLayout =
  | "standard"
  | "four_party"
  | "with_parent"
  | "with_supervisor";

export interface PaperPreviewProps {
  title: string;
  subtitle?: string;
  confidentialStamp?: string;
  letterMeta?: LetterMetaItem[];
  tembusan?: string[];
  signatureLayout?: DocumentSignatureLayout;
  extraSigners?: {
    studentName?: string;
    parentName?: string;
    supervisorTitle?: string;
    supervisorName?: string;
  };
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
    counselorIdLabel?: string;
    counselorNip: string;
  };
  initialPaperSize?: PaperSize;
  initialOrientation?: PaperOrientation;
  initialPaddingPx?: number;
  initialLineHeight?: number;
  hideKop?: boolean;
  hideFooterSignature?: boolean;
  onExportDocx?: (
    paperSize: PaperSize,
    printDateLabel: string,
    orientation: PaperOrientation
  ) => Promise<void>;
  children: React.ReactNode;
}

// Live Preview Kertas A4/F4 (Potret/Lanskap) Standar Tata Naskah Dinas + Cetak PDF Client-Side
export function PaperPreview({
  title,
  subtitle,
  confidentialStamp,
  letterMeta,
  tembusan,
  signatureLayout = "standard",
  extraSigners,
  kop,
  signature,
  initialPaperSize = "A4",
  initialOrientation = "portrait",
  initialPaddingPx = 8,
  initialLineHeight = 1.45,
  hideKop = false,
  hideFooterSignature = false,
  onExportDocx,
  children,
}: PaperPreviewProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [paperSize, setPaperSize] = useState<PaperSize>(initialPaperSize);
  const [orientation, setOrientation] = useState<PaperOrientation>(initialOrientation);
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
  const counselorIdPrefix = signature.counselorIdLabel || "NIP";

  function resolveAbsoluteUrl(src: string | null | undefined): string {
    if (!src) return "";
    if (src.startsWith("/") && typeof window !== "undefined") {
      return `${window.location.origin}${src}`;
    }
    return src;
  }

  function handlePrintPdf() {
    const contentEl = sheetRef.current;
    if (!contentEl) return;

    const printWindow = window.open("", "_blank", "width=1020,height=1150");
    if (!printWindow) {
      window.print();
      return;
    }

    const pageSizeCss =
      paperSize === "F4"
        ? orientation === "landscape"
          ? "330mm 215mm"
          : "215mm 330mm"
        : orientation === "landscape"
          ? "A4 landscape"
          : "A4 portrait";
    const clonedHtml = contentEl.innerHTML
      .replaceAll('src="/logos/', `src="${window.location.origin}/logos/`);

    printWindow.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page { size: ${pageSizeCss}; margin: 14mm 15mm 15mm 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Times New Roman", Times, serif;
      color: #000000;
      margin: 0;
      padding: 0;
      font-size: 11pt;
      line-height: ${lineHeight};
    }
    h1, h2, h3, h4 { break-after: avoid; page-break-after: avoid; }
    p, li { orphans: 3; widows: 3; }
    .kop { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding-bottom: 8px; }
    .kop-divider { border-top: 3px solid #000000; border-bottom: 1px solid #000000; height: 4px; margin-bottom: 14px; }
    .kop-logo { width: 64px; height: 64px; object-fit: contain; }
    .kop-text { flex: 1; text-align: center; }
    .kop-text h1, .kop-text p { margin: 0; line-height: 1.25; }
    .kop-line1 { font-size: 11.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.3px; }
    .kop-line2 { font-size: 12pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; }
    .kop-school { font-size: 14pt; font-weight: 700; text-transform: uppercase; margin-top: 2px; letter-spacing: 0.4px; }
    .kop-meta { font-size: 9pt; margin-top: 2px; color: #1f2937; }
    .conf-stamp { display: inline-block; border: 1.5px solid #991b1b; color: #991b1b; padding: 2px 8px; font-size: 8.5pt; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 10px; }
    .doc-title { text-align: center; font-weight: 700; text-transform: uppercase; font-size: 12.5pt; text-decoration: underline; margin: 8px 0 3px; break-after: avoid; page-break-after: avoid; }
    .doc-subtitle { text-align: center; font-weight: 700; font-size: 10.5pt; margin: 0 0 14px; break-after: avoid; page-break-after: avoid; }
    .doc-page-break { break-before: page; page-break-before: always; }
    .screen-only-divider { display: none !important; }
    .cover-page-sheet { min-height: 245mm; display: flex; flex-direction: column; justify-content: space-between; align-items: center; text-align: center; padding: 14mm 8mm; }
    .letter-meta { width: 100%; border-collapse: collapse; margin: 0 0 12px; font-size: 11pt; break-inside: avoid; page-break-inside: avoid; }
    .letter-meta td { border: none !important; padding: 2px 4px !important; vertical-align: top; background: transparent !important; }
    .doc-body { text-align: justify; }
    .doc-body h3, .doc-body h4 { font-size: 11.5pt; font-weight: 700; margin: 12px 0 6px; text-align: left; break-after: avoid; page-break-after: avoid; }
    .doc-body p, .doc-body li { margin: 4px 0; }
    .doc-body ul, .doc-body ol { margin: 6px 0 8px 20px; padding: 0; }
    table.data-table, .doc-body table:not(.letter-meta) { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 10pt; break-inside: auto; page-break-inside: auto; }
    .doc-body table.compact-table, .keep-together { break-inside: avoid; page-break-inside: avoid; }
    .doc-body table:not(.letter-meta) thead { display: table-header-group; }
    .doc-body table:not(.letter-meta) tr { break-inside: avoid; page-break-inside: avoid; }
    .doc-body table:not(.letter-meta) th, .doc-body table:not(.letter-meta) td { border: 1px solid #374151; padding: ${cellPaddingPx}px; text-align: left; vertical-align: top; }
    .doc-body table:not(.letter-meta) th { background: #f1f5f9; font-weight: 700; }
    .signature-block, .signature-grid { break-inside: avoid; page-break-inside: avoid; }
    .signature-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 22px; font-size: 11pt; }
    .signature-space { height: 60px; }
    .tembusan { margin-top: 18px; font-size: 9.5pt; break-inside: avoid; page-break-inside: avoid; }
  </style>
</head>
<body>
  ${clonedHtml}
</body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 300);
  }

  async function handleDocxClick() {
    if (!onExportDocx) return;
    setExportingDocx(true);
    try {
      await onExportDocx(paperSize, cityAndDate, orientation);
    } finally {
      setExportingDocx(false);
    }
  }

  const sheetWidthClass =
    orientation === "landscape"
      ? paperSize === "F4"
        ? "max-w-[1140px] min-h-[760px]"
        : "max-w-[1040px] min-h-[720px]"
      : paperSize === "F4"
        ? "max-w-[790px] min-h-[1080px]"
        : "max-w-[750px] min-h-[980px]";

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar Pratinjau Dokumen */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih Ukuran Kertas"
            value={paperSize}
            onChange={(e) => setPaperSize(e.target.value as PaperSize)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[var(--brand-primary)]"
          >
            <option value="A4">Kertas A4</option>
            <option value="F4">Kertas F4 / Folio</option>
          </select>

          <select
            aria-label="Pilih Orientasi Halaman"
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as PaperOrientation)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[var(--brand-primary)]"
          >
            <option value="portrait">Potret</option>
            <option value="landscape">Lanskap</option>
          </select>

          <button
            type="button"
            onClick={() => setShowFormatControls((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Settings2 className="h-4 w-4 text-slate-500" />
            Tata Letak
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onExportDocx && (
            <button
              type="button"
              disabled={exportingDocx}
              onClick={handleDocxClick}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--brand-primary)] bg-white px-4 py-1.5 text-sm font-semibold text-[var(--brand-primary)] hover:bg-[var(--brand-soft)] disabled:opacity-60"
            >
              <FileText className="h-4 w-4" />
              {exportingDocx ? "Menyiapkan Word..." : "Unduh Word (.docx)"}
            </button>
          )}
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
          >
            <Printer className="h-4 w-4" />
            Unduh / Cetak PDF ({paperSize})
          </button>
        </div>
      </div>

      {/* Pengaturan Tambahan Padding Sel, Line Height & Tanggal */}
      {showFormatControls && (
        <div className="animate-fade-slide grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-600">
              Padding Tabel ({cellPaddingPx}px)
            </span>
            <input
              type="range"
              min={4}
              max={14}
              value={cellPaddingPx}
              onChange={(e) => setCellPaddingPx(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-600">
              Spasi Baris ({lineHeight.toFixed(2)})
            </span>
            <input
              type="range"
              min={1.15}
              max={1.9}
              step={0.05}
              value={lineHeight}
              onChange={(e) => setLineHeight(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-600">Tanggal Surat (Opsional)</span>
            <input
              type="text"
              placeholder="Contoh: 10 Desember 2026"
              value={printDateOverride}
              onChange={(e) => setPrintDateOverride(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm text-slate-900"
            />
          </label>
        </div>
      )}

      {/* Kanvas Kertas Pratinjau Standar Tata Naskah Dinas */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-200/80 p-4 sm:p-6">
        <div
          ref={sheetRef}
          style={{
            lineHeight,
            ["--cell-pad" as string]: `${cellPaddingPx}px`,
          }}
          className={`font-doc-serif mx-auto bg-white p-6 text-slate-950 shadow-md sm:p-10 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-500 [&_td]:p-[var(--cell-pad)] [&_th]:border [&_th]:border-slate-500 [&_th]:bg-slate-100 [&_th]:p-[var(--cell-pad)] [&_th]:text-left ${sheetWidthClass}`}
        >
          {/* Kop Surat Resmi 2 Logo (dapat disembunyikan pada dokumen model buku ber-Cover) */}
          {!hideKop && (
            <>
              <div className="kop flex items-center justify-between gap-3 pb-2">
                <img
                  src={resolveAbsoluteUrl(kop.agencyLogoDataUri) || "/logos/logo-kab-bogor.webp"}
                  alt="Logo Pemerintah Kabupaten Bogor"
                  className="kop-logo h-16 w-16 shrink-0 object-contain"
                />

                <div className="kop-text flex-1 text-center">
                  <p className="kop-line1 text-[13px] font-bold uppercase leading-tight tracking-wide">
                    {kop.agencyLine1}
                  </p>
                  <p className="kop-line2 text-[14px] font-bold uppercase leading-tight tracking-wide">
                    {kop.agencyLine2}
                  </p>
                  <h1 className="kop-school mt-0.5 text-[16px] font-bold uppercase leading-tight tracking-wide sm:text-[17px]">
                    {kop.schoolName}
                  </h1>
                  <p className="kop-meta mt-0.5 text-[11px] text-slate-700">{kop.addressLine}</p>
                  {kop.contactLine && (
                    <p className="kop-meta text-[11px] text-slate-700">{kop.contactLine}</p>
                  )}
                </div>

                <img
                  src={resolveAbsoluteUrl(kop.schoolLogoDataUri) || "/logos/logo-smpn3-cibungbulang.webp"}
                  alt="Logo SMP Negeri 3 Cibungbulang"
                  className="kop-logo h-16 w-16 shrink-0 object-contain"
                />
              </div>

              {/* Garis Ganda Tebal-Tipis Tata Naskah Dinas */}
              <div
                aria-hidden="true"
                className="kop-divider mb-4 h-[4px] border-t-[3px] border-b border-slate-950"
              />
            </>
          )}

          {confidentialStamp && (
            <div className="mb-3">
              <span className="conf-stamp inline-block border border-rose-800 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-rose-800">
                {confidentialStamp}
              </span>
            </div>
          )}

          {/* Blok Metadata Surat (Nomor / Lampiran / Perihal) bila ada */}
          {letterMeta && letterMeta.length > 0 && (
            <table className="letter-meta mb-4 !border-0 text-[13px]">
              <tbody>
                {letterMeta.map((m) => (
                  <tr key={m.label}>
                    <td className="!w-28 !border-0 !bg-transparent !py-0.5 !pl-0 font-semibold">
                      {m.label}
                    </td>
                    <td className="!w-4 !border-0 !bg-transparent !py-0.5 !px-1">:</td>
                    <td className="!border-0 !bg-transparent !py-0.5 !pr-0 font-medium">
                      {m.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {title && (
            <h2 className="doc-title text-center text-[15px] font-bold uppercase underline underline-offset-4">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="doc-subtitle mb-4 mt-1 text-center text-[13px] font-bold text-slate-800">
              {subtitle}
            </p>
          )}

          <div className="doc-body mt-4 space-y-3 text-justify text-[13px] leading-relaxed [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h3]:text-left [&_h3]:text-[13.5px] [&_h3]:font-bold [&_ol]:ml-5 [&_ol]:list-decimal [&_ul]:ml-5 [&_ul]:list-disc">
            {children}
          </div>

          {/* Blok Tanda Tangan Resmi (dapat disembunyikan bila sudah tercantum di Lembar Pengesahan) */}
          {!hideFooterSignature && (signatureLayout === "four_party" ? (
            <div className="signature-block mt-7 space-y-6 text-[13px]">
              <div className="signature-grid grid grid-cols-2 gap-8">
                <div>
                  <p>Pihak Kedua,</p>
                  <p>Orang Tua / Wali Peserta Didik</p>
                  <div className="signature-space h-14" />
                  <p className="font-bold underline">{extraSigners?.parentName || "______________________"}</p>
                </div>
                <div>
                  <p>{cityAndDate}</p>
                  <p>Pihak Pertama (Peserta Didik),</p>
                  <div className="signature-space h-14" />
                  <p className="font-bold underline">{extraSigners?.studentName || "______________________"}</p>
                </div>
              </div>

              <div className="signature-grid grid grid-cols-2 gap-8">
                <div>
                  <p>Mengetahui,</p>
                  <p>{signature.principalTitle}</p>
                  <div className="signature-space h-14" />
                  <p className="font-bold underline">{signature.principalName}</p>
                  <p>NIP. {signature.principalNip || "-"}</p>
                </div>
                <div>
                  <p>Pembimbing / Saksi,</p>
                  <p>{signature.counselorTitle}</p>
                  <div className="signature-space h-14" />
                  <p className="font-bold underline">{signature.counselorName}</p>
                  <p>
                    {counselorIdPrefix}. {signature.counselorNip || "-"}
                  </p>
                </div>
              </div>
            </div>
          ) : signatureLayout === "with_parent" ? (
            <div className="signature-grid mt-8 grid grid-cols-2 gap-8 text-[13px]">
              <div>
                <p>Mengetahui,</p>
                <p>Orang Tua / Wali Murid</p>
                <div className="signature-space h-14" />
                <p className="font-bold underline">
                  {extraSigners?.parentName || "______________________"}
                </p>
              </div>
              <div>
                <p>{cityAndDate}</p>
                <p>{signature.counselorTitle}</p>
                <div className="signature-space h-14" />
                <p className="font-bold underline">{signature.counselorName}</p>
                <p>
                  {counselorIdPrefix}. {signature.counselorNip || "-"}
                </p>
              </div>
            </div>
          ) : signatureLayout === "with_supervisor" ? (
            <div className="signature-grid mt-8 grid grid-cols-2 gap-8 text-[13px]">
              <div>
                <p>Supervisor / Penilai,</p>
                <p>{extraSigners?.supervisorTitle || signature.principalTitle}</p>
                <div className="signature-space h-14" />
                <p className="font-bold underline">
                  {extraSigners?.supervisorName || signature.principalName}
                </p>
                <p>NIP. {signature.principalNip || "-"}</p>
              </div>
              <div>
                <p>{cityAndDate}</p>
                <p>{signature.counselorTitle}</p>
                <div className="signature-space h-14" />
                <p className="font-bold underline">{signature.counselorName}</p>
                <p>
                  {counselorIdPrefix}. {signature.counselorNip || "-"}
                </p>
              </div>
            </div>
          ) : (
            <div className="signature-grid mt-8 grid grid-cols-2 gap-8 text-[13px]">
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
                <p>
                  {counselorIdPrefix}. {signature.counselorNip || "-"}
                </p>
              </div>
            </div>
          ))}

          {tembusan && tembusan.length > 0 && (
            <div className="tembusan mt-6 text-[11px] text-slate-800">
              <p className="font-bold underline">Tembusan disampaikan kepada Yth.:</p>
              <ol className="ml-4 mt-1 list-decimal">
                {tembusan.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
