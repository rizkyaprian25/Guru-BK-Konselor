import { z } from "zod";
import { IdempotencyKeySchema } from "./api";
import { GradeLevelSchema, NetriIdSchema } from "./netri";

// 3 Pilihan format kurikulum RPL sesuai spesifikasi yang disepakati
export const RplApproachSchema = z.enum(["POPBK", "DL", "KBC"]);
export type RplApproach = z.infer<typeof RplApproachSchema>;

export const ProgramBkDocumentSchema = z.object({
  id: z.string().uuid(),
  netriSchoolId: NetriIdSchema,
  academicYear: z.string().min(4),
  semester: z.enum(["GANJIL", "GENAP"]),
  visionMissionHtml: z.string(),
  needDescriptionHtml: z.string(),
  customSections: z.record(z.string(), z.string()).default({}),
  updatedAt: z.string(),
});

export type ProgramBkDocument = z.infer<typeof ProgramBkDocumentSchema>;

export const ProtaProsemEntrySchema = z.object({
  id: z.string().uuid(),
  academicYear: z.string().min(4),
  semester: z.enum(["GANJIL", "GENAP"]),
  gradeLevel: GradeLevelSchema,
  sortOrder: z.number().int().min(1),
  developmentalAspect: z.string().min(2).max(200),
  serviceTopic: z.string().min(2).max(200),
  serviceType: z.string().min(2).max(80).default("Layanan Klasikal"),
  // Peta bulan Jul..Jun -> nilai minggu/tanda misal { "Jul": "1", "Ags": "2" }
  monthSchedule: z.record(z.string(), z.string().max(12)),
});

export type ProtaProsemEntry = z.infer<typeof ProtaProsemEntrySchema>;

export const RplDocumentSchema = z.object({
  id: z.string().uuid(),
  netriSchoolId: NetriIdSchema,
  netriClassId: NetriIdSchema,
  approach: RplApproachSchema,
  topicTitle: z.string().min(2).max(200),
  alurCapaian: z.string().max(400),
  contentHtml: z.string(),
  updatedAt: z.string(),
});

export type RplDocument = z.infer<typeof RplDocumentSchema>;

export const ClassicalEvaluationSubmitSchema = z.object({
  rplDocumentId: z.string().uuid(),
  studentId: NetriIdSchema,
  answers: z.object({
    pemahamanMateri: z.enum(["Tidak Setuju", "Cukup Setuju", "Sangat Setuju"]),
    pengetahuanInformasi: z.enum(["Tidak Setuju", "Cukup Setuju", "Sangat Setuju"]),
    kesadaranSikap: z.enum(["Tidak Setuju", "Cukup Setuju", "Sangat Setuju"]),
    komitmenPerbaikan: z.enum(["Tidak Setuju", "Cukup Setuju", "Sangat Setuju"]),
  }),
  idempotencyKey: IdempotencyKeySchema,
});

export type ClassicalEvaluationSubmit = z.infer<typeof ClassicalEvaluationSubmitSchema>;
