import { z } from "zod";
import { IdempotencyKeySchema } from "./api";
import { NetriIdSchema } from "./netri";

export const CounselingServiceKindSchema = z.enum([
  "konseling_individu",
  "konseling_kelompok",
  "konsultasi",
  "lainnya",
]);
export type CounselingServiceKind = z.infer<typeof CounselingServiceKindSchema>;

export const CounselingRequestStatusSchema = z.enum([
  "menunggu",
  "diterima",
  "dijadwal_ulang",
  "selesai",
  "dibatalkan",
]);
export type CounselingRequestStatus = z.infer<typeof CounselingRequestStatusSchema>;

export const CounselingRequestCreateSchema = z.object({
  studentId: NetriIdSchema,
  classId: NetriIdSchema,
  requestedDatetime: z.string().datetime(),
  serviceKind: CounselingServiceKindSchema,
  location: z.string().trim().min(2).max(80).default("Ruang BK"),
  studentNote: z.string().trim().min(3).max(1500),
  idempotencyKey: IdempotencyKeySchema,
});

export type CounselingRequestCreate = z.infer<typeof CounselingRequestCreateSchema>;

export const DailyJournalCreateSchema = z.object({
  academicYear: z.string().min(4),
  semester: z.enum(["GANJIL", "GENAP"]),
  activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetSubject: z.string().trim().min(2).max(180),
  serviceActivity: z.string().trim().min(2).max(120),
  descriptionText: z.string().trim().min(3).max(2000),
  achievedOutcome: z.string().trim().min(3).max(1000),
  idempotencyKey: IdempotencyKeySchema,
});

export type DailyJournalCreate = z.infer<typeof DailyJournalCreateSchema>;

// Tingkat eskalasi pembinaan siswa SMP NON-POIN (sesuai kesepakatan sekolah)
export const EscalationLevelSchema = z.enum([
  "pembinaan_lisan",
  "surat_perjanjian",
  "sp1",
  "sp2",
  "sp3",
]);
export type EscalationLevel = z.infer<typeof EscalationLevelSchema>;

export const CaseRecordCreateSchema = z.object({
  studentId: NetriIdSchema,
  classId: NetriIdSchema,
  incidentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  caseCategory: z.string().trim().min(2).max(80),
  chronology: z.string().trim().min(5).max(3000),
  escalationLevel: EscalationLevelSchema.default("pembinaan_lisan"),
  idempotencyKey: IdempotencyKeySchema,
});

export type CaseRecordCreate = z.infer<typeof CaseRecordCreateSchema>;

export const WarningLetterTypeSchema = z.enum([
  "surat_perjanjian",
  "sp1",
  "sp2",
  "sp3",
  "panggilan_ortu",
]);
export type WarningLetterType = z.infer<typeof WarningLetterTypeSchema>;

export const WarningLetterCreateSchema = z.object({
  caseRecordId: z.string().uuid(),
  studentId: NetriIdSchema,
  letterType: WarningLetterTypeSchema,
  issuedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  appointmentDatetime: z.string().datetime().optional(),
  appointmentLocation: z.string().trim().max(160).optional(),
  parentName: z.string().trim().max(160).optional(),
  parentAddress: z.string().trim().max(400).optional(),
  reasonSummary: z.string().trim().min(5).max(1500),
  idempotencyKey: IdempotencyKeySchema,
});

export type WarningLetterCreate = z.infer<typeof WarningLetterCreateSchema>;
