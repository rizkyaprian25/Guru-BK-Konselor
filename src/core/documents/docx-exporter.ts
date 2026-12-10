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

export interface DocxExportPayload {
  filename: string;
  paperSize: PaperSize;
  kop: DocxKopInfo;
  confidentialStamp?: string;
  letterMeta?: LetterMetaItem[];
  documentTitle: string;
  documentSubtitle?: string;
  paragraphs: Array<{ heading?: string; body: string }>;
  table?: {
    headers: string[];
    rows: string[][];
  };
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

// Ekspor Word (.docx) 100% di sisi browser klien berstandar Tata Naskah Dinas Pemkab Bogor & Kemendikbud
export async function exportDocumentToDocx(payload: DocxExportPayload): Promise<void> {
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
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    UnderlineType,
    WidthType,
  } = docx;

  // Konversi ukuran kertas ke satuan twips (1 mm = 56.6929 twips)
  const pageWidthTwips = payload.paperSize === "F4" ? 12189 : 11906;
  const pageHeightTwips = payload.paperSize === "F4" ? 18709 : 16838;

  const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } as const;
  const CELL_PAD = { top: 80, bottom: 80, left: 120, right: 120 } as const;

  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [];

  // 1. Kop Surat 3 Kolom dengan Kedua Logo Resmi + Garis Ganda Tebal-Tipis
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
  children.push(kopTable);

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

  // 3. Judul & Subjudul Dokumen
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 180, after: payload.documentSubtitle ? 40 : 180 },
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

  if (payload.documentSubtitle) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 180 },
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

  // 4. Paragraf Isi Dokumen (Justified)
  for (const item of payload.paragraphs) {
    if (item.heading) {
      children.push(
        new Paragraph({
          spacing: { before: 160, after: 60 },
          children: [
            new TextRun({
              text: item.heading,
              size: 23,
              bold: true,
              font: "Times New Roman",
            }),
          ],
        })
      );
    }
    for (const line of item.body.split("\n")) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 80, line: 276 },
          children: [
            new TextRun({ text: line, size: 22, font: "Times New Roman" }),
          ],
        })
      );
    }
  }

  // 5. Tabel Data dengan Header Berulang & Cell Padding Nyaman
  if (payload.table && payload.table.rows.length > 0) {
    const headerRow = new TableRow({
      tableHeader: true,
      children: payload.table.headers.map(
        (h) =>
          new TableCell({
            shading: { fill: "E2E8F0" },
            margins: CELL_PAD,
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: h,
                    bold: true,
                    size: 20,
                    font: "Times New Roman",
                  }),
                ],
              }),
            ],
          })
      ),
    });

    const dataRows = payload.table.rows.map(
      (row) =>
        new TableRow({
          cantSplit: true,
          children: row.map(
            (cell) =>
              new TableCell({
                margins: CELL_PAD,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: cell,
                        size: 20,
                        font: "Times New Roman",
                      }),
                    ],
                  }),
                ],
              })
          ),
        })
    );

    children.push(
      new Paragraph({ spacing: { before: 80 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [headerRow, ...dataRows],
      })
    );
  }

  // 6. Blok Tanda Tangan Fleksibel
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
          children: [new TextRun({ text: topLine, size: 22, font: "Times New Roman" })],
        }),
        new Paragraph({
          spacing: { after: 560 },
          children: [new TextRun({ text: roleLine, size: 22, font: "Times New Roman" })],
        }),
        new Paragraph({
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
                children: [new TextRun({ text: nipLine, size: 20, font: "Times New Roman" })],
              }),
            ]
          : []),
      ],
    });

  const counselorIdPrefix = payload.signature.counselorIdLabel || "NIP";
  const layout = payload.signatureLayout ?? "standard";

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

  // 7. Tembusan Surat Dinas (bila ada)
  if (payload.tembusan && payload.tembusan.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 240, after: 40 },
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

  const doc = new Document({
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
              width: pageWidthTwips,
              height: pageHeightTwips,
            },
            margin: {
              top: 1020,
              bottom: 1020,
              left: 1180,
              right: 1020,
            },
          },
        },
        children,
      },
    ],
  });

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
