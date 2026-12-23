import { z } from "zod";
import { IdempotencyKeySchema } from "./api";

export const PlacementCategorySchema = z.enum([
  "literasi_baca",
  "numerik",
  "soal_cerita",
]);
export type PlacementCategory = z.infer<typeof PlacementCategorySchema>;

export const PlacementDifficultySchema = z.enum(["mudah", "sedang", "sulit"]);
export type PlacementDifficulty = z.infer<typeof PlacementDifficultySchema>;

export const PlacementOptionKeySchema = z.enum(["A", "B", "C", "D"]);
export type PlacementOptionKey = z.infer<typeof PlacementOptionKeySchema>;

export const PlacementReadinessSchema = z.enum([
  "mahir",
  "cakap",
  "perlu_pendampingan",
]);
export type PlacementReadiness = z.infer<typeof PlacementReadinessSchema>;

export const PlacementStrategySchema = z.enum(["heterogen", "klaster"]);
export type PlacementStrategy = z.infer<typeof PlacementStrategySchema>;

export const PlacementOptionSchema = z.object({
  key: PlacementOptionKeySchema,
  text: z.string().trim().min(1).max(300),
});
export type PlacementOption = z.infer<typeof PlacementOptionSchema>;

export const PlacementQuestionSchema = z.object({
  id: z.string().uuid(),
  questionNumber: z.number().int().min(1).max(200),
  category: PlacementCategorySchema,
  passageText: z.string().max(2500).default(""),
  questionText: z.string().trim().min(5).max(1000),
  options: z.array(PlacementOptionSchema).length(4),
  correctOption: PlacementOptionKeySchema,
  difficulty: PlacementDifficultySchema.default("sedang"),
  isActive: z.boolean().default(true),
});
export type PlacementQuestion = z.infer<typeof PlacementQuestionSchema>;

export const PlacementQuestionUpsertSchema = PlacementQuestionSchema.extend({
  id: z.string().uuid().optional(),
});
export type PlacementQuestionUpsert = z.infer<typeof PlacementQuestionUpsertSchema>;

export const PlacementPublicQuestionSchema = PlacementQuestionSchema.omit({
  correctOption: true,
});
export type PlacementPublicQuestion = z.infer<typeof PlacementPublicQuestionSchema>;

export const PlacementScreeningSchema = z.object({
  readingFluency: z.enum(["lancar", "cukup_lancar", "perlu_bantuan"]),
  studyHabit: z.enum(["rutin_harian", "kadang_kadang", "belum_teratur"]),
  homeSupport: z.enum(["didampingi_ortu", "mandiri", "terbatas"]),
  interestNote: z.string().max(200).default(""),
});
export type PlacementScreening = z.infer<typeof PlacementScreeningSchema>;

export const PlacementSubmitSchema = z.object({
  accessCode: z.string().trim().max(40).optional(),
  academicYear: z.string().min(4).max(20),
  registrationNo: z.string().trim().min(2).max(50),
  fullName: z.string().trim().min(2).max(150),
  gender: z.enum(["L", "P"]),
  originSchool: z.string().trim().min(2).max(150),
  answers: z.record(z.string(), PlacementOptionKeySchema),
  screening: PlacementScreeningSchema,
  idempotencyKey: IdempotencyKeySchema,
});
export type PlacementSubmitInput = z.infer<typeof PlacementSubmitSchema>;

export const PlacementSubmissionSchema = z.object({
  id: z.string().uuid(),
  academicYear: z.string(),
  registrationNo: z.string(),
  fullName: z.string(),
  gender: z.enum(["L", "P"]),
  originSchool: z.string(),
  literasiScore: z.number().min(0).max(100),
  numerikScore: z.number().min(0).max(100),
  soalCeritaScore: z.number().min(0).max(100),
  totalScore: z.number().min(0).max(100),
  correctCount: z.number().int().min(0),
  totalQuestions: z.number().int().min(0),
  readinessLevel: PlacementReadinessSchema,
  screening: PlacementScreeningSchema,
  assignedClassName: z.string().nullable(),
  counselorNote: z.string().nullable(),
  submittedAt: z.string(),
});
export type PlacementSubmission = z.infer<typeof PlacementSubmissionSchema>;

export const PlacementSettingsSchema = z.object({
  isOpen: z.boolean().default(true),
  accessCode: z.string().trim().max(40).default("PPDB2026"),
  durationMinutes: z.number().int().min(10).max(120).default(30),
  academicYear: z.string().min(4).max(20).default("2026/2027"),
  targetClassCount: z.number().int().min(2).max(12).default(8),
  strategy: PlacementStrategySchema.default("heterogen"),
});
export type PlacementSettings = z.infer<typeof PlacementSettingsSchema>;

export interface PlacementClassSummary {
  className: string;
  totalStudents: number;
  maleCount: number;
  femaleCount: number;
  avgLiterasi: number;
  avgNumerik: number;
  avgSoalCerita: number;
  avgTotal: number;
  mahirCount: number;
  cakapCount: number;
  pendampinganCount: number;
  originSchoolCount: number;
}
