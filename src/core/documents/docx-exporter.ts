import type { PaperSize } from "@/contracts";
import type { DocumentSignatureLayout, LetterMetaItem } from "@/components/documents/paper-preview";
import {
  DEFAULT_AGENCY_LOGO_PNG,
  DEFAULT_SCHOOL_LOGO_PNG,
} from "./kop-helper";

export interface DocxKopInfo {
  agencyLine1: string;
  agencyLine2: string;
  schoolName: string;
  schoolAddress: string;
  schoolContact: string;
  agencyLogoDataUri?: string | null;
  schoolLogoDataUri?: string | null;
}

export interface DocxSignatureInfo {
  principalTitle: string;
  principalName: string;
  principalNip: string;
  cityAndDate: string;
  counselorTitle: string;
  counselorName: string;
  counselorIdLabel?: string;
  counselorNip: string;
}

export type PaperOrientation = "portrait" | "landscape";

export interface DocxCoverPage {
  title: string;
  subtitle?: string;
  academicYear: string;
  authorName: string;
  authorNip: string;
  schoolName: string;
  schoolAddress: string;
  districtCity: string;
  yearLabel: string;
}

export interface DocxApprovalPage {
  heading: string;
  introText: string;
  dayLabel: string;
  dateLabel: string;
  principalTitle: string;
  principalName: string;
  principalNip: string;
  cityName: string;
  counselorTitle: string;
  counselorName: string;
  counselorIdLabel?: string;
  counselorNip: string;
}

export interface DocxPrefacePage {
  heading: string;
  body: string;
  cityAndDate: string;
  authorName: string;
  authorIdLabel?: string;
  authorNip: string;
}

export type DocxContentBlock =
  | {
      type: "section_heading";
      text: string;
      subtitle?: string;
      pageBreakBefore?: boolean;
    }
  | {
      type: "paragraph";
      heading?: string;
      body: string;
      pageBreakBefore?: boolean;
    }
  | {
      type: "table";
      headers: string[];
      rows: string[][];
      /** Memastikan seluruh tabel tetap utuh pada satu halaman (bawaan aktif bila baris <= 12) */
      keepTogether?: boolean;
      columnWidthsPct?: number[];
      pageBreakBefore?: boolean;
    };

export interface DocxExportPayload {
  filename: string;
  paperSize: PaperSize;
  orientation?: PaperOrientation;
  kop: DocxKopInfo;
  skipKopOnBody?: boolean;
  hideEndingSignature?: boolean;
  coverPage?: DocxCoverPage;
  approvalPage?: DocxApprovalPage;
  prefacePage?: DocxPrefacePage;
  confidentialStamp?: string;
  letterMeta?: LetterMetaItem[];
  documentTitle: string;
  documentSubtitle?: string;
  paragraphs?: Array<{ heading?: string; body: string }>;
  table?: {
    headers: string[];
    rows: string[][];
    keepTogether?: boolean;
  };
  /** Urutan blok terstruktur yang identik dengan pratinjau layar */
  blocks?: DocxContentBlock[];
  signature: DocxSignatureInfo;
  signatureLayout?: DocumentSignatureLayout;
  extraSigners?: {
    studentName?: string;
    parentName?: string;
    supervisorTitle?: string;
    supervisorName?: string;
  };
  tembusan?: string[];
}

/** Mengembalikan urutan blok konten final (mendukung `blocks` baru maupun `paragraphs + table` lama). */
export function resolveDocxBlocks(
  payload: Pick<DocxExportPayload, "paragraphs" | "table" | "blocks">
): DocxContentBlock[] {
  if (payload.blocks && payload.blocks.length > 0) {
    return payload.blocks;
  }

  const list: DocxContentBlock[] = [];
  for (const p of payload.paragraphs ?? []) {
    list.push({ type: "paragraph", heading: p.heading, body: p.body });
  }
  if (payload.table && payload.table.rows.length > 0) {
    list.push({
      type: "table",
      headers: payload.table.headers,
      rows: payload.table.rows,
      keepTogether: payload.table.keepTogether,
    });
  }
  return list;
}

// Konversi URL atau Data URI gambar menjadi PNG Uint8Array agar selalu valid bagi ImageRun docx
async function loadLogoPngBytes(
  logoSrc: string | null | undefined,
  fallbackUrl: string
): Promise<Uint8Array | null> {
  if (typeof window === "undefined") return null;

  // Gunakan aset PNG statis langsung bila gambar memakai default WebP agar paling ringan & tajam
  const effectiveUrl =
    !logoSrc || logoSrc.startsWith("/logos/") ? fallbackUrl : logoSrc;

  try {
    if (effectiveUrl.startsWith("data:image/png")) {
      const resp = await fetch(effectiveUrl);
      const buf = await resp.arrayBuffer();
      return new Uint8Array(buf);
    }

    if (effectiveUrl.startsWith("data:image/")) {
      // Konversi WebP/JPEG Data URI ke PNG melalui Canvas browser
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Gagal memuat logo."));
        img.src = effectiveUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 200;
      canvas.height = 200;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      const scale = Math.min(200 / img.width, 200 / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (200 - dw) / 2, (200 - dh) / 2, dw, dh);
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png")
      );
      if (!pngBlob) return null;
      return new Uint8Array(await pngBlob.arrayBuffer());
    }

    const res = await fetch(effectiveUrl);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

// Bangun objek Document docx berstandar Tata Naskah Dinas Pemkab Bogor & Kemendikbud (dapat diuji di Node maupun Browser)
export async function buildDocxDocument(payload: DocxExportPayload) {
  const [docx, agencyPngBytes, schoolPngBytes] = await Promise.all([
    import("docx"),
    loadLogoPngBytes(payload.kop.agencyLogoDataUri, DEFAULT_AGENCY_LOGO_PNG),
    loadLogoPngBytes(payload.kop.schoolLogoDataUri, DEFAULT_SCHOOL_LOGO_PNG),
  ]);

  const {
    AlignmentType,
    BorderStyle,
    Document,
    ImageRun,
    PageOrientation,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    UnderlineType,
    WidthType,
  } = docx;

  // Konversi ukuran kertas ke satuan twips (docx otomatis menukar lebar/tinggi bila orientasi LANDSCAPE)
  const shortEdgeTwips = payload.paperSize === "F4" ? 12189 : 11906;
  const longEdgeTwips = payload.paperSize === "F4" ? 18709 : 16838;
  const isLandscape = payload.orientation === "landscape";

  const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } as const;
  const CELL_PAD = { top: 70, bottom: 70, left: 105, right: 105 } as const;

  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [];
  const hasFrontMatter = Boolean(
    payload.coverPage || payload.approvalPage || payload.prefacePage
  );
  let hasRenderedAnyPage = false;

  const makeSignatureTable = (rows: InstanceType<typeof TableRow>[]) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: NO_BORDER,
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows,
    });

  const makeSignerCell = (
    topLine: string,
    roleLine: string,
    nameLine: string,
    nipLine?: string
  ) =>
    new TableCell({
      width: { size: 50, type: WidthType.PERCENTAGE },
      margins: { top: 40, bottom: 40, left: 60, right: 60 },
      children: [
        new Paragraph({
          keepNext: true,
          keepLines: true,
          children: [new TextRun({ text: topLine, size: 22, font: "Times New Roman" })],
        }),
        new Paragraph({
          keepNext: true,
          keepLines: true,
          spacing: { after: 540 },
          children: [new TextRun({ text: roleLine, size: 22, font: "Times New Roman" })],
        }),
        new Paragraph({
          keepNext: Boolean(nipLine),
          keepLines: true,
          children: [
            new TextRun({
              text: nameLine,
              bold: true,
              underline: { type: UnderlineType.SINGLE },
              size: 22,
              font: "Times New Roman",
            }),
          ],
        }),
        ...(nipLine
          ? [
              new Paragraph({
                keepLines: true,
                children: [new TextRun({ text: nipLine, size: 20, font: "Times New Roman" })],
              }),
            ]
          : []),
      ],
    });

  // 0a. Halaman Sampul / Cover Page (bila tersedia, format buku resmi SMPN 3 Cibungbulang)
  if (payload.coverPage) {
    const cp = payload.coverPage;
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 1100, after: 120 },
        children: [
          new TextRun({
            text: cp.title.toUpperCase(),
            bold: true,
            size: 36,
            font: "Times New Roman",
          }),
        ],
      }),
      ...(cp.subtitle
        ? [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 120 },
              children: [
                new TextRun({
                  text: cp.subtitle.toUpperCase(),
                  bold: true,
                  size: 32,
                  font: "Times New Roman",
                }),
              ],
            }),
          ]
        : []),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 680 },
        children: [
          new TextRun({
            text: `TAHUN AJARAN ${cp.academicYear}`.toUpperCase(),
            bold: true,
            size: 28,
            font: "Times New Roman",
          }),
        ],
      }),
      ...(schoolPngBytes
        ? [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 860 },
              children: [
                new ImageRun({
                  type: "png",
                  data: schoolPngBytes,
                  transformation: { width: 126, height: 126 },
                }),
              ],
            }),
          ]
        : []),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 100 },
        children: [
          new TextRun({
            text: "DISUSUN OLEH:",
            bold: true,
            size: 24,
            font: "Times New Roman",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: cp.authorName.toUpperCase(),
            bold: true,
            size: 26,
            font: "Times New Roman",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 1100 },
        children: [
          new TextRun({
            text: `NIP. ${cp.authorNip || "-"}`,
            bold: true,
            size: 24,
            font: "Times New Roman",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: cp.schoolName.toUpperCase(),
            bold: true,
            size: 28,
            font: "Times New Roman",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: cp.schoolAddress.toUpperCase(),
            bold: true,
            size: 22,
            font: "Times New Roman",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: cp.districtCity.toUpperCase(),
            bold: true,
            size: 24,
            font: "Times New Roman",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: cp.yearLabel,
            bold: true,
            size: 24,
            font: "Times New Roman",
          }),
        ],
      })
    );
    hasRenderedAnyPage = true;
  }

  // 0b. Halaman Lembar Pengesahan
  if (payload.approvalPage) {
    const ap = payload.approvalPage;
    const apIdPrefix = ap.counselorIdLabel || "NIP";
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        pageBreakBefore: hasRenderedAnyPage,
        keepNext: true,
        spacing: { before: 400, after: 420 },
        children: [
          new TextRun({
            text: ap.heading.toUpperCase(),
            bold: true,
            underline: { type: UnderlineType.SINGLE },
            size: 28,
            font: "Times New Roman",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 320, line: 320 },
        children: [
          new TextRun({
            text: ap.introText,
            size: 24,
            font: "Times New Roman",
          }),
        ],
      }),
      makeSignatureTable([
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 32, type: WidthType.PERCENTAGE },
              margins: { top: 40, bottom: 40, left: 60, right: 60 },
              children: [new Paragraph({ children: [] })],
            }),
            new TableCell({
              width: { size: 18, type: WidthType.PERCENTAGE },
              margins: { top: 40, bottom: 40, left: 60, right: 40 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: "Hari", size: 24, font: "Times New Roman" })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 40, bottom: 40, left: 40, right: 60 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: `: ${ap.dayLabel}`, size: 24, font: "Times New Roman" }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 32, type: WidthType.PERCENTAGE },
              margins: { top: 40, bottom: 40, left: 60, right: 60 },
              children: [new Paragraph({ children: [] })],
            }),
            new TableCell({
              width: { size: 18, type: WidthType.PERCENTAGE },
              margins: { top: 40, bottom: 40, left: 60, right: 40 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: "Tanggal", size: 24, font: "Times New Roman" })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 40, bottom: 40, left: 40, right: 60 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: `: ${ap.dateLabel}`, size: 24, font: "Times New Roman" }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ]),
      new Paragraph({ spacing: { before: 540 }, children: [] }),
      makeSignatureTable([
        new TableRow({
          cantSplit: true,
          children: [
            makeSignerCell(
              "Mengetahui,",
              ap.principalTitle,
              ap.principalName,
              `NIP. ${ap.principalNip || "-"}`
            ),
            makeSignerCell(
              `${ap.cityName},`,
              ap.counselorTitle,
              ap.counselorName,
              `${apIdPrefix}. ${ap.counselorNip || "-"}`
            ),
          ],
        }),
      ])
    );
    hasRenderedAnyPage = true;
  }

  // 0c. Halaman Kata Pengantar
  if (payload.prefacePage) {
    const pp = payload.prefacePage;
    const ppIdPrefix = pp.authorIdLabel || "NIP";
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        pageBreakBefore: hasRenderedAnyPage,
        keepNext: true,
        spacing: { before: 200, after: 280 },
        children: [
          new TextRun({
            text: pp.heading.toUpperCase(),
            bold: true,
            size: 28,
            font: "Times New Roman",
          }),
        ],
      })
    );
    pp.body
      .split("\n")
      .filter((line) => line.trim().length > 0)
      .forEach((line) => {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            widowControl: true,
            spacing: { after: 100, line: 290 },
            children: [
              new TextRun({ text: line, size: 22, font: "Times New Roman" }),
            ],
          })
        );
      });
    children.push(
      new Paragraph({ spacing: { before: 320 }, children: [] }),
      makeSignatureTable([
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ children: [] })],
            }),
            makeSignerCell(
              pp.cityAndDate,
              "Guru Bimbingan dan Konseling,",
              pp.authorName,
              `${ppIdPrefix}. ${pp.authorNip || "-"}`
            ),
          ],
        }),
      ])
    );
    hasRenderedAnyPage = true;
  }

  // 1. Kop Surat 3 Kolom dengan Kedua Logo Resmi + Garis Ganda Tebal-Tipis (kecuali mode buku skipKopOnBody)
  if (!payload.skipKopOnBody) {
    const kopTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: NO_BORDER,
        bottom: { style: BorderStyle.DOUBLE, size: 18, color: "000000" },
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 14, type: WidthType.PERCENTAGE },
              margins: { top: 40, bottom: 100, left: 0, right: 60 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: agencyPngBytes
                    ? [
                        new ImageRun({
                          type: "png",
                          data: agencyPngBytes,
                          transformation: { width: 58, height: 58 },
                        }),
                      ]
                    : [],
                }),
              ],
            }),
            new TableCell({
              width: { size: 72, type: WidthType.PERCENTAGE },
              margins: { top: 20, bottom: 100, left: 60, right: 60 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 20 },
                  children: [
                    new TextRun({
                      text: payload.kop.agencyLine1.toUpperCase(),
                      size: 22,
                      bold: true,
                      font: "Times New Roman",
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 20 },
                  children: [
                    new TextRun({
                      text: payload.kop.agencyLine2.toUpperCase(),
                      size: 24,
                      bold: true,
                      font: "Times New Roman",
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 30 },
                  children: [
                    new TextRun({
                      text: payload.kop.schoolName.toUpperCase(),
                      size: 28,
                      bold: true,
                      font: "Times New Roman",
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 20 },
                  children: [
                    new TextRun({
                      text: payload.kop.schoolAddress,
                      size: 18,
                      font: "Times New Roman",
                    }),
                  ],
                }),
                ...(payload.kop.schoolContact
                  ? [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: payload.kop.schoolContact,
                            size: 18,
                            font: "Times New Roman",
                          }),
                        ],
                      }),
                    ]
                  : []),
              ],
            }),
            new TableCell({
              width: { size: 14, type: WidthType.PERCENTAGE },
              margins: { top: 40, bottom: 100, left: 60, right: 0 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: schoolPngBytes
                    ? [
                        new ImageRun({
                          type: "png",
                          data: schoolPngBytes,
                          transformation: { width: 58, height: 58 },
                        }),
                      ]
                    : [],
                }),
              ],
            }),
          ],
        }),
      ],
    });
    if (hasRenderedAnyPage) {
      children.push(new Paragraph({ pageBreakBefore: true, children: [] }));
    }
    children.push(kopTable);
    hasRenderedAnyPage = true;
  }

  if (payload.confidentialStamp) {
    children.push(
      new Paragraph({
        spacing: { before: 140, after: 80 },
        children: [
          new TextRun({
            text: `[ ${payload.confidentialStamp.toUpperCase()} ]`,
            bold: true,
            size: 18,
            color: "991B1B",
            font: "Times New Roman",
          }),
        ],
      })
    );
  }

  // 2. Metadata Surat (Nomor / Lampiran / Perihal) bila ada
  if (payload.letterMeta && payload.letterMeta.length > 0) {
    children.push(
      new Paragraph({ spacing: { before: 120 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: NO_BORDER,
          bottom: NO_BORDER,
          left: NO_BORDER,
          right: NO_BORDER,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: payload.letterMeta.map(
          (m) =>
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 18, type: WidthType.PERCENTAGE },
                  margins: { top: 20, bottom: 20, left: 0, right: 40 },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: m.label,
                          bold: true,
                          size: 22,
                          font: "Times New Roman",
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 3, type: WidthType.PERCENTAGE },
                  margins: { top: 20, bottom: 20, left: 20, right: 20 },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({ text: ":", size: 22, font: "Times New Roman" }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 79, type: WidthType.PERCENTAGE },
                  margins: { top: 20, bottom: 20, left: 40, right: 0 },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({ text: m.value, size: 22, font: "Times New Roman" }),
                      ],
                    }),
                  ],
                }),
              ],
            })
        ),
      })
    );
  }

  // 3. Judul & Subjudul Dokumen (dikunci keepNext agar tidak terpisah dari isi pertama; beri pageBreak bila setelah front matter)
  const shouldBreakBeforeBodyTitle = Boolean(payload.skipKopOnBody && hasFrontMatter && hasRenderedAnyPage);
  if (!(payload.skipKopOnBody && hasFrontMatter && !payload.documentTitle)) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        pageBreakBefore: shouldBreakBeforeBodyTitle,
        keepNext: true,
        keepLines: true,
        spacing: { before: shouldBreakBeforeBodyTitle ? 80 : 160, after: payload.documentSubtitle ? 40 : 160 },
        children: [
          new TextRun({
            text: payload.documentTitle.toUpperCase(),
            size: 25,
            bold: true,
            underline: { type: UnderlineType.SINGLE },
            font: "Times New Roman",
          }),
        ],
      })
    );
    hasRenderedAnyPage = true;
  }

  if (payload.documentSubtitle && !(payload.skipKopOnBody && hasFrontMatter && !payload.documentTitle)) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        keepNext: true,
        keepLines: true,
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: payload.documentSubtitle,
            size: 22,
            bold: true,
            font: "Times New Roman",
          }),
        ],
      })
    );
  }

  // 4. Blok Isi Berurutan (Heading Bagian, Paragraf & Tabel) sesuai pratinjau + aturan anti-terpotong antar halaman
  const resolvedBlocks = resolveDocxBlocks(payload);
  for (let bIdx = 0; bIdx < resolvedBlocks.length; bIdx += 1) {
    const block = resolvedBlocks[bIdx];
    const nextBlock = resolvedBlocks[bIdx + 1];

    if (block.type === "section_heading") {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          pageBreakBefore: Boolean(block.pageBreakBefore && hasRenderedAnyPage),
          keepNext: true,
          keepLines: true,
          spacing: { before: block.pageBreakBefore ? 60 : 200, after: block.subtitle ? 40 : 140 },
          children: [
            new TextRun({
              text: block.text.toUpperCase(),
              size: 26,
              bold: true,
              font: "Times New Roman",
            }),
          ],
        })
      );
      if (block.subtitle) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            keepLines: true,
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: block.subtitle,
                size: 22,
                bold: true,
                font: "Times New Roman",
              }),
            ],
          })
        );
      }
      hasRenderedAnyPage = true;
    } else if (block.type === "paragraph") {
      if (block.heading) {
        children.push(
          new Paragraph({
            pageBreakBefore: Boolean(block.pageBreakBefore && hasRenderedAnyPage),
            keepNext: true,
            keepLines: true,
            spacing: { before: block.pageBreakBefore ? 40 : 150, after: 60 },
            children: [
              new TextRun({
                text: block.heading,
                size: 23,
                bold: true,
                font: "Times New Roman",
              }),
            ],
          })
        );
      }

      const lines = block.body.split("\n").filter((l) => l.trim().length > 0);
      lines.forEach((line, lIdx) => {
        const isLastLineBeforeTable =
          lIdx === lines.length - 1 && nextBlock?.type === "table";
        const forceBreakOnFirstLine =
          !block.heading && lIdx === 0 && Boolean(block.pageBreakBefore && hasRenderedAnyPage);
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            pageBreakBefore: forceBreakOnFirstLine,
            widowControl: true,
            keepLines: lines.length <= 4,
            keepNext: isLastLineBeforeTable,
            spacing: { after: 75, line: 272 },
            children: [
              new TextRun({ text: line, size: 22, font: "Times New Roman" }),
            ],
          })
        );
      });
      hasRenderedAnyPage = true;
    } else if (block.type === "table" && block.rows.length > 0) {
      const shouldKeepTogether = block.keepTogether ?? block.rows.length <= 12;

      const headerRow = new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: block.headers.map(
          (h, hIdx) =>
            new TableCell({
              width: block.columnWidthsPct?.[hIdx]
                ? { size: block.columnWidthsPct[hIdx], type: WidthType.PERCENTAGE }
                : undefined,
              shading: { fill: "E2E8F0" },
              margins: CELL_PAD,
              children: [
                new Paragraph({
                  keepNext: shouldKeepTogether,
                  keepLines: true,
                  children: [
                    new TextRun({
                      text: h,
                      bold: true,
                      size: 19,
                      font: "Times New Roman",
                    }),
                  ],
                }),
              ],
            })
        ),
      });

      const dataRows = block.rows.map((row, rIdx) => {
        const keepWithFollowingRow =
          shouldKeepTogether && rIdx < block.rows.length - 1;
        return new TableRow({
          cantSplit: true,
          children: row.map(
            (cell, cIdx) =>
              new TableCell({
                width: block.columnWidthsPct?.[cIdx]
                  ? { size: block.columnWidthsPct[cIdx], type: WidthType.PERCENTAGE }
                  : undefined,
                margins: CELL_PAD,
                children: [
                  new Paragraph({
                    keepNext: keepWithFollowingRow,
                    keepLines: true,
                    children: [
                      new TextRun({
                        text: cell,
                        size: 19,
                        font: "Times New Roman",
                      }),
                    ],
                  }),
                ],
              })
          ),
        });
      });

      children.push(
        new Paragraph({
          pageBreakBefore: Boolean(block.pageBreakBefore && hasRenderedAnyPage),
          spacing: { before: block.pageBreakBefore ? 20 : 70, after: 0 },
          keepNext: true,
          children: [],
        }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [headerRow, ...dataRows],
        })
      );
      hasRenderedAnyPage = true;
    }
  }

  // 5. Blok Tanda Tangan Fleksibel (bisa disembunyikan bila sudah tercantum pada Lembar Pengesahan)
  const counselorIdPrefix = payload.signature.counselorIdLabel || "NIP";
  const layout = payload.signatureLayout ?? "standard";

  if (!payload.hideEndingSignature) {
    children.push(new Paragraph({ spacing: { before: 280 }, children: [] }));

  if (layout === "four_party") {
    children.push(
      makeSignatureTable([
        new TableRow({
          cantSplit: true,
          children: [
            makeSignerCell(
              "Pihak Kedua,",
              "Orang Tua / Wali Peserta Didik",
              payload.extraSigners?.parentName || "______________________"
            ),
            makeSignerCell(
              payload.signature.cityAndDate,
              "Pihak Pertama (Peserta Didik),",
              payload.extraSigners?.studentName || "______________________"
            ),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            makeSignerCell(
              "Mengetahui,",
              payload.signature.principalTitle,
              payload.signature.principalName,
              `NIP. ${payload.signature.principalNip || "-"}`
            ),
            makeSignerCell(
              "Pembimbing / Saksi,",
              payload.signature.counselorTitle,
              payload.signature.counselorName,
              `${counselorIdPrefix}. ${payload.signature.counselorNip || "-"}`
            ),
          ],
        }),
      ])
    );
  } else if (layout === "with_parent") {
    children.push(
      makeSignatureTable([
        new TableRow({
          cantSplit: true,
          children: [
            makeSignerCell(
              "Mengetahui,",
              "Orang Tua / Wali Murid",
              payload.extraSigners?.parentName || "______________________"
            ),
            makeSignerCell(
              payload.signature.cityAndDate,
              payload.signature.counselorTitle,
              payload.signature.counselorName,
              `${counselorIdPrefix}. ${payload.signature.counselorNip || "-"}`
            ),
          ],
        }),
      ])
    );
  } else if (layout === "with_supervisor") {
    children.push(
      makeSignatureTable([
        new TableRow({
          cantSplit: true,
          children: [
            makeSignerCell(
              "Supervisor / Penilai,",
              payload.extraSigners?.supervisorTitle || payload.signature.principalTitle,
              payload.extraSigners?.supervisorName || payload.signature.principalName,
              `NIP. ${payload.signature.principalNip || "-"}`
            ),
            makeSignerCell(
              payload.signature.cityAndDate,
              payload.signature.counselorTitle,
              payload.signature.counselorName,
              `${counselorIdPrefix}. ${payload.signature.counselorNip || "-"}`
            ),
          ],
        }),
      ])
    );
  } else {
    children.push(
      makeSignatureTable([
        new TableRow({
          cantSplit: true,
          children: [
            makeSignerCell(
              "Mengetahui,",
              payload.signature.principalTitle,
              payload.signature.principalName,
              `NIP. ${payload.signature.principalNip || "-"}`
            ),
            makeSignerCell(
              payload.signature.cityAndDate,
              payload.signature.counselorTitle,
              payload.signature.counselorName,
              `${counselorIdPrefix}. ${payload.signature.counselorNip || "-"}`
            ),
          ],
        }),
      ])
    );
  }
  } // end if (!payload.hideEndingSignature)

  // 7. Tembusan Surat Dinas (bila ada)
  if (payload.tembusan && payload.tembusan.length > 0) {
    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 220, after: 40 },
        children: [
          new TextRun({
            text: "Tembusan disampaikan kepada Yth.:",
            bold: true,
            underline: { type: UnderlineType.SINGLE },
            size: 19,
            font: "Times New Roman",
          }),
        ],
      })
    );
    payload.tembusan.forEach((item, idx) => {
      children.push(
        new Paragraph({
          keepNext: idx < (payload.tembusan?.length ?? 0) - 1,
          spacing: { after: 20 },
          children: [
            new TextRun({
              text: `${idx + 1}. ${item}`,
              size: 19,
              font: "Times New Roman",
            }),
          ],
        })
      );
    });
  }

  return new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Times New Roman",
            size: 22,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: shortEdgeTwips,
              height: longEdgeTwips,
              orientation: isLandscape
                ? PageOrientation.LANDSCAPE
                : PageOrientation.PORTRAIT,
            },
            margin: {
              top: 900,
              bottom: 900,
              left: 1080,
              right: 900,
            },
          },
        },
        children,
      },
    ],
  });
}

// Ekspor Word (.docx) 100% di sisi browser klien berstandar Tata Naskah Dinas Pemkab Bogor & Kemendikbud
export async function exportDocumentToDocx(payload: DocxExportPayload): Promise<void> {
  const [{ Packer }, doc] = await Promise.all([
    import("docx"),
    buildDocxDocument(payload),
  ]);

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = payload.filename.endsWith(".docx")
    ? payload.filename
    : `${payload.filename}.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
