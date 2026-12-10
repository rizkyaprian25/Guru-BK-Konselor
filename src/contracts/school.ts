import { z } from "zod";
import { NetriIdSchema } from "./netri";

export const PaperSizeSchema = z.enum(["A4", "F4"]);
export type PaperSize = z.infer<typeof PaperSizeSchema>;

// Pengaturan tata letak dokumen & kop surat (tanpa menyimpan file PDF di storage)
export const DocumentPrintSettingsSchema = z.object({
  paperSize: PaperSizeSchema.default("A4"),
  tableCellPaddingPx: z.number().int().min(2).max(20).default(8),
  lineHeight: z.number().min(1.0).max(2.2).default(1.4),
  printDateOverride: z.string().optional(),
  hideWatermark: z.boolean().default(true),
});

export type DocumentPrintSettings = z.infer<typeof DocumentPrintSettingsSchema>;

// Batas maksimum 80 KB (sekitar ~110 KB string base64 Data URI) agar kuota Supabase tetap aman
export const LogoDataUriSchema = z
  .string()
  .max(115000, "Ukuran logo maksimal 80 KB setelah kompresi WebP.")
  .refine(
    (val) =>
      val.startsWith("data:image/webp;base64,") ||
      val.startsWith("data:image/png;base64,") ||
      val.startsWith("/logos/") ||
      val.startsWith("https://"),
    "Format logo harus berupa WebP/PNG base64 terkompresi, path /logos/, atau URL HTTPS yang valid."
  )
  .nullable();

export const SchoolBkProfileSchema = z.object({
  netriSchoolId: NetriIdSchema,
  agencyHeaderLine1: z.string().min(2).max(200),
  agencyHeaderLine2: z.string().min(2).max(200),
  principalTitleLabel: z.string().min(2).max(80).default("Kepala Sekolah"),
  agencyLogoDataUri: LogoDataUriSchema,
  schoolLogoDataUri: LogoDataUriSchema,
  printSettings: DocumentPrintSettingsSchema,
});

export type SchoolBkProfile = z.infer<typeof SchoolBkProfileSchema>;

export const CounselorRoleSchema = z.enum([
  "guru_bk",
  "koordinator_bk",
  "kepala_sekolah",
]);
export type CounselorRole = z.infer<typeof CounselorRoleSchema>;

export const CounselorEducationSchema = z.object({
  degree: z.string().min(1).max(20),
  discipline: z.string().min(2).max(120),
});

export const CounselorProfileSchema = z.object({
  id: z.string().uuid(),
  netriSchoolId: NetriIdSchema,
  fullNameWithTitle: z.string().min(2).max(180),
  signatureRoleLabel: z.string().min(2).max(80).default("Guru BK"),
  schoolPosition: z.string().min(2).max(80).default("Guru BK"),
  idType: z.string().min(2).max(20).default("NIP"),
  idNumber: z.string().max(50).nullable(),
  careerYears: z.number().int().min(0).max(60),
  role: CounselorRoleSchema.default("guru_bk"),
  educationHistory: z.array(CounselorEducationSchema).default([]),
});

export type CounselorProfile = z.infer<typeof CounselorProfileSchema>;
