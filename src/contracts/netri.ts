import { z } from "zod";

export const GradeLevelSchema = z.enum(["VII", "VIII", "IX"]);
export type GradeLevel = z.infer<typeof GradeLevelSchema>;

export const GenderSchema = z.enum(["L", "P"]);
export type Gender = z.infer<typeof GenderSchema>;

export const NetriIdSchema = z.string().trim().min(1).max(120);

// Kontrak data sekolah dari Adapter View Netri SMS (read-only)
export const NetriSchoolSchema = z.object({
  id: NetriIdSchema,
  npsn: z.string().min(4).max(16),
  name: z.string().min(2),
  level: z.string().default("SMP"),
  districtCity: z.string().min(2),
  address: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  website: z.string().nullable(),
  principalName: z.string().nullable(),
  principalNip: z.string().nullable(),
  activeAcademicYear: z.string().min(4),
  activeSemester: z.enum(["GANJIL", "GENAP"]),
});

export type NetriSchool = z.infer<typeof NetriSchoolSchema>;

// Kontrak data rombel/kelas dari Adapter View Netri SMS
export const NetriClassSchema = z.object({
  id: NetriIdSchema,
  schoolId: NetriIdSchema,
  name: z.string().min(1),
  gradeLevel: GradeLevelSchema,
  academicYear: z.string().min(4),
  homeroomTeacherId: z.string().nullable().optional(),
  homeroomTeacherName: z.string().nullable(),
  studentCount: z.number().int().min(0).default(0),
});

export type NetriClass = z.infer<typeof NetriClassSchema>;

// Kontrak daftar guru & pimpinan aktif dari Netri SMS (untuk penugasan Wali Kelas akurat)
export const NetriTeacherSchema = z.object({
  id: NetriIdSchema,
  username: z.string(),
  fullName: z.string(),
  nip: z.string().nullable(),
  role: z.string(),
});

export type NetriTeacher = z.infer<typeof NetriTeacherSchema>;

// Kontrak data master siswa dari Netri SMS (tanpa duplikasi ke tabel BK)
export const NetriStudentSchema = z.object({
  id: NetriIdSchema,
  schoolId: NetriIdSchema,
  classId: NetriIdSchema,
  className: z.string().min(1),
  gradeLevel: GradeLevelSchema,
  nis: z.string().nullable(),
  nisn: z.string().min(1).max(20),
  fullName: z.string().min(2),
  gender: GenderSchema,
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal lahir wajib YYYY-MM-DD")
    .nullable(),
  birthPlace: z.string().nullable(),
  religion: z.string().nullable(),
  address: z.string().nullable(),
  parentName: z.string().nullable(),
  parentPhone: z.string().nullable(),
  photoUrl: z.string().nullable(),
  isActive: z.boolean().default(true),
});

export type NetriStudent = z.infer<typeof NetriStudentSchema>;

// Kontrak Radar Deteksi Dini dari Netri SMS (alfa >= 3 atau terlambat >= 5)
export const NetriAttendanceAlertSchema = z.object({
  studentId: NetriIdSchema,
  schoolId: NetriIdSchema,
  classId: NetriIdSchema,
  fullName: z.string(),
  className: z.string(),
  gradeLevel: GradeLevelSchema,
  academicYear: z.string(),
  alfaCount: z.number().int().min(0),
  lateCount: z.number().int().min(0),
  lastIncidentDate: z.string().nullable(),
});

export type NetriAttendanceAlert = z.infer<typeof NetriAttendanceAlertSchema>;

// Payload verifikasi siswa di Portal Siswa (/akses-siswa): pakai Kelas + NIS/NISN (atau Tanggal Lahir bila diisi)
export const StudentVerifyInputSchema = z
  .object({
    nisn: z
      .string()
      .trim()
      .regex(/^\d{4,20}$/, "NIS/NISN harus berupa 4–20 digit angka."),
    classId: NetriIdSchema.optional(),
    tanggalLahir: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir wajib berformat YYYY-MM-DD.")
      .optional(),
    sessionCode: z.string().trim().max(16).optional(),
  })
  .refine((val) => Boolean(val.classId || val.tanggalLahir), {
    message: "Pilih kelas Anda atau masukkan tanggal lahir untuk verifikasi.",
    path: ["classId"],
  });

export type StudentVerifyInput = z.infer<typeof StudentVerifyInputSchema>;

// Identitas sesi siswa tersanitasi yang aman dikirim ke browser
export const VerifiedStudentSessionSchema = z.object({
  studentId: NetriIdSchema,
  schoolId: NetriIdSchema,
  classId: NetriIdSchema,
  fullName: z.string(),
  className: z.string(),
  gradeLevel: GradeLevelSchema,
  nisnMasked: z.string(),
});

export type VerifiedStudentSession = z.infer<typeof VerifiedStudentSessionSchema>;
