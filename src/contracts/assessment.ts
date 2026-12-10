import { z } from "zod";
import { IdempotencyKeySchema } from "./api";
import { GradeLevelSchema, NetriIdSchema } from "./netri";

export const BkDomainSchema = z.enum(["pribadi", "sosial", "belajar", "karir"]);
export type BkDomain = z.infer<typeof BkDomainSchema>;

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

// Butir pernyataan instrumen IMU-PD yang bisa dikustomisasi oleh Guru BK
export const ImuPdItemSchema = z.object({
  id: z.string().uuid(),
  itemNumber: z.number().int().min(1),
  domain: BkDomainSchema,
  statementText: z.string().min(5).max(500),
  alurCapaian: z.string().max(400),
  materiLayanan: z.string().max(200),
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
    })
  ),
});

export type ClassNeedProfile = z.infer<typeof ClassNeedProfileSchema>;
