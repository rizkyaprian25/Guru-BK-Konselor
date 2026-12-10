import { z } from "zod";
import { IdempotencyKeySchema } from "./api";
import { NetriIdSchema } from "./netri";

// Tipe 4 Instrumen Pendukung SMP
export const SupportInstrumentTypeSchema = z.enum([
  "riasec",
  "vak",
  "multiple_intelligence",
  "personality",
]);
export type SupportInstrumentType = z.infer<typeof SupportInstrumentTypeSchema>;

export interface SupportQuestionItem {
  itemNumber: number;
  dimension: string;
  statementText: string;
}

export const SupportAssessmentSubmitSchema = z.object({
  studentId: NetriIdSchema,
  classId: NetriIdSchema,
  instrumentType: SupportInstrumentTypeSchema,
  academicYear: z.string().min(4),
  // Nilai 1 (Tidak Sesuai) .. 4 (Sangat Sesuai) atau boolean 0/1 yang dinormalisasi ke 1..4
  answers: z.record(z.string(), z.number().int().min(1).max(4)),
  idempotencyKey: IdempotencyKeySchema,
});

export type SupportAssessmentSubmitInput = z.infer<typeof SupportAssessmentSubmitSchema>;

export interface SupportAssessmentResult {
  instrumentType: SupportInstrumentType;
  dominantCode: string;
  dominantLabel: string;
  secondaryLabel?: string;
  scoresByDimension: Array<{ key: string; label: string; score: number; percentage: number }>;
  smpRecommendation: string;
}

// Skema Sosiometri Kelas SMP
export const SociometrySubmitSchema = z.object({
  studentId: NetriIdSchema,
  classId: NetriIdSchema,
  academicYear: z.string().min(4),
  positivePeerIds: z.array(NetriIdSchema).min(1).max(3),
  negativePeerIds: z.array(NetriIdSchema).max(2).default([]),
  positiveReason: z.string().trim().max(500).optional(),
  negativeReason: z.string().trim().max(500).optional(),
  idempotencyKey: IdempotencyKeySchema,
});

export type SociometrySubmitInput = z.infer<typeof SociometrySubmitSchema>;

// Skema Penilaian Layanan BK Multi-Peran (Siswa, Orang Tua, Kepala/Guru)
export const EvaluationRoleSchema = z.enum(["siswa", "orang_tua", "kepala_guru"]);
export type EvaluationRole = z.infer<typeof EvaluationRoleSchema>;

export const ServiceEvaluationSubmitSchema = z.object({
  role: EvaluationRoleSchema,
  academicYear: z.string().min(4),
  respondentLabel: z.string().trim().min(2).max(160),
  scores: z.record(z.string(), z.number().int().min(1).max(4)),
  commentText: z.string().trim().max(1000).optional(),
  idempotencyKey: IdempotencyKeySchema,
});

export type ServiceEvaluationSubmitInput = z.infer<typeof ServiceEvaluationSubmitSchema>;

// Skema Dokumen Layanan Terpadu (28 Modul Pusat Dokumen RPL)
export const ServiceDocumentCategorySchema = z.enum(["rpl", "responsif", "kinerja"]);
export type ServiceDocumentCategory = z.infer<typeof ServiceDocumentCategorySchema>;

export const ServiceDocumentCreateSchema = z.object({
  moduleSlug: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(200),
  targetSubject: z.string().trim().min(2).max(180),
  documentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fields: z.record(z.string(), z.string().max(3000)),
  confidentialNotes: z.string().trim().max(3000).optional(),
  idempotencyKey: IdempotencyKeySchema,
});

export type ServiceDocumentCreateInput = z.infer<typeof ServiceDocumentCreateSchema>;

export interface SmpDocumentFieldDef {
  key: string;
  label: string;
  type: "text" | "textarea";
  placeholder: string;
  defaultValue?: string;
}

export interface SmpDocumentModuleDefinition {
  slug: string;
  title: string;
  category: ServiceDocumentCategory;
  dedicatedRoute?: string;
  subtitle: string;
  fields: SmpDocumentFieldDef[];
}
