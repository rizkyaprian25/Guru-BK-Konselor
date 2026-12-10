import type {
  BkDomain,
  DomainScoreSummary,
  ImuPdAnalysisResult,
  ImuPdItem,
  LikertScore,
  RecommendedService,
  UrgencyLevel,
} from "@/contracts";

const DOMAINS: readonly BkDomain[] = ["pribadi", "sosial", "belajar", "karir"];

// Pemetaan ambang skala urgensi IMU-PD sesuai dokumen Profil Individu:
// 76-100%: Sangat Segera -> Konseling Individu
// 51-75% : Segera        -> Konseling Kelompok
// 26-50% : Kurang Segera -> Bimbingan Kelompok
// 0-25%  : Tidak Segera  -> Layanan Konsultasi
export function determineUrgencyLevel(percentage: number): {
  urgencyLevel: UrgencyLevel;
  urgencyLabel: string;
  recommendedService: RecommendedService;
} {
  const clamped = Math.max(0, Math.min(100, percentage));

  if (clamped >= 76) {
    return {
      urgencyLevel: "sangat_segera",
      urgencyLabel: "Sangat Segera",
      recommendedService: "Konseling Individu",
    };
  }
  if (clamped >= 51) {
    return {
      urgencyLevel: "segera",
      urgencyLabel: "Segera",
      recommendedService: "Konseling Kelompok",
    };
  }
  if (clamped >= 26) {
    return {
      urgencyLevel: "kurang_segera",
      urgencyLabel: "Kurang Segera",
      recommendedService: "Bimbingan Kelompok",
    };
  }
  return {
    urgencyLevel: "tidak_segera",
    urgencyLabel: "Tidak Segera",
    recommendedService: "Layanan Konsultasi",
  };
}

// Menghitung skor per bidang (Pribadi, Sosial, Belajar, Karir) dan persentase keseluruhan dari jawaban siswa
// Skor Likert 3 ("Setuju") dan 4 ("Sangat Setuju") dihitung sebagai indikator masalah aktif
export function calculateImuPdProfile(
  items: readonly ImuPdItem[],
  answers: Readonly<Record<string, LikertScore>>
): ImuPdAnalysisResult {
  const activeItems = items.filter((item) => item.isActive);
  let totalFlaggedCount = 0;

  const domainScores: DomainScoreSummary[] = DOMAINS.map((domain) => {
    const domainItems = activeItems.filter((item) => item.domain === domain);
    const flaggedItemNumbers: number[] = [];

    for (const item of domainItems) {
      const score = answers[String(item.itemNumber)];
      if (score !== undefined && score >= 3) {
        flaggedItemNumbers.push(item.itemNumber);
      }
    }

    totalFlaggedCount += flaggedItemNumbers.length;
    const totalItemsInDomain = domainItems.length;
    const percentage =
      totalItemsInDomain > 0
        ? Math.round((flaggedItemNumbers.length / totalItemsInDomain) * 100)
        : 0;

    return {
      domain,
      flaggedItemNumbers,
      totalItemsInDomain,
      percentage,
    };
  });

  const totalItemsCount = activeItems.length;
  const overallPercentage =
    totalItemsCount > 0
      ? Math.round((totalFlaggedCount / totalItemsCount) * 100)
      : 0;

  const urgency = determineUrgencyLevel(overallPercentage);

  return {
    domainScores,
    totalFlaggedCount,
    totalItemsCount,
    overallPercentage,
    urgencyLevel: urgency.urgencyLevel,
    urgencyLabel: urgency.urgencyLabel,
    recommendedService: urgency.recommendedService,
  };
}
