import type { PaperSize } from "@/contracts";

export interface DocxKopInfo {
  agencyLine1: string;
  agencyLine2: string;
  schoolName: string;
  schoolAddress: string;
  schoolContact: string;
}

export interface DocxSignatureInfo {
  principalTitle: string;
  principalName: string;
  principalNip: string;
  cityAndDate: string;
  counselorTitle: string;
  counselorName: string;
  counselorNip: string;
}

export interface DocxExportPayload {
  filename: string;
  paperSize: PaperSize;
  kop: DocxKopInfo;
  documentTitle: string;
  documentSubtitle?: string;
  paragraphs: Array<{ heading?: string; body: string }>;
  table?: {
    headers: string[];
    rows: string[][];
  };
  signature: DocxSignatureInfo;
}

// Ekspor Word (.docx) 100% di browser klien via dynamic import `docx`
// Menjaga Vercel Serverless CPU = 0% dan First Load JS tetap ramping
export async function exportDocumentToDocx(payload: DocxExportPayload): Promise<void> {
  const docx = await import("docx");
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = docx;

  // Konversi ukuran kertas ke satuan twips (1 mm = 56.6929 twips)
  const pageWidthTwips = payload.paperSize === "F4" ? 12189 : 11906; // 215mm vs 210mm
  const pageHeightTwips = payload.paperSize === "F4" ? 18709 : 16838; // 330mm vs 297mm

  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: payload.kop.agencyLine1.toUpperCase(), size: 22, bold: true })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: payload.kop.agencyLine2.toUpperCase(), size: 22, bold: true })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: payload.kop.schoolName.toUpperCase(), size: 26, bold: true })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: payload.kop.schoolAddress, size: 18 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      border: {
        bottom: { style: BorderStyle.DOUBLE, size: 12, color: "000000" },
      },
      spacing: { after: 240 },
      children: [new TextRun({ text: payload.kop.schoolContact, size: 18 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: payload.documentSubtitle ? 60 : 200 },
      children: [new TextRun({ text: payload.documentTitle.toUpperCase(), size: 24, bold: true })],
    }),
  ];

  if (payload.documentSubtitle) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [new TextRun({ text: payload.documentSubtitle, size: 20, bold: true })],
      })
    );
  }

  for (const item of payload.paragraphs) {
    if (item.heading) {
      children.push(
        new Paragraph({
          spacing: { before: 160, after: 60 },
          children: [new TextRun({ text: item.heading, size: 22, bold: true })],
        })
      );
    }
    for (const line of item.body.split("\n")) {
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [new TextRun({ text: line, size: 21 })],
        })
      );
    }
  }

  if (payload.table && payload.table.rows.length > 0) {
    const headerRow = new TableRow({
      children: payload.table.headers.map(
        (h) =>
          new TableCell({
            shading: { fill: "E8EEEC" },
            children: [
              new Paragraph({
                children: [new TextRun({ text: h, bold: true, size: 19 })],
              }),
            ],
          })
      ),
    });

    const dataRows = payload.table.rows.map(
      (row) =>
        new TableRow({
          children: row.map(
            (cell) =>
              new TableCell({
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: cell, size: 19 })],
                  }),
                ],
              })
          ),
        })
    );

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [headerRow, ...dataRows],
      })
    );
  }

  // Blok tanda tangan dua kolom (Kepala Sekolah kiri, Guru BK kanan)
  children.push(
    new Paragraph({
      spacing: { before: 320 },
      children: [],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({ children: [new TextRun({ text: "Mengetahui,", size: 20 })] }),
                new Paragraph({
                  spacing: { after: 560 },
                  children: [new TextRun({ text: payload.signature.principalTitle, size: 20 })],
                }),
                new Paragraph({
                  children: [new TextRun({ text: payload.signature.principalName, bold: true, size: 20 })],
                }),
                new Paragraph({
                  children: [new TextRun({ text: `NIP. ${payload.signature.principalNip || "-"}`, size: 19 })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: payload.signature.cityAndDate, size: 20 })],
                }),
                new Paragraph({
                  spacing: { after: 560 },
                  children: [new TextRun({ text: payload.signature.counselorTitle, size: 20 })],
                }),
                new Paragraph({
                  children: [new TextRun({ text: payload.signature.counselorName, bold: true, size: 20 })],
                }),
                new Paragraph({
                  children: [new TextRun({ text: `NIP. ${payload.signature.counselorNip || "-"}`, size: 19 })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: pageWidthTwips,
              height: pageHeightTwips,
            },
            margin: {
              top: 850,
              bottom: 850,
              left: 950,
              right: 950,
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
