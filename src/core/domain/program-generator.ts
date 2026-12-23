import type {
  BkDomain,
  GradeLevel,
  ImuPdAnalysisResult,
  ImuPdItem,
  LikertScore,
  NetriClass,
  ProtaProsemEntry,
} from "@/contracts";
import { compareClassLabels } from "@/core/domain/class-order";
import type { TargetGrade } from "@/core/domain/skkpd-curriculum";

export interface AnalyticsResponseInput {
  id: string;
  studentId: string;
  classId: string;
  className: string;
  gradeLevel: GradeLevel;
  answers: Record<string, LikertScore>;
  analysis: ImuPdAnalysisResult;
}

export interface RankedTopicItem {
  itemNumber: number;
  domain: BkDomain;
  aspekPerkembangan: string;
  alurCapaian: string;
  tataranInternalisasi: string;
  materiLayanan: string;
  affectedCount: number;
  respondentCount: number;
  affectedPercentage: number;
  sharePercentage: number;
}

export interface ClassTopicRanking {
  classId: string;
  className: string;
  gradeLevel: TargetGrade;
  respondentCount: number;
  totalStudents: number;
  topics: RankedTopicItem[];
}

export interface ActionPlanRow {
  bidang: BkDomain;
  aspekPerkembangan: string;
  tujuanLayanan: string;
  komponen: string;
  strategi: string;
  kelas: string;
  materi: string;
  metode: string;
  media: string;
  evaluasi: string;
  priorityPct: number;
}

export interface ProgramAnalyticsResult {
  totalRespondents: number;
  layananDasarSplit: {
    kelasBesarPct: number;
    klasikalPct: number;
    mediaPct: number;
  };
  layananResponsifCounts: {
    konselingIndividu: number;
    konselingKelompok: number;
    bimbinganKelompok: number;
    layananKonsultasi: number;
  };
  domainByGrade: Record<TargetGrade, Record<BkDomain, number>>;
  classTopicRankings: ClassTopicRanking[];
  actionPlanRows: ActionPlanRow[];
}

const DOMAINS: readonly BkDomain[] = ["pribadi", "sosial", "belajar", "karir"];
const GRADES: readonly TargetGrade[] = ["VII", "VIII", "IX"];

function toTargetGrade(grade: GradeLevel | string): TargetGrade {
  if (grade === "VIII") return "VIII";
  if (grade === "IX") return "IX";
  return "VII";
}

function defaultMethodByDomain(domain: BkDomain): string {
  switch (domain) {
    case "pribadi":
      return "Refleksi & Diskusi Terbimbing";
    case "sosial":
      return "Role Play & Studi Kasus";
    case "belajar":
      return "Workshop & Tanya Jawab";
    case "karir":
      return "Eksplorasi & Diskusi";
  }
}

function defaultMediaByDomain(domain: BkDomain): string {
  switch (domain) {
    case "pribadi":
      return "Slide PPT, LKPD Refleksi Diri";
    case "sosial":
      return "Video Singkat, Kartu Skenario";
    case "belajar":
      return "Template Jadwal, Mind Map";
    case "karir":
      return "Infografis SMA/SMK/MA, LKPD";
  }
}

export function buildProgramAnalytics(
  itemsByGrade: Record<TargetGrade, readonly ImuPdItem[]>,
  responses: readonly AnalyticsResponseInput[],
  classes: readonly NetriClass[]
): ProgramAnalyticsResult {
  const layananResponsifCounts = {
    konselingIndividu: 0,
    konselingKelompok: 0,
    bimbinganKelompok: 0,
    layananKonsultasi: 0,
  };

  for (const r of responses) {
    switch (r.analysis.recommendedService) {
      case "Konseling Individu":
        layananResponsifCounts.konselingIndividu += 1;
        break;
      case "Konseling Kelompok":
        layananResponsifCounts.konselingKelompok += 1;
        break;
      case "Bimbingan Kelompok":
        layananResponsifCounts.bimbinganKelompok += 1;
        break;
      default:
        layananResponsifCounts.layananKonsultasi += 1;
        break;
    }
  }

  // Hitung distribusi persentase bidang per tingkat (dinormalisasi = 100% bila ada responden)
  const domainByGrade: Record<TargetGrade, Record<BkDomain, number>> = {
    VII: { pribadi: 0, sosial: 0, belajar: 0, karir: 0 },
    VIII: { pribadi: 0, sosial: 0, belajar: 0, karir: 0 },
    IX: { pribadi: 0, sosial: 0, belajar: 0, karir: 0 },
  };

  for (const g of GRADES) {
    const gResps = responses.filter((r) => toTargetGrade(r.gradeLevel) === g);
    if (gResps.length === 0) continue;

    const rawTotals: Record<BkDomain, number> = {
      pribadi: 0,
      sosial: 0,
      belajar: 0,
      karir: 0,
    };
    let grandTotal = 0;

    for (const r of gResps) {
      for (const ds of r.analysis.domainScores) {
        const count = ds.flaggedItemNumbers.length;
        rawTotals[ds.domain] += count;
        grandTotal += count;
      }
    }

    if (grandTotal > 0) {
      let running = 0;
      DOMAINS.forEach((d, idx) => {
        if (idx === DOMAINS.length - 1) {
          domainByGrade[g][d] = Math.max(0, Number((100 - running).toFixed(2)));
        } else {
          const pct = Number(((rawTotals[d] / grandTotal) * 100).toFixed(2));
          domainByGrade[g][d] = pct;
          running += pct;
        }
      });
    }
  }

  // Ranking 30 materi layanan per kelas (persis format halaman 14-27 dokumen SMPN 3)
  const sortedClasses = [...classes].sort((a, b) =>
    compareClassLabels(a.name, b.name)
  );

  let kelasBesarBuckets = 0;
  let klasikalBuckets = 0;
  let mediaBuckets = 0;

  const classTopicRankings: ClassTopicRanking[] = sortedClasses.map((cls) => {
    const g = toTargetGrade(cls.gradeLevel);
    const gradeItems = (itemsByGrade[g] ?? []).filter((it) => it.isActive);
    const classResps = responses.filter(
      (r) => r.classId === cls.id || r.className === cls.name
    );

    const counted = gradeItems.map((it) => {
      const affectedCount = classResps.filter(
        (r) => (r.answers[String(it.itemNumber)] ?? 1) >= 3
      ).length;
      return { it, affectedCount };
    });

    const totalFlagged = counted.reduce((acc, x) => acc + x.affectedCount, 0);

    const topics: RankedTopicItem[] = counted
      .map(({ it, affectedCount }) => {
        const affectedPercentage =
          classResps.length > 0
            ? Math.round((affectedCount / classResps.length) * 100)
            : 0;
        const sharePercentage =
          totalFlagged > 0
            ? Number(((affectedCount / totalFlagged) * 100).toFixed(2))
            : 0;

        if (classResps.length > 0) {
          if (affectedPercentage >= 60) {
            kelasBesarBuckets += 1;
          } else if (affectedPercentage >= 20) {
            klasikalBuckets += 1;
          } else {
            mediaBuckets += 1;
          }
        }

        return {
          itemNumber: it.itemNumber,
          domain: it.domain,
          aspekPerkembangan: it.aspekPerkembangan || "Pengembangan Diri",
          alurCapaian: it.alurCapaian || "",
          tataranInternalisasi: it.tataranInternalisasi || "",
          materiLayanan: it.materiLayanan,
          affectedCount,
          respondentCount: classResps.length,
          affectedPercentage,
          sharePercentage,
        };
      })
      .sort(
        (a, b) =>
          b.affectedPercentage - a.affectedPercentage ||
          b.affectedCount - a.affectedCount ||
          a.itemNumber - b.itemNumber
      );

    return {
      classId: cls.id,
      className: cls.name,
      gradeLevel: g,
      respondentCount: classResps.length,
      totalStudents: cls.studentCount,
      topics,
    };
  });

  const bucketSum = kelasBesarBuckets + klasikalBuckets + mediaBuckets;
  const layananDasarSplit =
    bucketSum > 0
      ? (() => {
          const kelasBesarPct = Number(
            ((kelasBesarBuckets / bucketSum) * 100).toFixed(2)
          );
          const klasikalPct = Number(
            ((klasikalBuckets / bucketSum) * 100).toFixed(2)
          );
          const mediaPct = Math.max(
            0,
            Number((100 - kelasBesarPct - klasikalPct).toFixed(2))
          );
          return { kelasBesarPct, klasikalPct, mediaPct };
        })()
      : { kelasBesarPct: 0, klasikalPct: 0, mediaPct: 0 };

  // Bangun Rencana Operasional / Action Plan (Tabel 10 POP BK) dari topik prioritas tiap tingkat
  const actionPlanRows: ActionPlanRow[] = [];
  for (const g of GRADES) {
    const gradeClasses = classTopicRankings.filter((c) => c.gradeLevel === g);
    const gradeItems = (itemsByGrade[g] ?? []).filter((it) => it.isActive);
    const totalGradeResp = gradeClasses.reduce((s, c) => s + c.respondentCount, 0);

    const aggMap = new Map<
      number,
      { item: ImuPdItem; affected: number }
    >();
    for (const it of gradeItems) {
      aggMap.set(it.itemNumber, { item: it, affected: 0 });
    }
    for (const c of gradeClasses) {
      for (const tp of c.topics) {
        const entry = aggMap.get(tp.itemNumber);
        if (entry) entry.affected += tp.affectedCount;
      }
    }

    const topForGrade = Array.from(aggMap.values())
      .map(({ item, affected }) => ({
        item,
        priorityPct:
          totalGradeResp > 0 ? Math.round((affected / totalGradeResp) * 100) : 0,
      }))
      .sort((a, b) => b.priorityPct - a.priorityPct || a.item.itemNumber - b.item.itemNumber)
      .slice(0, 6);

    for (const { item, priorityPct } of topForGrade) {
      const strategi =
        priorityPct >= 60
          ? "Bimbingan Kelas Besar / Klasikal"
          : priorityPct >= 25
            ? "Bimbingan Klasikal"
            : "Layanan Media / Bimbingan Kelompok";
      actionPlanRows.push({
        bidang: item.domain,
        aspekPerkembangan: item.aspekPerkembangan || "Pengembangan Diri",
        tujuanLayanan:
          item.tataranInternalisasi ||
          item.alurCapaian ||
          `Peserta didik mampu memahami dan menerapkan "${item.materiLayanan}".`,
        komponen: "Layanan Dasar",
        strategi,
        kelas: g,
        materi: item.materiLayanan,
        metode: defaultMethodByDomain(item.domain),
        media: defaultMediaByDomain(item.domain),
        evaluasi: "Proses dan Hasil",
        priorityPct,
      });
    }
  }

  // Lengkapi 3 komponen layanan lainnya sesuai Tabel 10 POP BK SMP
  actionPlanRows.push(
    {
      bidang: "pribadi",
      aspekPerkembangan: "Kematangan Emosi & Pengentasan Masalah",
      tujuanLayanan:
        "Peserta didik mampu mengenali akar permasalahan pribadi/emosi dan menyusun langkah pemecahan masalah mandiri.",
      komponen: "Layanan Responsif",
      strategi: "Konseling Individual",
      kelas: "VII, VIII, IX",
      materi: `Pengentasan Masalah Pribadi & Emosi (${layananResponsifCounts.konselingIndividu} siswa prioritas)`,
      metode: "Konseling Individual (SFBC / CBT Ringkas)",
      media: "Buku Pribadi Siswa & Lembar Kontrak Konseling",
      evaluasi: "Proses dan Hasil",
      priorityPct: layananResponsifCounts.konselingIndividu > 0 ? 100 : 0,
    },
    {
      bidang: "sosial",
      aspekPerkembangan: "Kematangan Hubungan dengan Teman Sebaya",
      tujuanLayanan:
        "Peserta didik mampu mencegah konflik/perundungan serta membangun komunikasi asertif bersama teman sebaya.",
      komponen: "Layanan Responsif",
      strategi: "Konseling Kelompok / Bimbingan Kelompok",
      kelas: "VII, VIII, IX",
      materi: `Penguatan Interaksi Teman Sebaya & Pencegahan Perundungan (${layananResponsifCounts.konselingKelompok + layananResponsifCounts.bimbinganKelompok} siswa)`,
      metode: "Dinamika Kelompok & Role Play",
      media: "Kartu Skenario Kasus & Peta Sosiogram",
      evaluasi: "Proses dan Hasil",
      priorityPct:
        layananResponsifCounts.konselingKelompok + layananResponsifCounts.bimbinganKelompok > 0
          ? 85
          : 0,
    },
    {
      bidang: "karir",
      aspekPerkembangan: "Wawasan Kesiapan Karir",
      tujuanLayanan:
        "Peserta didik mampu mengenali potensi diri serta menentukan pilihan studi lanjutan (SMA/SMK/MA) yang sesuai.",
      komponen: "Layanan Peminatan dan Perencanaan Individual",
      strategi: "Asesmen Minat-Bakat & Konsultasi Individual",
      kelas: "VII, VIII, IX",
      materi: "Asesmen 4 Instrumen (RIASEC, VAK, MI, Kepribadian) & Arah Pilihan SLTA",
      metode: "Asesmen Digital & Diskusi Peminatan",
      media: "Portal Siswa, Profil Individu & Infografis SMA/SMK/MA",
      evaluasi: "Proses dan Hasil",
      priorityPct: 75,
    },
    {
      bidang: "sosial",
      aspekPerkembangan: "Lingkungan Sekolah Aman & Kolaboratif",
      tujuanLayanan:
        "Menciptakan iklim sekolah ramah anak melalui kolaborasi wali kelas, guru mata pelajaran, orang tua, dan pimpinan sekolah.",
      komponen: "Dukungan Sistem",
      strategi: "Kolaborasi & Manajemen Program",
      kelas: "VII, VIII, IX",
      materi: "Koordinasi Wali Kelas, Orang Tua, Evaluasi Layanan & Pelaporan Semesteran",
      metode: "Rapat Koordinasi & Konsultasi",
      media: "Rapor BK, Radar Absensi Netri & Rekap Evaluasi Multi-Peran",
      evaluasi: "Proses dan Hasil",
      priorityPct: 100,
    }
  );

  return {
    totalRespondents: responses.length,
    layananDasarSplit,
    layananResponsifCounts,
    domainByGrade,
    classTopicRankings,
    actionPlanRows,
  };
}

export interface PopBkScheduleRow {
  group: "PERSIAPAN" | "LAYANAN DASAR" | "RESPONSIF & PEMINATAN" | "DUKUNGAN SISTEM & EVALUASI";
  gradeLevel: string;
  aspect: string;
  topic: string;
  strategy: string;
  monthSchedule: Record<string, string>;
}

// Menyusun daftar baris jadwal kegiatan tahunan lengkap sesuai Tabel 11 POP BK SMP
// (Persiapan -> Pelaksanaan Layanan Dasar -> Responsif & Peminatan -> Dukungan Sistem & Evaluasi)
export function buildPopBkYearlyScheduleRows(
  protaEntries: readonly ProtaProsemEntry[],
  semester: "GANJIL" | "GENAP"
): PopBkScheduleRow[] {
  const isGanjil = semester === "GANJIL";
  const m1 = isGanjil ? "Jul" : "Jan";
  const m2 = isGanjil ? "Ags" : "Feb";
  const m3 = isGanjil ? "Sep" : "Mar";
  const m4 = isGanjil ? "Okt" : "Apr";
  const m5 = isGanjil ? "Nov" : "Mei";
  const m6 = isGanjil ? "Des" : "Jun";

  const persiapan: PopBkScheduleRow[] = [
    {
      group: "PERSIAPAN",
      gradeLevel: "VII–IX",
      aspect: "Asesmen Kebutuhan",
      topic: isGanjil
        ? "Pembagian Angket 10 Tugas Perkembangan (SKKPD) & Tes Pemetaan Kelas VII"
        : "Tinjauan Ulang Kebutuhan Semester Genap & Evaluasi Progres Siswa",
      strategy: "Asesmen Digital",
      monthSchedule: { [m1]: "v" },
    },
    {
      group: "PERSIAPAN",
      gradeLevel: "VII–IX",
      aspect: "Dukungan Pimpinan",
      topic: "Konsultasi, Koordinasi Wali Kelas & Penyusunan Program/Action Plan BK",
      strategy: "Rapat Koordinasi",
      monthSchedule: { [m1]: "v" },
    },
  ];

  const layananDasar: PopBkScheduleRow[] = protaEntries
    .filter((e) => e.semester === semester)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((e) => ({
      group: "LAYANAN DASAR" as const,
      gradeLevel: e.gradeLevel,
      aspect: e.developmentalAspect,
      topic: e.serviceTopic,
      strategy: e.serviceType,
      monthSchedule: e.monthSchedule,
    }));

  const responsifPeminatan: PopBkScheduleRow[] = [
    {
      group: "RESPONSIF & PEMINATAN",
      gradeLevel: "VII–IX",
      aspect: "Layanan Responsif",
      topic: "Konseling Individual, Konseling Kelompok & Penanganan Radar Absensi",
      strategy: "Konseling / Kunjungan Rumah",
      monthSchedule: { [m1]: "v", [m2]: "v", [m3]: "v", [m4]: "v", [m5]: "v", [m6]: "v" },
    },
    {
      group: "RESPONSIF & PEMINATAN",
      gradeLevel: "VII–IX",
      aspect: "Peminatan & Karir",
      topic: "Tes Minat Bakat (RIASEC, VAK, MI, Kepribadian) & Sosiometri Kelas",
      strategy: "Perencanaan Individual",
      monthSchedule: isGanjil ? { [m2]: "v", [m3]: "v" } : { [m2]: "v", [m4]: "v" },
    },
  ];

  const dukunganEvaluasi: PopBkScheduleRow[] = [
    {
      group: "DUKUNGAN SISTEM & EVALUASI",
      gradeLevel: "VII–IX",
      aspect: "Evaluasi & Pelaporan",
      topic: "Angket Kepuasan Multi-Peran, Rekap Jurnal, Rapor BK & Laporan Semester",
      strategy: "Evaluasi & Pelaporan",
      monthSchedule: { [m5]: "v", [m6]: "v" },
    },
  ];

  return [...persiapan, ...layananDasar, ...responsifPeminatan, ...dukunganEvaluasi];
}

// Menyusun otomatis entri Prota/Prosem 1 tahun (Ganjil Jul–Des & Genap Jan–Jun)
// memprioritaskan materi dengan persentase kebutuhan tertinggi dari jawaban siswa.
export function generateAutoProtaEntries(
  academicYear: string,
  classTopicRankings: readonly ClassTopicRanking[],
  itemsByGrade: Record<TargetGrade, readonly ImuPdItem[]>
): ProtaProsemEntry[] {
  const ganjilMonths = ["Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
  const genapMonths = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun"];
  const entries: ProtaProsemEntry[] = [];
  let sortOrder = 1;

  for (const g of GRADES) {
    const gradeClasses = classTopicRankings.filter((c) => c.gradeLevel === g);
    const gradeItems = (itemsByGrade[g] ?? []).filter((it) => it.isActive);
    const totalGradeResp = gradeClasses.reduce((s, c) => s + c.respondentCount, 0);

    const aggMap = new Map<number, { item: ImuPdItem; affected: number }>();
    for (const it of gradeItems) {
      aggMap.set(it.itemNumber, { item: it, affected: 0 });
    }
    for (const c of gradeClasses) {
      for (const tp of c.topics) {
        const cur = aggMap.get(tp.itemNumber);
        if (cur) cur.affected += tp.affectedCount;
      }
    }

    const sortedTopics = Array.from(aggMap.values())
      .map(({ item, affected }) => ({
        item,
        pct: totalGradeResp > 0 ? Math.round((affected / totalGradeResp) * 100) : 0,
      }))
      .sort((a, b) => b.pct - a.pct || a.item.itemNumber - b.item.itemNumber);

    // 6 topik prioritas tertinggi -> Semester Ganjil; 6 berikutnya -> Semester Genap
    sortedTopics.slice(0, 6).forEach(({ item, pct }, idx) => {
      const m = ganjilMonths[idx % ganjilMonths.length];
      entries.push({
        id: crypto.randomUUID(),
        academicYear,
        semester: "GANJIL",
        gradeLevel: g,
        sortOrder: sortOrder++,
        developmentalAspect: item.aspekPerkembangan || "Pengembangan Diri",
        serviceTopic: item.materiLayanan,
        serviceType:
          pct >= 60
            ? "Bimbingan Kelas Besar"
            : pct >= 20
              ? "Bimbingan Klasikal"
              : "Layanan Media / Klasikal",
        monthSchedule: { [m]: "v" },
      });
    });

    sortedTopics.slice(6, 12).forEach(({ item, pct }, idx) => {
      const m = genapMonths[idx % genapMonths.length];
      entries.push({
        id: crypto.randomUUID(),
        academicYear,
        semester: "GENAP",
        gradeLevel: g,
        sortOrder: sortOrder++,
        developmentalAspect: item.aspekPerkembangan || "Pengembangan Diri",
        serviceTopic: item.materiLayanan,
        serviceType:
          pct >= 60
            ? "Bimbingan Kelas Besar"
            : pct >= 20
              ? "Bimbingan Klasikal"
              : "Layanan Media / Klasikal",
        monthSchedule: { [m]: "v" },
      });
    });
  }

  return entries;
}

export interface YearlyModuleItem {
  moduleKey: string;
  itemNumber: number;
  gradeLevel: TargetGrade;
  domain: BkDomain;
  aspekPerkembangan: string;
  alurCapaian: string;
  tataranInternalisasi: string;
  materiLayanan: string;
  priorityPct: number;
  recommendedMonth: string;
  isCompleted: boolean;
}

const YEARLY_MONTHS = [
  "Jul",
  "Ags",
  "Sep",
  "Okt",
  "Nov",
  "Des",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
];

// Menghasilkan daftar modul layanan 1 tahun ke depan terurut sesuai kebutuhan siswa
export function buildYearlyModuleRoadmap(
  gradeLevel: TargetGrade,
  classRanking: ClassTopicRanking | undefined,
  itemsByGrade: Record<TargetGrade, readonly ImuPdItem[]>,
  completedKeys: readonly string[]
): YearlyModuleItem[] {
  const completedSet = new Set(completedKeys);

  const sourceTopics =
    classRanking && classRanking.topics.length > 0
      ? classRanking.topics
      : (itemsByGrade[gradeLevel] ?? [])
          .filter((it) => it.isActive)
          .map((it) => ({
            itemNumber: it.itemNumber,
            domain: it.domain,
            aspekPerkembangan: it.aspekPerkembangan || "Pengembangan Diri",
            alurCapaian: it.alurCapaian || "",
            tataranInternalisasi: it.tataranInternalisasi || "",
            materiLayanan: it.materiLayanan,
            affectedCount: 0,
            respondentCount: 0,
            affectedPercentage: 0,
            sharePercentage: 0,
          }));

  return sourceTopics.map((tp, idx) => {
    const scopeKey = classRanking?.className ?? gradeLevel;
    const moduleKey = `${scopeKey}:${tp.itemNumber}:${tp.materiLayanan}`;
    return {
      moduleKey,
      itemNumber: tp.itemNumber,
      gradeLevel,
      domain: tp.domain,
      aspekPerkembangan: tp.aspekPerkembangan,
      alurCapaian: tp.alurCapaian,
      tataranInternalisasi: tp.tataranInternalisasi,
      materiLayanan: tp.materiLayanan,
      priorityPct: tp.affectedPercentage,
      recommendedMonth: YEARLY_MONTHS[idx % YEARLY_MONTHS.length],
      isCompleted: completedSet.has(moduleKey),
    };
  });
}
