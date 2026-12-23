import type { ImuPdItem, PaperSize, ProtaProsemEntry, RplApproach } from "@/contracts";
import type {
  DocxContentBlock,
  DocxExportPayload,
  DocxKopInfo,
  DocxSignatureInfo,
  PaperOrientation,
} from "@/core/documents/docx-exporter";
import {
  buildPopBkYearlyScheduleRows,
  type ProgramAnalyticsResult,
} from "@/core/domain/program-generator";
import {
  buildModuleTeachingPackage,
  DEFAULT_PROGRAM_NARRATIVES,
  SKKPD_TEN_ASPECTS,
  type BudgetItemRow,
  type ModuleTeachingPackage,
  type TargetGrade,
} from "@/core/domain/skkpd-curriculum";

const GRADES: readonly TargetGrade[] = ["VII", "VIII", "IX"];
const DOMAIN_NAME: Record<string, string> = {
  pribadi: "PRIBADI",
  sosial: "SOSIAL",
  belajar: "BELAJAR",
  karir: "KARIR",
};

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

function pct2(val: number): string {
  return `${val.toFixed(2)}%`;
}

export interface OfficialDocCommonMeta {
  kop: DocxKopInfo;
  signature: DocxSignatureInfo;
  paperSize?: PaperSize;
  orientation?: PaperOrientation;
  academicYear: string;
  semester?: "GANJIL" | "GENAP";
}

// ============================================================================
// 1. PROGRAM TAHUNAN BK LENGKAP (Format Buku 34-Halaman SMPN 3 Cibungbulang)
//    Cover -> Lembar Pengesahan -> Kata Pengantar -> Bab A s.d. L (Utuh)
// ============================================================================
export interface FullProgramTahunanParams extends OfficialDocCommonMeta {
  filename?: string;
  schoolName: string;
  npsn: string;
  schoolAddress: string;
  districtCity: string;
  totalStudents: number;
  classCount: number;
  approvalDay: string;
  approvalDateLabel: string;
  yearLabel?: string;
  narratives: {
    kataPengantar?: string;
    rasional?: string;
    dasarHukum?: string;
    visiMisi?: string;
    identifikasiCapaianIntro?: string;
    deskripsiKebutuhanIntro?: string;
    deskripsiKebutuhanKesimpulan?: string;
    tujuanLayananIntro?: string;
    komponenProgram?: string;
    bidangLayanan?: string;
    rencanaKegiatanIntro?: string;
    temaTopikIntro?: string;
    evaluasiPelaporanTindakLanjut?: string;
    anggaranIntro?: string;
  };
  analytics: ProgramAnalyticsResult;
  itemsByGrade: Record<TargetGrade, readonly ImuPdItem[]>;
  budgetItems: readonly BudgetItemRow[];
}

export function buildFullProgramTahunanDocxPayload(
  params: FullProgramTahunanParams
): DocxExportPayload {
  const {
    analytics,
    narratives,
    budgetItems,
    academicYear,
    semester = "GANJIL",
    signature,
    kop,
  } = params;

  const yearLabel =
    params.yearLabel ||
    academicYear.split("/").pop()?.trim() ||
    String(new Date().getFullYear());

  const totalResponsif =
    analytics.layananResponsifCounts.konselingIndividu +
    analytics.layananResponsifCounts.konselingKelompok +
    analytics.layananResponsifCounts.bimbinganKelompok +
    analytics.layananResponsifCounts.layananKonsultasi;

  const totalBudget = budgetItems.reduce((sum, b) => sum + b.qty * b.unitPrice, 0);
  const blocks: DocxContentBlock[] = [
    {
      type: "section_heading",
      text: "PROGRAM TAHUNAN",
      pageBreakBefore: true,
    },
    {
      type: "paragraph",
      heading: "A. Rasional",
      body: narratives.rasional?.trim() || DEFAULT_PROGRAM_NARRATIVES.rasional,
    },
    {
      type: "paragraph",
      heading: "B. Dasar Hukum",
      body: narratives.dasarHukum?.trim() || DEFAULT_PROGRAM_NARRATIVES.dasarHukum,
    },
    {
      type: "paragraph",
      heading: "C. Visi dan Misi",
      pageBreakBefore: true,
      body:
        narratives.visiMisi?.trim() ||
        "Visi: Terwujudnya peserta didik yang beriman, berkarakter, cerdas, berprestasi, dan peduli lingkungan.\nMisi: Menyelenggarakan layanan bimbingan dan konseling yang profesional, preventif, developmental, dan responsif berbasis data kebutuhan peserta didik.",
    },
    {
      type: "paragraph",
      heading: "D. Identifikasi Capaian Layanan Bimbingan dan Konseling",
      pageBreakBefore: true,
      body:
        narratives.identifikasiCapaianIntro?.trim() ||
        DEFAULT_PROGRAM_NARRATIVES.identifikasiCapaianIntro,
    },
    {
      type: "table",
      headers: ["No", "Aspek Perkembangan (Fase D)", "Alur Capaian Layanan BK"],
      rows: SKKPD_TEN_ASPECTS.map((a) => [String(a.number), a.aspek, a.alurCapaian]),
      keepTogether: true,
      columnWidthsPct: [7, 35, 58],
    },
    {
      type: "paragraph",
      heading: "E. Deskripsi Kebutuhan",
      pageBreakBefore: true,
      body: `${narratives.deskripsiKebutuhanIntro?.trim() || DEFAULT_PROGRAM_NARRATIVES.deskripsiKebutuhanIntro}\n\nTotal responden asesmen aktif: ${analytics.totalRespondents} peserta didik dari ${params.totalStudents} siswa (${params.classCount} rombel).\n\n1. Profil Kebutuhan Layanan Bimbingan dan Konseling\na. Kebutuhan Layanan Dasar`,
    },
    {
      type: "table",
      headers: ["No", "Kegiatan Layanan", "Persentase"],
      rows: [
        ["1", "Layanan bimbingan kelas besar", pct2(analytics.layananDasarSplit.kelasBesarPct)],
        ["2", "Layanan bimbingan klasikal", pct2(analytics.layananDasarSplit.klasikalPct)],
        ["3", "Layanan melalui media (poster/leaflet)", pct2(analytics.layananDasarSplit.mediaPct)],
        ["", "Jumlah", "100.00%"],
      ],
      keepTogether: true,
      columnWidthsPct: [8, 66, 26],
    },
    {
      type: "paragraph",
      body: "b. Kebutuhan Layanan Responsif dan Perencanaan Individual",
    },
    {
      type: "table",
      headers: ["No", "Kegiatan Layanan", "Jumlah Peserta Didik yang Membutuhkan"],
      rows: [
        ["1", "Konseling Individu", String(analytics.layananResponsifCounts.konselingIndividu)],
        ["2", "Konseling Kelompok", String(analytics.layananResponsifCounts.konselingKelompok)],
        ["3", "Bimbingan Kelompok", String(analytics.layananResponsifCounts.bimbinganKelompok)],
        ["4", "Layanan Konsultasi", String(analytics.layananResponsifCounts.layananKonsultasi)],
        ["", "Jumlah Keseluruhan", String(totalResponsif)],
      ],
      keepTogether: true,
      columnWidthsPct: [8, 60, 32],
    },
    {
      type: "paragraph",
      heading: "c. Kesimpulan",
      body: `${narratives.deskripsiKebutuhanKesimpulan?.trim() || DEFAULT_PROGRAM_NARRATIVES.deskripsiKebutuhanKesimpulan}\n\n2. Profil Kebutuhan Peserta Didik Perbidang Masalah Secara Umum`,
    },
  ];

  // Tabel 2a, 2b, 2c: Analisis Bidang per Tingkat VII, VIII, IX
  GRADES.forEach((grade, gIdx) => {
    const dom = analytics.domainByGrade[grade];
    const sum = dom.pribadi + dom.sosial + dom.belajar + dom.karir;
    blocks.push({
      type: "paragraph",
      body: `${String.fromCharCode(97 + gIdx)}. Analisis Bidang Kelas ${grade}`,
    });
    blocks.push({
      type: "table",
      headers: ["Bidang", "Persentase"],
      rows: [
        ["Pribadi", pct2(dom.pribadi)],
        ["Sosial", pct2(dom.sosial)],
        ["Belajar", pct2(dom.belajar)],
        ["Karir", pct2(dom.karir)],
        ["Total", sum > 0 ? "100.00%" : "0.00%"],
      ],
      keepTogether: true,
      columnWidthsPct: [65, 35],
    });
  });

  // Bab F. Tujuan Layanan BK + SELURUH Kelas yang memiliki responden (30/30 materi utuh tanpa pemotongan)
  blocks.push({
    type: "paragraph",
    heading: "F. Tujuan Layanan Bimbingan dan Konseling",
    pageBreakBefore: true,
    body: narratives.tujuanLayananIntro?.trim() || DEFAULT_PROGRAM_NARRATIVES.tujuanLayananIntro,
  });

  for (const grade of GRADES) {
    const gradeClasses = analytics.classTopicRankings.filter(
      (c) => c.gradeLevel === grade && c.respondentCount > 0
    );
    if (gradeClasses.length === 0) continue;

    blocks.push({
      type: "paragraph",
      heading: `Tingkatan Kelas: ${grade}`,
      body: `Daftar lengkap peringkat 30 materi layanan berdasarkan jawaban siswa pada tingkat Kelas ${grade}:`,
    });

    for (const cls of gradeClasses) {
      blocks.push({
        type: "paragraph",
        body: `Kelas: ${cls.className} (${cls.respondentCount} responden dari ${cls.totalStudents} siswa)`,
      });
      blocks.push({
        type: "table",
        headers: ["No", "Materi Layanan", "Persentase"],
        rows: cls.topics.map((tp, idx) => [
          String(idx + 1),
          tp.materiLayanan,
          pct2(tp.sharePercentage),
        ]),
        columnWidthsPct: [8, 72, 20],
      });
    }
  }

  // Bab G. Komponen Program (LENGKAP)
  blocks.push({
    type: "paragraph",
    heading: "G. Komponen Program",
    pageBreakBefore: true,
    body: narratives.komponenProgram?.trim() || DEFAULT_PROGRAM_NARRATIVES.komponenProgram,
  });

  // Bab H. Bidang Layanan (LENGKAP)
  blocks.push({
    type: "paragraph",
    heading: "H. Bidang Layanan",
    pageBreakBefore: true,
    body: narratives.bidangLayanan?.trim() || DEFAULT_PROGRAM_NARRATIVES.bidangLayanan,
  });

  // Bab I. Rencana Kegiatan (Action Plan) / Silabus
  blocks.push({
    type: "paragraph",
    heading: "I. Rencana Kegiatan (Action Plan) / Silabus",
    pageBreakBefore: true,
    body:
      narratives.rencanaKegiatanIntro?.trim() ||
      DEFAULT_PROGRAM_NARRATIVES.rencanaKegiatanIntro,
  });
  if (analytics.actionPlanRows.length > 0) {
    blocks.push({
      type: "table",
      headers: ["Bidang", "Komponen", "Strategi", "Kelas", "Materi", "Metode & Media", "Evaluasi"],
      rows: analytics.actionPlanRows.map((r) => [
        DOMAIN_NAME[r.bidang] ?? r.bidang.toUpperCase(),
        r.komponen,
        r.strategi,
        r.kelas,
        r.materi,
        `${r.metode} | ${r.media}`,
        r.evaluasi,
      ]),
      columnWidthsPct: [10, 15, 16, 8, 22, 20, 9],
    });
  }

  // Bab J. Tema/Topik Layanan BK
  blocks.push({
    type: "paragraph",
    heading: "J. Tema/Topik Layanan Bimbingan dan Konseling",
    body: narratives.temaTopikIntro?.trim() || DEFAULT_PROGRAM_NARRATIVES.temaTopikIntro,
  });
  blocks.push({
    type: "table",
    headers: ["No", "Aspek Perkembangan (Fase D)", "Contoh Topik Prioritas (VII / VIII / IX)"],
    rows: SKKPD_TEN_ASPECTS.map((aspect) => {
      const examples = GRADES.map((g) => {
        const match = (params.itemsByGrade[g] ?? []).find(
          (it) => it.aspekPerkembangan === aspect.aspek
        );
        return match ? `${g}: ${match.materiLayanan}` : null;
      })
        .filter(Boolean)
        .join(" | ");
      return [String(aspect.number), aspect.aspek, examples || "-"];
    }),
    keepTogether: true,
    columnWidthsPct: [7, 35, 58],
  });

  // Bab K. Rencana Evaluasi, Pelaporan dan Tindak Lanjut
  blocks.push({
    type: "paragraph",
    heading: "K. Rencana Evaluasi, Pelaporan dan Tindak Lanjut",
    pageBreakBefore: true,
    body:
      narratives.evaluasiPelaporanTindakLanjut?.trim() ||
      DEFAULT_PROGRAM_NARRATIVES.evaluasiPelaporanTindakLanjut,
  });

  // Bab L. Anggaran Biaya Program dan Pelayanan BK
  blocks.push({
    type: "paragraph",
    heading: "L. Anggaran Biaya Program dan Pelayanan Bimbingan dan Konseling",
    pageBreakBefore: true,
    body: narratives.anggaranIntro?.trim() || DEFAULT_PROGRAM_NARRATIVES.anggaranIntro,
  });
  blocks.push({
    type: "table",
    headers: ["No", "Nama Kebutuhan", "Spesifikasi", "Jumlah", "Harga Satuan", "Total Harga"],
    rows: [
      ...budgetItems.map((b, idx) => [
        String(idx + 1),
        b.name,
        b.spec,
        String(b.qty),
        formatRupiah(b.unitPrice),
        formatRupiah(b.qty * b.unitPrice),
      ]),
      ["", "TOTAL ANGGARAN", "", "", "", formatRupiah(totalBudget)],
    ],
    keepTogether: true,
    columnWidthsPct: [6, 26, 24, 9, 17, 18],
  });

  return {
    filename:
      params.filename ||
      `Program_Tahunan_BK_Lengkap_${academicYear.replace("/", "-")}.docx`,
    paperSize: params.paperSize ?? "A4",
    orientation: params.orientation ?? "portrait",
    kop,
    skipKopOnBody: true,
    hideEndingSignature: true,
    coverPage: {
      title: "PROGRAM PELAKSANAAN",
      subtitle: "LAYANAN BIMBINGAN DAN KONSELING",
      academicYear,
      authorName: signature.counselorName,
      authorNip: signature.counselorNip,
      schoolName: params.schoolName,
      schoolAddress: params.schoolAddress,
      districtCity: params.districtCity,
      yearLabel,
    },
    approvalPage: {
      heading: "LEMBAR PENGESAHAN",
      introText: `Program Bimbingan dan Konseling ${params.schoolName} Tahun Pelajaran ${academicYear} (Semester ${semester}) ini telah disetujui dan disahkan pada :`,
      dayLabel: params.approvalDay,
      dateLabel: params.approvalDateLabel,
      principalTitle: signature.principalTitle,
      principalName: signature.principalName,
      principalNip: signature.principalNip,
      cityName: signature.cityAndDate.split(",")[0]?.trim() || params.districtCity,
      counselorTitle: signature.counselorTitle,
      counselorName: signature.counselorName,
      counselorIdLabel: signature.counselorIdLabel,
      counselorNip: signature.counselorNip,
    },
    prefacePage: {
      heading: "KATA PENGANTAR",
      body: narratives.kataPengantar?.trim() || DEFAULT_PROGRAM_NARRATIVES.kataPengantar,
      cityAndDate: signature.cityAndDate,
      authorName: signature.counselorName,
      authorIdLabel: signature.counselorIdLabel,
      authorNip: signature.counselorNip,
    },
    documentTitle: "",
    blocks,
    signature,
  };
}

// ============================================================================
// 2. SILABUS LAYANAN + TABEL 2 TEMA/TOPIK (Identik VII.pdf / VIII.pdf / IX.pdf)
// ============================================================================
export interface SilabusDanTemaTopikParams extends OfficialDocCommonMeta {
  filename?: string;
  gradeLevel: TargetGrade;
  items: ReadonlyArray<{
    itemNumber: number;
    aspekPerkembangan?: string;
    alurCapaian?: string;
    tataranInternalisasi?: string;
    domain: string;
    materiLayanan: string;
  }>;
}

export function buildSilabusDanTemaTopikDocxPayload(
  params: SilabusDanTemaTopikParams
): DocxExportPayload {
  const { gradeLevel, items, academicYear, kop, signature } = params;

  // Kelompokkan untuk Tabel 2: TEMA/TOPIK LAYANAN BIMBINGAN KONSELING
  const aspectOrder: string[] = [];
  const grouped = new Map<
    string,
    { tataran: string; entries: Array<{ domain: string; materi: string }> }
  >();

  for (const it of items) {
    const aspek = it.aspekPerkembangan || "Pengembangan Diri";
    if (!grouped.has(aspek)) {
      aspectOrder.push(aspek);
      grouped.set(aspek, {
        tataran: it.tataranInternalisasi || it.alurCapaian || "-",
        entries: [],
      });
    }
    grouped.get(aspek)?.entries.push({
      domain: DOMAIN_NAME[it.domain] ?? it.domain.toUpperCase(),
      materi: it.materiLayanan,
    });
  }

  const temaTopikRows: string[][] = [];
  for (const aspek of aspectOrder) {
    const bucket = grouped.get(aspek);
    if (!bucket) continue;
    bucket.entries.forEach((entry, idx) => {
      temaTopikRows.push([
        idx === 0 ? aspek : "",
        idx === 0 ? bucket.tataran : "",
        entry.domain,
        entry.materi,
      ]);
    });
  }

  return {
    filename:
      params.filename ||
      `Silabus_dan_Tema_Topik_BK_Kelas_${gradeLevel}_${academicYear.replace("/", "-")}.docx`,
    paperSize: params.paperSize ?? "F4",
    orientation: params.orientation ?? "landscape",
    kop,
    documentTitle: `SILABUS LAYANAN PROGRAM BIMBINGAN DAN KONSELING — KELAS ${gradeLevel}`,
    documentSubtitle: `Komponen Program: Layanan Dasar • Tahun Ajaran ${academicYear} (${items.length} Materi)`,
    blocks: [
      {
        type: "table",
        headers: [
          "Aspek Perkembangan",
          "Alur Capaian Layanan BK",
          "Tataran Internalisasi Tujuan",
          "Bidang",
          "Materi Layanan",
        ],
        rows: items.map((r) => [
          r.aspekPerkembangan || "-",
          r.alurCapaian || "-",
          r.tataranInternalisasi || "-",
          DOMAIN_NAME[r.domain] ?? r.domain.toUpperCase(),
          r.materiLayanan,
        ]),
        columnWidthsPct: [18, 24, 26, 10, 22],
      },
      {
        type: "section_heading",
        text: "TEMA/TOPIK LAYANAN BIMBINGAN KONSELING",
        subtitle: `Kelas: ${gradeLevel} • Komponen Program: Layanan Dasar • Tahun Ajaran ${academicYear}`,
        pageBreakBefore: true,
      },
      {
        type: "table",
        headers: ["Aspek Perkembangan", "Tataran Internalisasi Tujuan", "Bidang", "Materi Layanan"],
        rows: temaTopikRows,
        columnWidthsPct: [22, 38, 12, 28],
      },
    ],
    signature,
  };
}

// ============================================================================
// 3. RENCANA OPERASIONAL / ACTION PLAN (Tabel 10 POP BK SMP — 4 Komponen)
// ============================================================================
export interface ActionPlanPopBkParams extends OfficialDocCommonMeta {
  filename?: string;
  analytics: ProgramAnalyticsResult;
}

export function buildActionPlanPopBkDocxPayload(
  params: ActionPlanPopBkParams
): DocxExportPayload {
  const { analytics, academicYear, kop, signature } = params;
  return {
    filename:
      params.filename ||
      `Rencana_Operasional_Action_Plan_POPBK_${academicYear.replace("/", "-")}.docx`,
    paperSize: params.paperSize ?? "F4",
    orientation: params.orientation ?? "landscape",
    kop,
    documentTitle: "RENCANA KEGIATAN (ACTION PLAN) BIMBINGAN DAN KONSELING",
    documentSubtitle: `Format Tabel 10 POP BK SMP (4 Komponen Layanan) • Tahun Ajaran ${academicYear}`,
    blocks: [
      {
        type: "table",
        headers: [
          "Bidang Layanan",
          "Tujuan Layanan",
          "Komponen Layanan",
          "Strategi Layanan",
          "Kelas",
          "Materi",
          "Metode",
          "Media",
          "Evaluasi",
        ],
        rows: analytics.actionPlanRows.map((r) => [
          DOMAIN_NAME[r.bidang] ?? r.bidang.toUpperCase(),
          r.tujuanLayanan,
          r.komponen,
          r.strategi,
          r.kelas,
          r.priorityPct > 0 && r.komponen === "Layanan Dasar"
            ? `${r.materi} (${r.priorityPct}%)`
            : r.materi,
          r.metode,
          r.media,
          r.evaluasi,
        ]),
        columnWidthsPct: [8, 19, 12, 12, 7, 15, 10, 10, 7],
      },
    ],
    signature,
  };
}

// ============================================================================
// 4. PROTA & PROSEM LENGKAP (Tabel 11 POP BK: Persiapan–Pelaksanaan–Evaluasi)
// ============================================================================
export interface ProtaProsemPopBkParams extends OfficialDocCommonMeta {
  filename?: string;
  semester: "GANJIL" | "GENAP";
  protaEntries: readonly ProtaProsemEntry[];
}

export function buildProtaProsemPopBkDocxPayload(
  params: ProtaProsemPopBkParams
): DocxExportPayload {
  const { semester, protaEntries, academicYear, kop, signature } = params;
  const months =
    semester === "GANJIL"
      ? ["Jul", "Ags", "Sep", "Okt", "Nov", "Des"]
      : ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun"];

  const scheduleRows = buildPopBkYearlyScheduleRows(protaEntries, semester);

  return {
    filename:
      params.filename ||
      `Prota_Prosem_BK_${semester}_${academicYear.replace("/", "-")}.docx`,
    paperSize: params.paperSize ?? "F4",
    orientation: params.orientation ?? "landscape",
    kop,
    documentTitle: `PROGRAM TAHUNAN & SEMESTER (SEMESTER ${semester})`,
    documentSubtitle: `Format Tabel 11 POP BK SMP (Persiapan, Pelaksanaan & Evaluasi) • Tahun Ajaran ${academicYear}`,
    blocks: [
      {
        type: "table",
        headers: [
          "No",
          "Kelompok",
          "Kelas",
          "Aspek / Kegiatan",
          "Topik / Materi Layanan",
          "Strategi",
          ...months,
        ],
        rows: scheduleRows.map((r, idx) => [
          String(idx + 1),
          r.group,
          r.gradeLevel,
          r.aspect,
          r.topic,
          r.strategy,
          ...months.map((m) => (r.monthSchedule[m] ? "✓" : "")),
        ]),
        columnWidthsPct: [4, 14, 7, 15, 24, 12, 4, 4, 4, 4, 4, 4],
      },
    ],
    signature,
  };
}

// ============================================================================
// 5. RPL BIMBINGAN KLASIKAL LENGKAP (Lampiran 9 POP BK SMP + Lampiran 1–3)
// ============================================================================
export interface FullRplParams extends OfficialDocCommonMeta {
  filename?: string;
  approach: RplApproach;
  approachLabel: string;
  targetClassLabel: string;
  topicTitle: string;
  alurCapaian: string;
  fields: {
    komponenLayanan: string;
    bidangLayanan: string;
    fungsiLayanan: string;
    tujuanUmum: string;
    tujuanKhusus: string;
    alokasiWaktu: string;
    sumberMateri?: string;
    metodeTeknik: string;
    mediaAlat: string;
    tahapAwal: string;
    tahapInti: string;
    tahapPenutup: string;
    evaluasiProses: string;
    evaluasiHasil: string;
  };
  teachingPackage?: ModuleTeachingPackage;
  includeAttachments?: boolean;
}

export function buildFullRplWithAttachmentsDocxPayload(
  params: FullRplParams
): DocxExportPayload {
  const { fields, approach, approachLabel, targetClassLabel, kop, signature } = params;
  const includeAttachments = params.includeAttachments !== false;

  const pkg =
    params.teachingPackage ??
    buildModuleTeachingPackage(
      {
        materiLayanan: params.topicTitle,
        aspekPerkembangan: params.alurCapaian,
        alurCapaian: params.alurCapaian,
        tataranInternalisasi: fields.tujuanKhusus,
        domain: (fields.bidangLayanan.toLowerCase().includes("sosial")
          ? "sosial"
          : fields.bidangLayanan.toLowerCase().includes("belajar")
            ? "belajar"
            : fields.bidangLayanan.toLowerCase().includes("karir") ||
                fields.bidangLayanan.toLowerCase().includes("karier")
              ? "karir"
              : "pribadi") as "pribadi" | "sosial" | "belajar" | "karir",
        gradeLevel: targetClassLabel,
      },
      approach
    );

  const blocks: DocxContentBlock[] = [
    {
      type: "table",
      headers: ["Komponen RPL (Format A–O Lampiran 9 POP BK SMP)", "Uraian"],
      rows: [
        ["A. Komponen Layanan", fields.komponenLayanan],
        ["B. Bidang Layanan", fields.bidangLayanan],
        ["C. Topik Layanan", params.topicTitle],
        ["D. Fungsi Layanan", fields.fungsiLayanan],
        ["E. Tujuan Umum", fields.tujuanUmum],
        ["F. Tujuan Khusus", fields.tujuanKhusus],
        ["G. Sasaran Layanan", `Peserta Didik Kelas ${targetClassLabel}`],
        ["H. Materi Layanan", params.topicTitle],
        ["I. Waktu / Durasi", fields.alokasiWaktu],
        ["J. Sumber Materi", fields.sumberMateri?.trim() || pkg.sumberMateri],
        ["K. Metode / Teknik", fields.metodeTeknik],
        ["L. Media / Alat", fields.mediaAlat],
      ],
      keepTogether: true,
      columnWidthsPct: [34, 66],
    },
    {
      type: "paragraph",
      heading: "N. PELAKSANAAN LAYANAN",
      body: `1. Tahap Awal / Pendahuluan\n${pkg.tahapAwalDetail || fields.tahapAwal}\n\n2. Tahap Inti (${approachLabel})\n${fields.tahapInti}\n\n3. Tahap Penutup\n${fields.tahapPenutup}`,
    },
    {
      type: "paragraph",
      heading: "O. EVALUASI LAYANAN",
      body: `1. Evaluasi Proses:\n${fields.evaluasiProses}\n\n2. Evaluasi Hasil:\n${fields.evaluasiHasil}`,
    },
  ];

  if (includeAttachments) {
    blocks.push(
      {
        type: "section_heading",
        text: "LAMPIRAN 1: URAIAN MATERI / BAHAN AJAR LAYANAN",
        subtitle: `Topik: ${params.topicTitle} • Kelas ${targetClassLabel}`,
        pageBreakBefore: true,
      },
      {
        type: "paragraph",
        body: pkg.ringkasanMateri,
      },
      {
        type: "section_heading",
        text: "LAMPIRAN 2: LEMBAR KERJA PESERTA DIDIK (LKPD)",
        subtitle: `Refleksi & Rencana Aksi — ${params.topicTitle}`,
        pageBreakBefore: true,
      },
      {
        type: "table",
        headers: ["Identitas Peserta Didik", "Isian"],
        rows: [
          ["Nama Lengkap", "...................................................................................."],
          ["Kelas / No. Absen", `${targetClassLabel} / .........`],
          ["Tanggal Pelaksanaan", "...................................................................................."],
        ],
        keepTogether: true,
        columnWidthsPct: [32, 68],
      },
      {
        type: "paragraph",
        heading: "Petunjuk: Jawablah pertanyaan refleksi berikut secara jujur berdasarkan pengalamanmu!",
        body: pkg.lkpdQuestions
          .map((q) => `${q}\nJawaban: ............................................................................................................\n...........................................................................................................................`)
          .join("\n\n"),
      },
      {
        type: "section_heading",
        text: "LAMPIRAN 3: INSTRUMEN EVALUASI PROSES & EVALUASI HASIL",
        subtitle: "Format Penilaian Lampiran 9 POP BK SMP",
      },
      {
        type: "table",
        headers: ["No", "Indikator Evaluasi Proses (Observasi Guru BK)", "Pilihan / Hasil"],
        rows: pkg.rubrikEvaluasiProses.map((ind, idx) => [
          String(idx + 1),
          ind.replace(/^\d+\.\s*/, ""),
          "[ ] Ya / Baik   [ ] Cukup   [ ] Perlu Perbaikan",
        ]),
        keepTogether: true,
        columnWidthsPct: [6, 62, 32],
      },
      {
        type: "table",
        headers: ["No", "Indikator Evaluasi Hasil (Respons Peserta Didik)", "Pilihan / Skor"],
        rows: pkg.rubrikEvaluasiHasil.map((ind, idx) => [
          String(idx + 1),
          ind.replace(/^\d+\.\s*/, ""),
          "[ ] Sangat Baik  [ ] Baik  [ ] Kurang",
        ]),
        keepTogether: true,
        columnWidthsPct: [6, 62, 32],
      }
    );
  }

  return {
    filename:
      params.filename ||
      `RPL_BK_${approach}_${params.topicTitle.replace(/\s+/g, "_")}.docx`,
    paperSize: params.paperSize ?? "A4",
    orientation: params.orientation ?? "portrait",
    kop,
    documentTitle: "RENCANA PELAKSANAAN LAYANAN (RPL) BIMBINGAN KLASIKAL",
    documentSubtitle: `${approachLabel} • Kelas ${targetClassLabel} • TP ${params.academicYear}`,
    blocks,
    signature,
  };
}

// ============================================================================
// 6. LAPORAN HASIL ASESMEN KEBUTUHAN SKKPD / IMU-PD (Profil Kelas & Rekap)
// ============================================================================
export interface AsesmenKebutuhanReportParams extends OfficialDocCommonMeta {
  filename?: string;
  analytics: ProgramAnalyticsResult;
  totalStudents: number;
}

export function buildAsesmenKebutuhanReportDocxPayload(
  params: AsesmenKebutuhanReportParams
): DocxExportPayload {
  const { analytics, academicYear, kop, signature } = params;
  const totalResponsif =
    analytics.layananResponsifCounts.konselingIndividu +
    analytics.layananResponsifCounts.konselingKelompok +
    analytics.layananResponsifCounts.bimbinganKelompok +
    analytics.layananResponsifCounts.layananKonsultasi;

  const blocks: DocxContentBlock[] = [
    {
      type: "paragraph",
      heading: "1. Ringkasan Partisipasi & Profil Layanan",
      body: `Total responden aktif: ${analytics.totalRespondents} peserta didik dari ${params.totalStudents} siswa. Rekapitulasi disusun otomatis dari Instrumen Masalah Umum Peserta Didik (IMU-PD) / Angket 10 Tugas Perkembangan (SKKPD Fase D).`,
    },
    {
      type: "table",
      headers: ["Kebutuhan Layanan Dasar", "Persentase"],
      rows: [
        ["Layanan bimbingan kelas besar", pct2(analytics.layananDasarSplit.kelasBesarPct)],
        ["Layanan bimbingan klasikal", pct2(analytics.layananDasarSplit.klasikalPct)],
        ["Layanan melalui media (poster/leaflet)", pct2(analytics.layananDasarSplit.mediaPct)],
        ["Jumlah", "100.00%"],
      ],
      keepTogether: true,
      columnWidthsPct: [68, 32],
    },
    {
      type: "table",
      headers: ["Kebutuhan Layanan Responsif & Perencanaan Individual", "Jumlah Siswa"],
      rows: [
        ["Konseling Individu", String(analytics.layananResponsifCounts.konselingIndividu)],
        ["Konseling Kelompok", String(analytics.layananResponsifCounts.konselingKelompok)],
        ["Bimbingan Kelompok", String(analytics.layananResponsifCounts.bimbinganKelompok)],
        ["Layanan Konsultasi", String(analytics.layananResponsifCounts.layananKonsultasi)],
        ["Jumlah Keseluruhan", String(totalResponsif)],
      ],
      keepTogether: true,
      columnWidthsPct: [68, 32],
    },
    {
      type: "paragraph",
      heading: "2. Analisis Kebutuhan 4 Bidang per Tingkat Kelas",
      body: "Persentase akumulasi masalah/kebutuhan siswa pada bidang Pribadi, Sosial, Belajar, dan Karir:",
    },
    {
      type: "table",
      headers: ["Tingkat", "Pribadi", "Sosial", "Belajar", "Karir"],
      rows: GRADES.map((g) => [
        `Kelas ${g}`,
        pct2(analytics.domainByGrade[g].pribadi),
        pct2(analytics.domainByGrade[g].sosial),
        pct2(analytics.domainByGrade[g].belajar),
        pct2(analytics.domainByGrade[g].karir),
      ]),
      keepTogether: true,
      columnWidthsPct: [20, 20, 20, 20, 20],
    },
  ];

  const classesWithResp = analytics.classTopicRankings.filter((c) => c.respondentCount > 0);
  if (classesWithResp.length > 0) {
    blocks.push({
      type: "section_heading",
      text: "3. RANKING LENGKAP 30 MATERI KEBUTUHAN PER KELAS",
      pageBreakBefore: true,
    });
    for (const cls of classesWithResp) {
      blocks.push({
        type: "paragraph",
        heading: `Kelas ${cls.className} (${cls.respondentCount} responden / ${cls.totalStudents} siswa)`,
        body: `Tingkat ${cls.gradeLevel} — diurutkan dari kebutuhan tertinggi ke terendah.`,
      });
      blocks.push({
        type: "table",
        headers: ["No", "Materi Layanan", "Bidang", "Siswa", "Porsi (%)"],
        rows: cls.topics.map((tp, idx) => [
          String(idx + 1),
          tp.materiLayanan,
          DOMAIN_NAME[tp.domain] ?? tp.domain.toUpperCase(),
          `${tp.affectedCount}/${tp.respondentCount}`,
          pct2(tp.sharePercentage),
        ]),
        columnWidthsPct: [7, 50, 15, 13, 15],
      });
    }
  }

  return {
    filename:
      params.filename ||
      `Laporan_Analisis_Kebutuhan_SKKPD_${academicYear.replace("/", "-")}.docx`,
    paperSize: params.paperSize ?? "A4",
    orientation: params.orientation ?? "portrait",
    kop,
    documentTitle: "LAPORAN HASIL ASESMEN KEBUTUHAN PESERTA DIDIK (SKKPD / IMU-PD)",
    documentSubtitle: `Tahun Pelajaran ${academicYear} • ${analytics.totalRespondents} Responden Aktif`,
    blocks,
    signature,
  };
}
