import { z } from "zod";
import { IdempotencyKeySchema } from "./api";
import { GradeLevelSchema, NetriIdSchema } from "./netri";

export const BkDomainSchema = z.enum(["pribadi", "sosial", "belajar", "karir"]);
export type BkDomain = z.infer<typeof BkDomainSchema>;

// 10 Aspek / Tugas Perkembangan Peserta Didik Fase D (SMP Kelas VII–IX)
export const SkkpdAspectSchema = z.enum([
  "Landasan Hidup Religius",
  "Landasan Perilaku Etis",
  "Kematangan Emosi",
  "Kematangan Intelektual",
  "Kesadaran Tanggungjawab",
  "Kesadaran Gender",
  "Pengembangan Pribadi",
  "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis",
  "Wawasan Kesiapan Karir",
  "Kematangan Hubungan dengan Teman Sebaya",
]);
export type SkkpdAspect = z.infer<typeof SkkpdAspectSchema>;

export const AssessmentTargetGradeSchema = z.enum(["VII", "VIII", "IX", "ALL"]);
export type AssessmentTargetGrade = z.infer<typeof AssessmentTargetGradeSchema>;

// Skala 4 tingkat urgensi sesuai sistem hasil analisis IMU-PD
export const UrgencyLevelSchema = z.enum([
  "sangat_segera",
  "segera",
  "kurang_segera",
  "tidak_segera",
]);
export type UrgencyLevel = z.infer<typeof UrgencyLevelSchema>;

export const RecommendedServiceSchema = z.enum([
  "Konseling Individu",
  "Konseling Kelompok",
  "Bimbingan Kelompok",
  "Layanan Konsultasi",
]);
export type RecommendedService = z.infer<typeof RecommendedServiceSchema>;

// Butir pernyataan instrumen IMU-PD / Angket 10 Tugas Perkembangan yang bisa dikustomisasi Guru BK
export const ImuPdItemSchema = z.object({
  id: z.string().uuid(),
  itemNumber: z.number().int().min(1),
  domain: BkDomainSchema,
  statementText: z.string().min(5).max(500),
  alurCapaian: z.string().max(400),
  materiLayanan: z.string().max(200),
  aspekPerkembangan: z.string().max(150).default(""),
  tataranInternalisasi: z.string().max(500).default(""),
  targetGrade: AssessmentTargetGradeSchema.default("ALL"),
  isActive: z.boolean().default(true),
});

export type ImuPdItem = z.infer<typeof ImuPdItemSchema>;

// Skala Likert 4 tingkat: 1 = Sangat Tidak Setuju, 2 = Tidak Setuju, 3 = Setuju, 4 = Sangat Setuju
// Nilai >= 3 dianggap sebagai item masalah yang teridentifikasi pada siswa
export const LikertScoreSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export type LikertScore = z.infer<typeof LikertScoreSchema>;

export const ImuPdSubmitSchema = z.object({
  studentId: NetriIdSchema,
  classId: NetriIdSchema,
  instrumentId: z.string().uuid(),
  academicYear: z.string().min(4),
  answers: z.record(z.string(), LikertScoreSchema),
  freeTextConcern: z.string().max(1500).optional(),
  idempotencyKey: IdempotencyKeySchema,
});

export type ImuPdSubmitInput = z.infer<typeof ImuPdSubmitSchema>;

export interface DomainScoreSummary {
  domain: BkDomain;
  flaggedItemNumbers: number[];
  totalItemsInDomain: number;
  percentage: number;
}

export interface ImuPdAnalysisResult {
  domainScores: DomainScoreSummary[];
  totalFlaggedCount: number;
  totalItemsCount: number;
  overallPercentage: number;
  urgencyLevel: UrgencyLevel;
  urgencyLabel: string;
  recommendedService: RecommendedService;
}

export interface AspectScoreSummary {
  aspect: string;
  flaggedItemNumbers: number[];
  totalItemsInAspect: number;
  percentage: number;
}

export const ClassNeedProfileSchema = z.object({
  classId: NetriIdSchema,
  className: z.string(),
  gradeLevel: GradeLevelSchema,
  respondentCount: z.number().int().min(0),
  totalStudents: z.number().int().min(0),
  averagePercentageByDomain: z.record(BkDomainSchema, z.number()),
  topPriorityTopics: z.array(
    z.object({
      itemNumber: z.number().int(),
      domain: BkDomainSchema,
      materiLayanan: z.string(),
      affectedCount: z.number().int().min(0),
      affectedPercentage: z.number().min(0).max(100),
      sharePercentage: z.number().min(0).max(100).optional(),
      aspekPerkembangan: z.string().optional(),
      tataranInternalisasi: z.string().optional(),
      alurCapaian: z.string().optional(),
    })
  ),
});

export type ClassNeedProfile = z.infer<typeof ClassNeedProfileSchema>;
