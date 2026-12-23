import { randomUUID } from "node:crypto";
import {
  AssessmentTargetGrade,
  BkDomain,
  CaseRecordCreate,
  CounselingRequestCreate,
  CounselingRequestStatus,
  CounselingServiceKind,
  CounselorProfile,
  DailyJournalCreate,
  EscalationLevel,
  ImuPdAnalysisResult,
  ImuPdItem,
  ImuPdSubmitInput,
  NetriStudent,
  PlacementQuestion,
  PlacementQuestionUpsert,
  PlacementSettings,
  PlacementSubmission,
  PlacementSubmitInput,
  ProgramBkDocument,
  ProtaProsemEntry,
  RplApproach,
  RplDocument,
  SchoolBkProfile,
  UrgencyLevel,
  WarningLetterCreate,
  WarningLetterType,
} from "@/contracts";
import {
  MOCK_IMUPD_SMP_ITEMS,
  MOCK_NETRI_CLASSES,
  MOCK_NETRI_SCHOOL,
  MOCK_NETRI_STUDENTS,
  MOCK_NETRI_TEACHERS,
  MOCK_SCHOOL_ID,
} from "./mock-netri-seed";
import {
  getActiveNetriSchool,
  getBkSupabaseClient,
  getStudentByIdFromSupabase,
  getStudentsMapByIdsFromSupabase,
  isSupabaseMode,
  listNetriClassesFromSupabase,
  listNetriTeachersFromSupabase,
} from "./supabase-admin";
import { EntityNotFoundError } from "@/core/api/response";
import { calculateImuPdProfile } from "@/core/domain/imupd-scoring";
import { generateLetterNumber, getNextEscalationLevel } from "@/core/domain/escalation-sp";
import { SKKPD_ITEMS_BY_GRADE, type TargetGrade } from "@/core/domain/skkpd-curriculum";
import { STARTER_PLACEMENT_QUESTIONS } from "@/core/domain/placement-questions-seed";
import {
  computePlacementClassSummaries,
  generateClassNames,
  scorePlacementSubmission,
} from "@/core/domain/placement-engine";
import { decryptSensitiveText, encryptSensitiveText } from "@/core/security/crypto";

// Kunci fallback khusus mode development mock agar tidak gagal saat .env lokal belum dibuat
const DEV_MOCK_HEX_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function getRuntimeEncryptionKey(): string {
  const envKey = process.env.BK_ENCRYPTION_KEY;
  if (envKey && /^[0-9a-fA-F]{64}$/.test(envKey.trim())) {
    return envKey.trim();
  }
  if (isSupabaseMode()) {
    throw new Error("BK_ENCRYPTION_KEY (64 hex) wajib diisi saat BK_DATA_MODE=supabase.");
  }
  return DEV_MOCK_HEX_KEY;
}

export interface StoredImuPdResponse {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  gradeLevel: "VII" | "VIII" | "IX";
  academicYear: string;
  answers: Record<string, 1 | 2 | 3 | 4>;
  analysis: ImuPdAnalysisResult;
  freeTextConcernEnc: string | null;
  idempotencyKey: string;
  submittedAt: string;
}

export interface DecryptedImuPdResponse {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  gradeLevel: "VII" | "VIII" | "IX";
  academicYear: string;
  answers: Record<string, 1 | 2 | 3 | 4>;
  analysis: ImuPdAnalysisResult;
  freeTextConcern: string;
  submittedAt: string;
}

export interface StoredCounselingRequest {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  requestedDatetime: string;
  serviceKind: CounselingRequestCreate["serviceKind"];
  location: string;
  studentNoteEnc: string;
  status: CounselingRequestStatus;
  counselorReply: string | null;
  idempotencyKey: string;
  createdAt: string;
}

export interface DecryptedCounselingRequest {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  requestedDatetime: string;
  serviceKind: CounselingRequestCreate["serviceKind"];
  location: string;
  studentNote: string;
  status: CounselingRequestStatus;
  counselorReply: string | null;
  createdAt: string;
}

export interface StoredDailyJournal {
  id: string;
  academicYear: string;
  semester: "GANJIL" | "GENAP";
  activityDate: string;
  targetSubject: string;
  serviceActivity: string;
  descriptionText: string;
  achievedOutcome: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface StoredCaseRecord {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  incidentDate: string;
  caseCategory: string;
  chronologyEnc: string;
  escalationLevel: EscalationLevel;
  followUpStatus: "aktif" | "dipantau" | "selesai";
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedCaseRecord {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  incidentDate: string;
  caseCategory: string;
  chronology: string;
  escalationLevel: EscalationLevel;
  followUpStatus: "aktif" | "dipantau" | "selesai";
  createdAt: string;
  updatedAt: string;
}

export interface StoredWarningLetter {
  id: string;
  caseRecordId: string;
  studentId: string;
  studentName: string;
  studentNis: string | null;
  className: string;
  parentName: string | null;
  parentAddress: string | null;
  letterType: WarningLetterType;
  letterNumber: string;
  issuedDate: string;
  appointmentDatetime: string | null;
  appointmentLocation: string | null;
  reasonSummary: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface StudentBkExtensionUpdate {
  studentId: string;
  nisn?: string | null;
  birthDate?: string | null;
  birthPlace?: string | null;
  religion?: string | null;
  address?: string | null;
  parentName?: string | null;
}

interface BkMemoryState {
  schoolProfile: SchoolBkProfile;
  counselorProfile: CounselorProfile;
  imuPdItems: ImuPdItem[];
  imuPdItemsByGrade: Record<TargetGrade, ImuPdItem[]>;
  imuPdResponses: StoredImuPdResponse[];
  counselingRequests: StoredCounselingRequest[];
  dailyJournals: StoredDailyJournal[];
  caseRecords: StoredCaseRecord[];
  warningLetters: StoredWarningLetter[];
  programBk: ProgramBkDocument;
  protaEntries: ProtaProsemEntry[];
  rplDocuments: RplDocument[];
  placementQuestions: PlacementQuestion[];
  placementSubmissions: PlacementSubmission[];
  placementSettings: PlacementSettings;
}

const DEFAULT_PLACEMENT_SETTINGS: PlacementSettings = {
  isOpen: true,
  accessCode: "PPDB2026",
  durationMinutes: 30,
  academicYear: "2026/2027",
  targetClassCount: 8,
  strategy: "heterogen",
};

const SKKPD_INSTRUMENT_IDS: Record<TargetGrade, string> = {
  VII: "33333333-3333-4333-8333-333333333707",
  VIII: "33333333-3333-4333-8333-333333333808",
  IX: "33333333-3333-4333-8333-333333333909",
};

function buildMockSkkpdByGrade(): Record<TargetGrade, ImuPdItem[]> {
  const mk = (g: TargetGrade): ImuPdItem[] =>
    SKKPD_ITEMS_BY_GRADE[g].map((it) => ({
      id: `33333333-3333-4333-8333-${g === "VII" ? "7" : g === "VIII" ? "8" : "9"}${String(it.itemNumber).padStart(11, "0")}`,
      itemNumber: it.itemNumber,
      domain: it.domain,
      statementText: it.statementText,
      alurCapaian: it.alurCapaian,
      materiLayanan: it.materiLayanan,
      aspekPerkembangan: it.aspekPerkembangan,
      tataranInternalisasi: it.tataranInternalisasi,
      targetGrade: g,
      isActive: true,
    }));
  return { VII: mk("VII"), VIII: mk("VIII"), IX: mk("IX") };
}

function findStudentOrThrowMock(studentId: string): NetriStudent {
  const found = MOCK_NETRI_STUDENTS.find((s) => s.id === studentId);
  if (!found) {
    throw new Error("Data siswa tidak ditemukan di daftar sekolah aktif.");
  }
  return found;
}

function buildInitialRplHtml(
  approach: RplApproach,
  topicTitle: string,
  alurCapaian: string
): string {
  const modeLabel =
    approach === "POPBK"
      ? "POPBK Kurikulum Merdeka"
      : approach === "DL"
        ? "Deep Learning (Pembelajaran Mendalam)"
        : "Kurikulum Berbasis Cinta (KBC)";

  return `
<h3>Identitas Layanan (${modeLabel})</h3>
<p><strong>Topik Layanan:</strong> ${topicTitle}</p>
<p><strong>Capaian Layanan:</strong> ${alurCapaian}</p>
<p><strong>Sasaran / Komponen:</strong> Siswa SMP Kelas VII–IX / Layanan Dasar Klasikal (1 x 45 Menit)</p>

<h3>Langkah Kegiatan</h3>
<ul>
  <li><strong>Tahap Awal:</strong> Salam, doa bersama, presensi hangat, apersepsi, serta kontrak kesepakatan kelas yang aman dan saling menghargai.</li>
  <li><strong>Tahap Inti (${modeLabel}):</strong> Eksplorasi kasus kontekstual remaja SMP, diskusi kelompok terarah, refleksi pengalaman pribadi, dan penyusunan rencana aksi sederhana.</li>
  <li><strong>Tahap Penutup:</strong> Siswa menyimpulkan nilai utama materi, mengisi evaluasi proses singkat, dan penguatan motivasi dari Guru BK.</li>
</ul>

<h3>Evaluasi Proses &amp; Hasil</h3>
<p>Guru BK mengamati keaktifan, pemahaman materi, kesadaran perubahan perilaku, serta komitmen tindak lanjut peserta didik.</p>
`.trim();
}

function buildDefaultProgramBk(
  schoolId: string,
  schoolName: string,
  academicYear: string,
  semester: "GANJIL" | "GENAP"
): ProgramBkDocument {
  return {
    id: "c0000000-0000-4000-8000-000000000001",
    netriSchoolId: schoolId,
    academicYear,
    semester,
    visionMissionHtml: `Visi ${schoolName}\nMewujudkan peserta didik yang berkarakter mulia, cerdas, terampil, dan berdaya saing.\n\nVisi Bimbingan dan Konseling\nMendampingi setiap peserta didik mencapai kemandirian pribadi, sosial, belajar, dan perencanaan karir secara optimal.`,
    needDescriptionHtml: `Penyusunan Program Bimbingan dan Konseling Tahun Pelajaran ${academicYear} didasarkan pada hasil asesmen kebutuhan peserta didik (IMU-PD) serta pantauan kehadiran dari sistem Netri. Prioritas utama semester ini meliputi adaptasi siswa baru kelas VII, pengendalian emosi, manajemen jadwal belajar, dan eksplorasi pilihan SMA/SMK/MA bagi kelas IX.`,
    customSections: {
      dasarHukum:
        "Permendikbud No. 111 Tahun 2014 tentang Bimbingan dan Konseling pada Pendidikan Dasar dan Pendidikan Menengah.",
      komponenLayanan:
        "Layanan Dasar, Layanan Peminatan dan Perencanaan Individual, Layanan Responsif, serta Dukungan Sistem.",
    },
    updatedAt: new Date().toISOString(),
  };
}

function createInitialState(): BkMemoryState {
  const encKey = getRuntimeEncryptionKey();
  const items: ImuPdItem[] = [...MOCK_IMUPD_SMP_ITEMS];

  const seedAnswers1: Record<string, 1 | 2 | 3 | 4> = {
    "1": 4,
    "2": 4,
    "3": 3,
    "4": 2,
    "5": 4,
    "6": 4,
    "7": 3,
    "8": 3,
  };
  const seedAnswers2: Record<string, 1 | 2 | 3 | 4> = {
    "1": 2,
    "2": 3,
    "3": 3,
    "4": 1,
    "5": 2,
    "6": 3,
    "7": 2,
    "8": 4,
  };

  const s1 = MOCK_NETRI_STUDENTS[0];
  const s5 = MOCK_NETRI_STUDENTS[4];

  const responses: StoredImuPdResponse[] = [
    {
      id: "70000000-0000-4000-8000-000000000001",
      studentId: s1.id,
      studentName: s1.fullName,
      classId: s1.classId,
      className: s1.className,
      gradeLevel: s1.gradeLevel,
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      answers: seedAnswers1,
      analysis: calculateImuPdProfile(items, seedAnswers1),
      freeTextConcernEnc: encryptSensitiveText(
        "Saya masih kesulitan membagi waktu belajar di rumah dan sering grogi berbicara di kelas baru.",
        encKey
      ),
      idempotencyKey: "71000000-0000-4000-8000-000000000001",
      submittedAt: "2026-08-15T08:15:00.000Z",
    },
    {
      id: "70000000-0000-4000-8000-000000000002",
      studentId: s5.id,
      studentName: s5.fullName,
      classId: s5.classId,
      className: s5.className,
      gradeLevel: s5.gradeLevel,
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      answers: seedAnswers2,
      analysis: calculateImuPdProfile(items, seedAnswers2),
      freeTextConcernEnc: encryptSensitiveText(
        "Masih bingung memilih antara masuk SMA atau SMK jurusan teknik setelah lulus nanti.",
        encKey
      ),
      idempotencyKey: "71000000-0000-4000-8000-000000000002",
      submittedAt: "2026-08-16T09:20:00.000Z",
    },
  ];

  const requests: StoredCounselingRequest[] = [
    {
      id: "80000000-0000-4000-8000-000000000001",
      studentId: s1.id,
      studentName: s1.fullName,
      classId: s1.classId,
      className: s1.className,
      requestedDatetime: "2026-08-26T09:00:00.000Z",
      serviceKind: "konseling_individu",
      location: "Ruang BK",
      studentNoteEnc: encryptSensitiveText(
        "Ibu, saya ingin konsultasi tentang kesulitan konsentrasi belajar dan sering terlambat masuk pagi.",
        encKey
      ),
      status: "menunggu",
      counselorReply: null,
      idempotencyKey: "81000000-0000-4000-8000-000000000001",
      createdAt: "2026-08-24T13:10:00.000Z",
    },
    {
      id: "80000000-0000-4000-8000-000000000002",
      studentId: s5.id,
      studentName: s5.fullName,
      classId: s5.classId,
      className: s5.className,
      requestedDatetime: "2026-08-27T10:30:00.000Z",
      serviceKind: "konsultasi",
      location: "Ruang BK",
      studentNoteEnc: encryptSensitiveText(
        "Mohon arahan pemilihan jurusan SMA/SMK kelas IX bersama orang tua saya.",
        encKey
      ),
      status: "diterima",
      counselorReply: "Jadwal disetujui, silakan hadir saat jam istirahat kedua.",
      idempotencyKey: "81000000-0000-4000-8000-000000000002",
      createdAt: "2026-08-23T10:05:00.000Z",
    },
  ];

  const journals: StoredDailyJournal[] = [
    {
      id: "90000000-0000-4000-8000-000000000001",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      semester: MOCK_NETRI_SCHOOL.activeSemester,
      activityDate: "2026-08-18",
      targetSubject: "Kelas VII-A",
      serviceActivity: "Layanan Klasikal",
      descriptionText:
        "Memberikan layanan bimbingan klasikal topik Beradaptasi di Sekolah Baru dan pengisian asesmen IMU-PD awal.",
      achievedOutcome:
        "Peserta didik memahami tata tertib sekolah dan mampu mengenali tantangan adaptasi awal di SMP.",
      idempotencyKey: "91000000-0000-4000-8000-000000000001",
      createdAt: "2026-08-18T11:30:00.000Z",
    },
    {
      id: "90000000-0000-4000-8000-000000000002",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      semester: MOCK_NETRI_SCHOOL.activeSemester,
      activityDate: "2026-08-20",
      targetSubject: "Dimas Saputra (IX-A)",
      serviceActivity: "Konseling Individu & Pembinaan",
      descriptionText:
        "Tindak lanjut radar absensi Netri (4x alfa) melalui wawancara konseling individu dan kesepakatan kehadiran.",
      achievedOutcome:
        "Siswa berkomitmen hadir tepat waktu serta disiapkan surat pemberitahuan pendampingan kepada orang tua.",
      idempotencyKey: "91000000-0000-4000-8000-000000000002",
      createdAt: "2026-08-20T12:00:00.000Z",
    },
  ];

  const caseId = "a0000000-0000-4000-8000-000000000001";
  const cases: StoredCaseRecord[] = [
    {
      id: caseId,
      studentId: s5.id,
      studentName: s5.fullName,
      classId: s5.classId,
      className: s5.className,
      incidentDate: "2026-08-25",
      caseCategory: "Ketidakhadiran Tanpa Keterangan (Radar Netri)",
      chronologyEnc: encryptSensitiveText(
        "Berdasarkan pantauan absensi Netri, ananda tercatat 4 kali tidak hadir tanpa keterangan (alfa) pada bulan Agustus 2026. Sudah dilakukan pembinaan lisan dan penyusunan komitmen kehadiran bersama wali kelas.",
        encKey
      ),
      escalationLevel: "surat_perjanjian",
      followUpStatus: "dipantau",
      idempotencyKey: "a1000000-0000-4000-8000-000000000001",
      createdAt: "2026-08-25T08:00:00.000Z",
      updatedAt: "2026-08-25T08:00:00.000Z",
    },
  ];

  const letters: StoredWarningLetter[] = [
    {
      id: "b0000000-0000-4000-8000-000000000001",
      caseRecordId: caseId,
      studentId: s5.id,
      studentName: s5.fullName,
      studentNis: s5.nis,
      className: s5.className,
      parentName: s5.parentName,
      parentAddress: s5.address,
      letterType: "surat_perjanjian",
      letterNumber: generateLetterNumber("surat_perjanjian", 1, "2026-08-25"),
      issuedDate: "2026-08-25",
      appointmentDatetime: null,
      appointmentLocation: null,
      reasonSummary:
        "Komitmen perbaikan kedisiplinan kehadiran sekolah setelah tercatat 4 kali alfa di sistem absensi Netri.",
      idempotencyKey: "b1000000-0000-4000-8000-000000000001",
      createdAt: "2026-08-25T08:30:00.000Z",
    },
  ];

  const programBk = buildDefaultProgramBk(
    MOCK_SCHOOL_ID,
    MOCK_NETRI_SCHOOL.name,
    MOCK_NETRI_SCHOOL.activeAcademicYear,
    MOCK_NETRI_SCHOOL.activeSemester
  );

  const protaEntries: ProtaProsemEntry[] = items.slice(0, 6).map((item, idx) => ({
    id: `d0000000-0000-4000-8000-00000000000${idx + 1}`,
    academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
    semester: MOCK_NETRI_SCHOOL.activeSemester,
    gradeLevel: idx < 2 ? "VII" : idx < 4 ? "VIII" : "IX",
    sortOrder: idx + 1,
    developmentalAspect: item.alurCapaian,
    serviceTopic: item.materiLayanan,
    serviceType: "Layanan Klasikal",
    monthSchedule: {
      Jul: idx === 0 ? "1,2" : "",
      Ags: idx === 1 || idx === 2 ? "2" : "",
      Sep: idx === 3 ? "1" : "",
      Okt: idx === 4 ? "3" : "",
      Nov: idx === 5 ? "2" : "",
    },
  }));

  const rplDocuments: RplDocument[] = [
    {
      id: "e0000000-0000-4000-8000-000000000001",
      netriSchoolId: MOCK_SCHOOL_ID,
      netriClassId: MOCK_NETRI_CLASSES[0].id,
      approach: "POPBK",
      topicTitle: items[2].materiLayanan,
      alurCapaian: items[2].alurCapaian,
      contentHtml: buildInitialRplHtml("POPBK", items[2].materiLayanan, items[2].alurCapaian),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-4000-8000-000000000002",
      netriSchoolId: MOCK_SCHOOL_ID,
      netriClassId: MOCK_NETRI_CLASSES[1].id,
      approach: "DL",
      topicTitle: items[4].materiLayanan,
      alurCapaian: items[4].alurCapaian,
      contentHtml: buildInitialRplHtml("DL", items[4].materiLayanan, items[4].alurCapaian),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-4000-8000-000000000003",
      netriSchoolId: MOCK_SCHOOL_ID,
      netriClassId: MOCK_NETRI_CLASSES[2].id,
      approach: "KBC",
      topicTitle: items[3].materiLayanan,
      alurCapaian: items[3].alurCapaian,
      contentHtml: buildInitialRplHtml("KBC", items[3].materiLayanan, items[3].alurCapaian),
      updatedAt: new Date().toISOString(),
    },
  ];

  return {
    schoolProfile: {
      netriSchoolId: MOCK_SCHOOL_ID,
      agencyHeaderLine1: "PEMERINTAH KABUPATEN BOGOR",
      agencyHeaderLine2: "DINAS PENDIDIKAN",
      principalTitleLabel: "Kepala SMP Negeri 3 Cibungbulang",
      agencyLogoDataUri: null,
      schoolLogoDataUri: null,
      printSettings: {
        paperSize: "A4",
        tableCellPaddingPx: 8,
        lineHeight: 1.4,
        hideWatermark: true,
      },
    },
    counselorProfile: {
      id: "60000000-0000-4000-8000-000000000001",
      netriSchoolId: MOCK_SCHOOL_ID,
      fullNameWithTitle: "Nika Musrifah, S.Pd",
      signatureRoleLabel: "Guru Bimbingan dan Konseling",
      schoolPosition: "Guru Bimbingan dan Konseling",
      idType: "NIP",
      idNumber: null,
      careerYears: 5,
      role: "guru_bk",
      educationHistory: [{ degree: "S1", discipline: "Bimbingan dan Konseling" }],
    },
    imuPdItems: items,
    imuPdItemsByGrade: buildMockSkkpdByGrade(),
    imuPdResponses: responses,
    counselingRequests: requests,
    dailyJournals: journals,
    caseRecords: cases,
    warningLetters: letters,
    programBk,
    protaEntries,
    rplDocuments,
    placementQuestions: STARTER_PLACEMENT_QUESTIONS.map((q) => ({
      ...q,
      isActive: true,
    })),
    placementSubmissions: [],
    placementSettings: { ...DEFAULT_PLACEMENT_SETTINGS },
  };
}

// Simpan singleton di globalThis agar tahan HMR Next.js dev mode pada mode mock
const globalForStore = globalThis as typeof globalThis & {
  __bkMemoryState?: BkMemoryState;
};

function getState(): BkMemoryState {
  if (!globalForStore.__bkMemoryState) {
    globalForStore.__bkMemoryState = createInitialState();
  }
  return globalForStore.__bkMemoryState;
}

function normalizeAnalysisFromDb(
  rawJson: unknown,
  items: ImuPdItem[],
  answers: Record<string, 1 | 2 | 3 | 4>,
  overallPercentage: number,
  urgencyLevel: UrgencyLevel,
  recommendedService: string
): ImuPdAnalysisResult {
  if (
    rawJson &&
    typeof rawJson === "object" &&
    !Array.isArray(rawJson) &&
    "domainScores" in rawJson
  ) {
    return rawJson as ImuPdAnalysisResult;
  }
  const recalculated = calculateImuPdProfile(items, answers);
  const validServices: ReadonlyArray<ImuPdAnalysisResult["recommendedService"]> = [
    "Konseling Individu",
    "Konseling Kelompok",
    "Bimbingan Kelompok",
    "Layanan Konsultasi",
  ];
  const resolvedService = validServices.includes(
    recommendedService as ImuPdAnalysisResult["recommendedService"]
  )
    ? (recommendedService as ImuPdAnalysisResult["recommendedService"])
    : recalculated.recommendedService;

  return {
    ...recalculated,
    overallPercentage: Number(overallPercentage ?? recalculated.overallPercentage),
    urgencyLevel: urgencyLevel ?? recalculated.urgencyLevel,
    recommendedService: resolvedService,
  };
}

function safeDecrypt(ciphertext: string | null | undefined, encKey: string): string {
  if (!ciphertext) return "";
  try {
    return decryptSensitiveText(ciphertext, encKey);
  } catch {
    return "[Catatan terenkripsi tidak dapat didekripsi pada kunci saat ini]";
  }
}

async function getActiveImuPdInstrumentIdSupabase(academicYear: string): Promise<string> {
  const supabase = getBkSupabaseClient();
  const { data: candidates, error } = await supabase
    .from("assessment_instruments")
    .select("id")
    .in("code", ["IMU_PD", "IMUPD_SMP"])
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  if (error) throw error;

  if (candidates && candidates.length > 0) {
    const candidateIds = candidates.map((c) => c.id);
    const { data: itemRefs, error: itemRefErr } = await supabase
      .from("assessment_items")
      .select("instrument_id")
      .in("instrument_id", candidateIds)
      .eq("is_active", true);

    if (itemRefErr) throw itemRefErr;

    const withItems = new Set((itemRefs ?? []).map((r) => r.instrument_id));
    const populated = candidateIds.find((id) => withItems.has(id));
    return populated ?? candidateIds[0];
  }

  const school = await getActiveNetriSchool();
  const { data: created, error: insertErr } = await supabase
    .from("assessment_instruments")
    .insert({
      netri_school_id: school.id,
      code: "IMU_PD",
      title: "Instrumen Masalah Umum Peserta Didik (IMU-PD) SMP",
      target_grade: "ALL",
      academic_year: academicYear || school.activeAcademicYear,
      is_active: true,
    })
    .select("id")
    .single();

  if (insertErr) throw insertErr;
  return created.id;
}

export async function getSchoolAndCounselorSettings(): Promise<{
  schoolProfile: SchoolBkProfile;
  counselorProfile: CounselorProfile;
}> {
  if (!isSupabaseMode()) {
    const st = getState();
    return {
      schoolProfile: st.schoolProfile,
      counselorProfile: st.counselorProfile,
    };
  }

  const supabase = getBkSupabaseClient();
  const school = await getActiveNetriSchool();

  const [profileRes, counselorRes] = await Promise.all([
    supabase
      .from("school_profiles")
      .select(
        "netri_school_id, agency_header_line1, agency_header_line2, principal_title_label, agency_logo_data_uri, school_logo_data_uri, paper_size, table_cell_padding_px, line_height"
      )
      .eq("netri_school_id", school.id)
      .maybeSingle(),
    supabase
      .from("counselor_profiles")
      .select(
        "id, netri_school_id, full_name_with_title, signature_role_label, school_position, id_type, id_number, career_years, role, education_history_json"
      )
      .eq("netri_school_id", school.id)
      .eq("is_active", true)
      .order("netri_user_id", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (profileRes.error) throw profileRes.error;
  if (counselorRes.error) throw counselorRes.error;

  const sp = profileRes.data;
  const schoolProfile: SchoolBkProfile = sp
    ? {
        netriSchoolId: sp.netri_school_id,
        agencyHeaderLine1: sp.agency_header_line1,
        agencyHeaderLine2: sp.agency_header_line2,
        principalTitleLabel: sp.principal_title_label,
        agencyLogoDataUri: sp.agency_logo_data_uri,
        schoolLogoDataUri: sp.school_logo_data_uri,
        printSettings: {
          paperSize: sp.paper_size === "F4" ? "F4" : "A4",
          tableCellPaddingPx: sp.table_cell_padding_px ?? 8,
          lineHeight: Number(sp.line_height ?? 1.4),
          hideWatermark: true,
        },
      }
    : {
        netriSchoolId: school.id,
        agencyHeaderLine1: "PEMERINTAH KABUPATEN BOGOR",
        agencyHeaderLine2: "DINAS PENDIDIKAN",
        principalTitleLabel: "Kepala SMP Negeri 3 Cibungbulang",
        agencyLogoDataUri: null,
        schoolLogoDataUri: null,
        printSettings: {
          paperSize: "A4",
          tableCellPaddingPx: 8,
          lineHeight: 1.4,
          hideWatermark: true,
        },
      };

  const cp = counselorRes.data;
  const counselorProfile: CounselorProfile = cp
    ? {
        id: cp.id,
        netriSchoolId: cp.netri_school_id,
        fullNameWithTitle: cp.full_name_with_title,
        signatureRoleLabel: cp.signature_role_label,
        schoolPosition: cp.school_position,
        idType: cp.id_type,
        idNumber: cp.id_number,
        careerYears: cp.career_years ?? 1,
        role: (cp.role as CounselorProfile["role"]) ?? "guru_bk",
        educationHistory: Array.isArray(cp.education_history_json)
          ? (cp.education_history_json as CounselorProfile["educationHistory"])
          : [],
      }
    : {
        id: "60000000-0000-4000-8000-000000000001",
        netriSchoolId: school.id,
        fullNameWithTitle: "Nika Musrifah, S.Pd",
        signatureRoleLabel: "Guru Bimbingan dan Konseling",
        schoolPosition: "Guru Bimbingan dan Konseling",
        idType: "NIP",
        idNumber: null,
        careerYears: 5,
        role: "guru_bk",
        educationHistory: [{ degree: "S1", discipline: "Bimbingan dan Konseling" }],
      };

  return { schoolProfile, counselorProfile };
}

export async function updateSchoolProfile(
  nextProfile: SchoolBkProfile,
  nextCounselor?: CounselorProfile
) {
  if (!isSupabaseMode()) {
    const st = getState();
    st.schoolProfile = nextProfile;
    if (nextCounselor) {
      st.counselorProfile = nextCounselor;
    }
    return getSchoolAndCounselorSettings();
  }

  const supabase = getBkSupabaseClient();
  const { error: schoolErr } = await supabase.from("school_profiles").upsert(
    {
      netri_school_id: nextProfile.netriSchoolId,
      agency_header_line1: nextProfile.agencyHeaderLine1,
      agency_header_line2: nextProfile.agencyHeaderLine2,
      principal_title_label: nextProfile.principalTitleLabel,
      agency_logo_data_uri: nextProfile.agencyLogoDataUri,
      school_logo_data_uri: nextProfile.schoolLogoDataUri,
      paper_size: nextProfile.printSettings.paperSize,
      table_cell_padding_px: nextProfile.printSettings.tableCellPaddingPx,
      line_height: nextProfile.printSettings.lineHeight,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "netri_school_id" }
  );

  if (schoolErr) throw schoolErr;

  if (nextCounselor) {
    const { error: counselorErr } = await supabase.from("counselor_profiles").upsert(
      {
        id: nextCounselor.id,
        netri_school_id: nextCounselor.netriSchoolId,
        full_name_with_title: nextCounselor.fullNameWithTitle,
        signature_role_label: nextCounselor.signatureRoleLabel,
        school_position: nextCounselor.schoolPosition,
        id_type: nextCounselor.idType,
        id_number: nextCounselor.idNumber,
        career_years: nextCounselor.careerYears,
        role: nextCounselor.role,
        education_history_json: nextCounselor.educationHistory,
        is_active: true,
      },
      { onConflict: "id" }
    );
    if (counselorErr) throw counselorErr;
  }

  return getSchoolAndCounselorSettings();
}

export async function getImuPdDataset() {
  const encKey = getRuntimeEncryptionKey();

  if (!isSupabaseMode()) {
    const st = getState();
    const responses: DecryptedImuPdResponse[] = st.imuPdResponses.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.studentName,
      classId: r.classId,
      className: r.className,
      gradeLevel: r.gradeLevel,
      academicYear: r.academicYear,
      answers: r.answers,
      analysis: r.analysis,
      freeTextConcern: safeDecrypt(r.freeTextConcernEnc, encKey),
      submittedAt: r.submittedAt,
    }));

    const itemsByGrade = st.imuPdItemsByGrade;
    const classProfiles = buildClassProfilesSummaryByGrade(
      MOCK_NETRI_CLASSES,
      itemsByGrade,
      responses
    );

    return {
      items: itemsByGrade.VII,
      itemsByGrade,
      activeInstrumentIds: SKKPD_INSTRUMENT_IDS,
      responses,
      classProfiles,
    };
  }

  const supabase = getBkSupabaseClient();
  const [school, classes] = await Promise.all([
    getActiveNetriSchool(),
    listNetriClassesFromSupabase(),
  ]);

  // Cek apakah 3 instrumen SKKPD (VII/VIII/IX) sudah tersedia di DB
  const { data: skkpdInsts } = await supabase
    .from("assessment_instruments")
    .select("id, target_grade")
    .eq("code", "IMUPD_SKKPD")
    .eq("is_active", true);

  const hasSkkpd = Boolean(skkpdInsts && skkpdInsts.length > 0);
  const activeInstrumentIds: Record<TargetGrade, string> = {
    VII: skkpdInsts?.find((r) => r.target_grade === "VII")?.id ?? SKKPD_INSTRUMENT_IDS.VII,
    VIII: skkpdInsts?.find((r) => r.target_grade === "VIII")?.id ?? SKKPD_INSTRUMENT_IDS.VIII,
    IX: skkpdInsts?.find((r) => r.target_grade === "IX")?.id ?? SKKPD_INSTRUMENT_IDS.IX,
  };

  const legacyInstrumentId = await getActiveImuPdInstrumentIdSupabase(school.activeAcademicYear);
  const targetInstIds = hasSkkpd
    ? Array.from(new Set(skkpdInsts!.map((r) => r.id)))
    : [legacyInstrumentId];

  const [itemsRes, responsesRes] = await Promise.all([
    supabase
      .from("assessment_items")
      .select(
        hasSkkpd
          ? "id, instrument_id, item_number, domain, statement_text, alur_capaian, materi_layanan, aspek_perkembangan, tataran_internalisasi, target_grade, is_active"
          : "id, instrument_id, item_number, domain, statement_text, alur_capaian, materi_layanan, is_active"
      )
      .in("instrument_id", targetInstIds)
      .order("item_number", { ascending: true }),
    supabase
      .from("assessment_responses")
      .select(
        "id, netri_student_id, netri_class_id, instrument_id, academic_year, answers_json, domain_scores_json, overall_percentage, urgency_level, recommended_service, free_text_concern_enc, submitted_at"
      )
      .order("submitted_at", { ascending: false }),
  ]);

  if (itemsRes.error) throw itemsRes.error;
  if (responsesRes.error) throw responsesRes.error;

  const instIdToGrade = new Map<string, TargetGrade>();
  if (hasSkkpd) {
    for (const r of skkpdInsts!) {
      if (r.target_grade === "VII" || r.target_grade === "VIII" || r.target_grade === "IX") {
        instIdToGrade.set(r.id, r.target_grade);
      }
    }
  }

  const rawItemRows = (itemsRes.data ?? []) as unknown as Array<{
    id: string;
    instrument_id: string;
    item_number: number;
    domain: string;
    statement_text: string;
    alur_capaian: string;
    materi_layanan: string;
    aspek_perkembangan?: string;
    tataran_internalisasi?: string;
    target_grade?: string;
    is_active: boolean;
  }>;

  const itemsByGrade: Record<TargetGrade, ImuPdItem[]> = { VII: [], VIII: [], IX: [] };
  const allActiveItems: ImuPdItem[] = rawItemRows.map((row) => {
    const inferredGrade =
      (row.target_grade === "VII" || row.target_grade === "VIII" || row.target_grade === "IX"
        ? row.target_grade
        : instIdToGrade.get(row.instrument_id)) ?? "ALL";
    const item: ImuPdItem = {
      id: row.id,
      itemNumber: row.item_number,
      domain: (row.domain as BkDomain) ?? "pribadi",
      statementText: row.statement_text,
      alurCapaian: row.alur_capaian,
      materiLayanan: row.materi_layanan,
      aspekPerkembangan: row.aspek_perkembangan ?? "",
      tataranInternalisasi: row.tataran_internalisasi ?? "",
      targetGrade: inferredGrade,
      isActive: row.is_active,
    };
    if (inferredGrade === "VII" || inferredGrade === "VIII" || inferredGrade === "IX") {
      itemsByGrade[inferredGrade].push(item);
    }
    return item;
  });

  if (!hasSkkpd) {
    // Jika migrasi 008 belum dijalankan di DB, pakai fallback katalog resmi untuk tampilan perencanaan
    const mockByGrade = buildMockSkkpdByGrade();
    itemsByGrade.VII = allActiveItems.length > 0 ? allActiveItems : mockByGrade.VII;
    itemsByGrade.VIII = allActiveItems.length > 0 ? allActiveItems : mockByGrade.VIII;
    itemsByGrade.IX = allActiveItems.length > 0 ? allActiveItems : mockByGrade.IX;
  } else {
    const mockByGrade = buildMockSkkpdByGrade();
    (["VII", "VIII", "IX"] as const).forEach((g) => {
      if (itemsByGrade[g].length === 0) itemsByGrade[g] = mockByGrade[g];
    });
  }

  const studentIds = (responsesRes.data ?? []).map((r) => r.netri_student_id);
  const studentsMap = await getStudentsMapByIdsFromSupabase(studentIds);
  const classesMap = new Map(classes.map((c) => [c.id, c]));

  const responses: DecryptedImuPdResponse[] = (responsesRes.data ?? []).map((row) => {
    const stu = studentsMap.get(row.netri_student_id);
    const cls = classesMap.get(row.netri_class_id);
    const answers = (row.answers_json ?? {}) as Record<string, 1 | 2 | 3 | 4>;
    const gradeLevel = (stu?.gradeLevel ?? cls?.gradeLevel ?? "VII") as TargetGrade;
    const itemPool = itemsByGrade[gradeLevel] ?? allActiveItems;

    return {
      id: row.id,
      studentId: row.netri_student_id,
      studentName: stu?.fullName ?? `Siswa (${row.netri_student_id})`,
      classId: row.netri_class_id,
      className: stu?.className ?? cls?.name ?? "-",
      gradeLevel,
      academicYear: row.academic_year,
      answers,
      analysis: normalizeAnalysisFromDb(
        row.domain_scores_json,
        itemPool,
        answers,
        Number(row.overall_percentage),
        row.urgency_level as UrgencyLevel,
        row.recommended_service
      ),
      freeTextConcern: safeDecrypt(row.free_text_concern_enc, encKey),
      submittedAt: row.submitted_at,
    };
  });

  const classProfiles = buildClassProfilesSummaryByGrade(classes, itemsByGrade, responses);

  return {
    items: hasSkkpd ? itemsByGrade.VII : allActiveItems,
    itemsByGrade,
    activeInstrumentIds: hasSkkpd
      ? activeInstrumentIds
      : { VII: legacyInstrumentId, VIII: legacyInstrumentId, IX: legacyInstrumentId },
    responses,
    classProfiles,
  };
}

function buildClassProfilesSummaryByGrade(
  classes: readonly {
    id: string;
    name: string;
    gradeLevel: "VII" | "VIII" | "IX";
    studentCount: number;
  }[],
  itemsByGrade: Record<TargetGrade, ImuPdItem[]>,
  responses: DecryptedImuPdResponse[]
) {
  return classes.map((cls) => {
    const gradeItems = (itemsByGrade[cls.gradeLevel] ?? []).filter((item) => item.isActive);
    const classResps = responses.filter((r) => r.classId === cls.id);
    const domains: BkDomain[] = ["pribadi", "sosial", "belajar", "karir"];
    const averagePercentageByDomain = {
      pribadi: 0,
      sosial: 0,
      belajar: 0,
      karir: 0,
    };

    for (const d of domains) {
      if (classResps.length > 0) {
        const sum = classResps.reduce((acc, r) => {
          const ds = r.analysis.domainScores.find((x) => x.domain === d);
          return acc + (ds?.percentage ?? 0);
        }, 0);
        averagePercentageByDomain[d] = Math.round(sum / classResps.length);
      }
    }

    const counted = gradeItems.map((item) => ({
      item,
      affectedCount: classResps.filter(
        (r) => (r.answers[String(item.itemNumber)] ?? 1) >= 3
      ).length,
    }));
    const totalFlagged = counted.reduce((acc, c) => acc + c.affectedCount, 0);

    const topPriorityTopics = counted
      .map(({ item, affectedCount }) => {
        const affectedPercentage =
          classResps.length > 0
            ? Math.round((affectedCount / classResps.length) * 100)
            : 0;
        const sharePercentage =
          totalFlagged > 0
            ? Number(((affectedCount / totalFlagged) * 100).toFixed(2))
            : 0;
        return {
          itemNumber: item.itemNumber,
          domain: item.domain,
          materiLayanan: item.materiLayanan,
          affectedCount,
          affectedPercentage,
          sharePercentage,
          aspekPerkembangan: item.aspekPerkembangan,
          tataranInternalisasi: item.tataranInternalisasi,
          alurCapaian: item.alurCapaian,
        };
      })
      .sort((a, b) => b.affectedPercentage - a.affectedPercentage || a.itemNumber - b.itemNumber)
      .slice(0, 10);

    return {
      classId: cls.id,
      className: cls.name,
      gradeLevel: cls.gradeLevel,
      respondentCount: classResps.length,
      totalStudents: cls.studentCount,
      averagePercentageByDomain,
      topPriorityTopics,
    };
  });
}

export async function submitImuPdResponse(input: ImuPdSubmitInput) {
  const encKey = getRuntimeEncryptionKey();

  if (!isSupabaseMode()) {
    const st = getState();
    const existing = st.imuPdResponses.find(
      (r) => r.idempotencyKey === input.idempotencyKey
    );
    if (existing) {
      return existing;
    }

    const student = findStudentOrThrowMock(input.studentId);
    const gradePool = st.imuPdItemsByGrade[student.gradeLevel] ?? st.imuPdItems;
    const analysis = calculateImuPdProfile(gradePool, input.answers);

    const record: StoredImuPdResponse = {
      id: randomUUID(),
      studentId: student.id,
      studentName: student.fullName,
      classId: student.classId,
      className: student.className,
      gradeLevel: student.gradeLevel,
      academicYear: input.academicYear,
      answers: input.answers,
      analysis,
      freeTextConcernEnc: input.freeTextConcern?.trim()
        ? encryptSensitiveText(input.freeTextConcern.trim(), encKey)
        : null,
      idempotencyKey: input.idempotencyKey,
      submittedAt: new Date().toISOString(),
    };

    st.imuPdResponses = [
      record,
      ...st.imuPdResponses.filter(
        (r) => !(r.studentId === student.id && r.academicYear === input.academicYear)
      ),
    ];

    return record;
  }

  const supabase = getBkSupabaseClient();
  const { data: existingRow, error: existingErr } = await supabase
    .from("assessment_responses")
    .select(
      "id, netri_student_id, netri_class_id, academic_year, answers_json, domain_scores_json, overall_percentage, urgency_level, recommended_service, submitted_at"
    )
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existingErr) throw existingErr;
  if (existingRow) {
    return {
      id: existingRow.id,
      analysis: normalizeAnalysisFromDb(
        existingRow.domain_scores_json,
        [],
        existingRow.answers_json as Record<string, 1 | 2 | 3 | 4>,
        Number(existingRow.overall_percentage),
        existingRow.urgency_level as UrgencyLevel,
        existingRow.recommended_service
      ),
      submittedAt: existingRow.submitted_at,
    };
  }

  const student = await getStudentByIdFromSupabase(input.studentId);
  const { data: gradeInst } = await supabase
    .from("assessment_instruments")
    .select("id")
    .eq("code", "IMUPD_SKKPD")
    .eq("target_grade", student.gradeLevel)
    .eq("is_active", true)
    .maybeSingle();

  const instrumentId =
    gradeInst?.id ?? (await getActiveImuPdInstrumentIdSupabase(input.academicYear));

  const { data: itemRows, error: itemErr } = await supabase
    .from("assessment_items")
    .select("id, item_number, domain, statement_text, alur_capaian, materi_layanan, is_active")
    .eq("instrument_id", instrumentId)
    .order("item_number", { ascending: true });

  if (itemErr) throw itemErr;

  const items: ImuPdItem[] = (itemRows ?? []).map((row) => ({
    id: row.id,
    itemNumber: row.item_number,
    domain: (row.domain as BkDomain) ?? "pribadi",
    statementText: row.statement_text,
    alurCapaian: row.alur_capaian,
    materiLayanan: row.materi_layanan,
    aspekPerkembangan: "",
    tataranInternalisasi: "",
    targetGrade: student.gradeLevel,
    isActive: row.is_active,
  }));

  const analysis = calculateImuPdProfile(items, input.answers);
  const freeTextConcernEnc = input.freeTextConcern?.trim()
    ? encryptSensitiveText(input.freeTextConcern.trim(), encKey)
    : null;

  const { data: saved, error: upsertErr } = await supabase
    .from("assessment_responses")
    .upsert(
      {
        netri_school_id: student.schoolId,
        netri_student_id: student.id,
        netri_class_id: student.classId,
        instrument_id: instrumentId,
        academic_year: input.academicYear,
        answers_json: input.answers,
        domain_scores_json: analysis,
        overall_percentage: analysis.overallPercentage,
        urgency_level: analysis.urgencyLevel,
        recommended_service: analysis.recommendedService,
        free_text_concern_enc: freeTextConcernEnc,
        idempotency_key: input.idempotencyKey,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "netri_student_id,instrument_id,academic_year" }
    )
    .select("id, submitted_at")
    .single();

  if (upsertErr) throw upsertErr;

  return {
    id: saved.id,
    analysis,
    submittedAt: saved.submitted_at,
  };
}

export async function upsertImuPdItem(
  itemInput: Omit<ImuPdItem, "id" | "aspekPerkembangan" | "tataranInternalisasi" | "targetGrade"> & {
    id?: string;
    aspekPerkembangan?: string;
    tataranInternalisasi?: string;
    targetGrade?: AssessmentTargetGrade;
  }
): Promise<ImuPdItem> {
  const targetGrade: TargetGrade =
    itemInput.targetGrade === "VIII" || itemInput.targetGrade === "IX"
      ? itemInput.targetGrade
      : "VII";
  const normalized: Omit<ImuPdItem, "id"> = {
    itemNumber: itemInput.itemNumber,
    domain: itemInput.domain,
    statementText: itemInput.statementText,
    alurCapaian: itemInput.alurCapaian,
    materiLayanan: itemInput.materiLayanan,
    aspekPerkembangan: itemInput.aspekPerkembangan ?? "",
    tataranInternalisasi: itemInput.tataranInternalisasi ?? "",
    targetGrade,
    isActive: itemInput.isActive,
  };

  if (!isSupabaseMode()) {
    const st = getState();
    const list = st.imuPdItemsByGrade[targetGrade];
    if (itemInput.id) {
      const idx = list.findIndex((x) => x.id === itemInput.id);
      if (idx !== -1) {
        list[idx] = { ...normalized, id: itemInput.id };
        return list[idx];
      }
    }
    const existingNumIdx = list.findIndex((x) => x.itemNumber === normalized.itemNumber);
    if (existingNumIdx !== -1) {
      list[existingNumIdx] = { ...normalized, id: list[existingNumIdx].id };
      return list[existingNumIdx];
    }
    const created: ImuPdItem = { ...normalized, id: randomUUID() };
    list.push(created);
    list.sort((a, b) => a.itemNumber - b.itemNumber);
    return created;
  }

  const supabase = getBkSupabaseClient();
  const school = await getActiveNetriSchool();
  const { data: gradeInst } = await supabase
    .from("assessment_instruments")
    .select("id")
    .eq("code", "IMUPD_SKKPD")
    .eq("target_grade", targetGrade)
    .eq("is_active", true)
    .maybeSingle();

  const instrumentId =
    gradeInst?.id ?? (await getActiveImuPdInstrumentIdSupabase(school.activeAcademicYear));

  if (itemInput.id) {
    const { data, error } = await supabase
      .from("assessment_items")
      .update({
        item_number: normalized.itemNumber,
        domain: normalized.domain,
        statement_text: normalized.statementText,
        alur_capaian: normalized.alurCapaian,
        materi_layanan: normalized.materiLayanan,
        ...(gradeInst
          ? {
              aspek_perkembangan: normalized.aspekPerkembangan,
              tataran_internalisasi: normalized.tataranInternalisasi,
              target_grade: targetGrade,
            }
          : {}),
        is_active: normalized.isActive,
      })
      .eq("id", itemInput.id)
      .select("id, item_number, domain, statement_text, alur_capaian, materi_layanan, is_active")
      .single();

    if (error) throw error;
    return {
      id: data.id,
      itemNumber: data.item_number,
      domain: data.domain as BkDomain,
      statementText: data.statement_text,
      alurCapaian: data.alur_capaian,
      materiLayanan: data.materi_layanan,
      aspekPerkembangan: normalized.aspekPerkembangan,
      tataranInternalisasi: normalized.tataranInternalisasi,
      targetGrade,
      isActive: data.is_active,
    };
  }

  const { data, error } = await supabase
    .from("assessment_items")
    .upsert(
      {
        instrument_id: instrumentId,
        item_number: normalized.itemNumber,
        domain: normalized.domain,
        statement_text: normalized.statementText,
        alur_capaian: normalized.alurCapaian,
        materi_layanan: normalized.materiLayanan,
        ...(gradeInst
          ? {
              aspek_perkembangan: normalized.aspekPerkembangan,
              tataran_internalisasi: normalized.tataranInternalisasi,
              target_grade: targetGrade,
            }
          : {}),
        is_active: normalized.isActive,
      },
      { onConflict: "instrument_id,item_number" }
    )
    .select("id, item_number, domain, statement_text, alur_capaian, materi_layanan, is_active")
    .single();

  if (error) throw error;
  return {
    id: data.id,
    itemNumber: data.item_number,
    domain: data.domain as BkDomain,
    statementText: data.statement_text,
    alurCapaian: data.alur_capaian,
    materiLayanan: data.materi_layanan,
    aspekPerkembangan: normalized.aspekPerkembangan,
    tataranInternalisasi: normalized.tataranInternalisasi,
    targetGrade,
    isActive: data.is_active,
  };
}

export async function updateImuPdResponse(
  id: string,
  patch: { freeTextConcern: string }
): Promise<{ id: string; freeTextConcern: string }> {
  const encKey = getRuntimeEncryptionKey();
  const cleanConcern = patch.freeTextConcern.trim();

  if (!isSupabaseMode()) {
    const st = getState();
    const target = st.imuPdResponses.find((r) => r.id === id);
    if (!target) {
      throw new EntityNotFoundError("Respons asesmen IMU-PD tidak ditemukan.");
    }
    target.freeTextConcernEnc = cleanConcern
      ? encryptSensitiveText(cleanConcern, encKey)
      : null;
    return { id: target.id, freeTextConcern: cleanConcern };
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("assessment_responses")
    .update({
      free_text_concern_enc: cleanConcern
        ? encryptSensitiveText(cleanConcern, encKey)
        : null,
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new EntityNotFoundError("Respons asesmen IMU-PD tidak ditemukan.");
  }
  return { id: data.id, freeTextConcern: cleanConcern };
}

export async function deleteImuPdResponse(
  id: string
): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getState();
    const before = st.imuPdResponses.length;
    st.imuPdResponses = st.imuPdResponses.filter((r) => r.id !== id);
    if (st.imuPdResponses.length === before) {
      throw new EntityNotFoundError("Respons asesmen IMU-PD tidak ditemukan.");
    }
    return { deleted: true, id };
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("assessment_responses")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new EntityNotFoundError("Respons asesmen IMU-PD tidak ditemukan.");
  }
  return { deleted: true, id: data.id };
}

export async function listCounselingRequests(): Promise<DecryptedCounselingRequest[]> {
  const encKey = getRuntimeEncryptionKey();

  if (!isSupabaseMode()) {
    const st = getState();
    return st.counselingRequests.map((req) => ({
      id: req.id,
      studentId: req.studentId,
      studentName: req.studentName,
      classId: req.classId,
      className: req.className,
      requestedDatetime: req.requestedDatetime,
      serviceKind: req.serviceKind,
      location: req.location,
      studentNote: safeDecrypt(req.studentNoteEnc, encKey),
      status: req.status,
      counselorReply: req.counselorReply,
      createdAt: req.createdAt,
    }));
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("counseling_requests")
    .select(
      "id, netri_student_id, netri_class_id, requested_datetime, service_kind, location, student_note_enc, status, counselor_reply, created_at"
    )
    .order("created_at", { ascending: false });

  if (error) throw error;

  const studentIds = (data ?? []).map((r) => r.netri_student_id);
  const studentsMap = await getStudentsMapByIdsFromSupabase(studentIds);

  return (data ?? []).map((row) => {
    const stu = studentsMap.get(row.netri_student_id);
    return {
      id: row.id,
      studentId: row.netri_student_id,
      studentName: stu?.fullName ?? `Siswa (${row.netri_student_id})`,
      classId: row.netri_class_id,
      className: stu?.className ?? "-",
      requestedDatetime: row.requested_datetime,
      serviceKind: row.service_kind as CounselingRequestCreate["serviceKind"],
      location: row.location,
      studentNote: safeDecrypt(row.student_note_enc, encKey),
      status: row.status as CounselingRequestStatus,
      counselorReply: row.counselor_reply,
      createdAt: row.created_at,
    };
  });
}

export async function createCounselingRequest(
  input: CounselingRequestCreate,
  options?: {
    initialStatus?: CounselingRequestStatus;
    counselorReply?: string | null;
  }
) {
  const encKey = getRuntimeEncryptionKey();
  const initialStatus: CounselingRequestStatus = options?.initialStatus ?? "menunggu";
  const initialReply = options?.counselorReply ?? null;

  if (!isSupabaseMode()) {
    const st = getState();
    const existing = st.counselingRequests.find(
      (r) => r.idempotencyKey === input.idempotencyKey
    );
    if (existing) {
      return existing;
    }

    const student = findStudentOrThrowMock(input.studentId);
    const created: StoredCounselingRequest = {
      id: randomUUID(),
      studentId: student.id,
      studentName: student.fullName,
      classId: student.classId,
      className: student.className,
      requestedDatetime: input.requestedDatetime,
      serviceKind: input.serviceKind,
      location: input.location,
      studentNoteEnc: encryptSensitiveText(input.studentNote, encKey),
      status: initialStatus,
      counselorReply: initialReply,
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date().toISOString(),
    };

    st.counselingRequests = [created, ...st.counselingRequests];
    return created;
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: existErr } = await supabase
    .from("counseling_requests")
    .select(
      "id, netri_student_id, netri_class_id, requested_datetime, service_kind, location, status, counselor_reply, created_at"
    )
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existErr) throw existErr;
  if (existing) {
    return {
      id: existing.id,
      studentId: existing.netri_student_id,
      classId: existing.netri_class_id,
      requestedDatetime: existing.requested_datetime,
      serviceKind: existing.service_kind,
      location: existing.location,
      status: existing.status,
      counselorReply: existing.counselor_reply,
      createdAt: existing.created_at,
    };
  }

  const student = await getStudentByIdFromSupabase(input.studentId);
  const { data: created, error: insertErr } = await supabase
    .from("counseling_requests")
    .insert({
      netri_school_id: student.schoolId,
      netri_student_id: student.id,
      netri_class_id: student.classId,
      requested_datetime: input.requestedDatetime,
      service_kind: input.serviceKind,
      location: input.location,
      student_note_enc: encryptSensitiveText(input.studentNote, encKey),
      status: initialStatus,
      counselor_reply: initialReply,
      idempotency_key: input.idempotencyKey,
    })
    .select(
      "id, netri_student_id, netri_class_id, requested_datetime, service_kind, location, status, counselor_reply, created_at"
    )
    .single();

  if (insertErr) throw insertErr;
  return {
    id: created.id,
    studentId: created.netri_student_id,
    studentName: student.fullName,
    classId: created.netri_class_id,
    className: student.className,
    requestedDatetime: created.requested_datetime,
    serviceKind: created.service_kind,
    location: created.location,
    status: created.status,
    counselorReply: created.counselor_reply,
    createdAt: created.created_at,
  };
}

export interface CounselingRequestPatchInput {
  status?: CounselingRequestStatus;
  counselorReply?: string | null;
  requestedDatetime?: string;
  location?: string;
  serviceKind?: CounselingServiceKind;
  studentNote?: string;
}

export async function updateCounselingRequest(
  id: string,
  patch: CounselingRequestPatchInput
): Promise<DecryptedCounselingRequest> {
  const encKey = getRuntimeEncryptionKey();

  if (!isSupabaseMode()) {
    const st = getState();
    const target = st.counselingRequests.find((r) => r.id === id);
    if (!target) {
      throw new Error("Pengajuan konseling tidak ditemukan.");
    }
    if (patch.status !== undefined) target.status = patch.status;
    if (patch.counselorReply !== undefined) target.counselorReply = patch.counselorReply;
    if (patch.requestedDatetime !== undefined) target.requestedDatetime = patch.requestedDatetime;
    if (patch.location !== undefined) target.location = patch.location;
    if (patch.serviceKind !== undefined) target.serviceKind = patch.serviceKind;
    if (patch.studentNote !== undefined) {
      target.studentNoteEnc = encryptSensitiveText(patch.studentNote, encKey);
    }

    return {
      id: target.id,
      studentId: target.studentId,
      studentName: target.studentName,
      classId: target.classId,
      className: target.className,
      requestedDatetime: target.requestedDatetime,
      serviceKind: target.serviceKind,
      location: target.location,
      studentNote: safeDecrypt(target.studentNoteEnc, encKey),
      status: target.status,
      counselorReply: target.counselorReply,
      createdAt: target.createdAt,
    };
  }

  const supabase = getBkSupabaseClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.counselorReply !== undefined) dbPatch.counselor_reply = patch.counselorReply;
  if (patch.requestedDatetime !== undefined) dbPatch.requested_datetime = patch.requestedDatetime;
  if (patch.location !== undefined) dbPatch.location = patch.location;
  if (patch.serviceKind !== undefined) dbPatch.service_kind = patch.serviceKind;
  if (patch.studentNote !== undefined) {
    dbPatch.student_note_enc = encryptSensitiveText(patch.studentNote, encKey);
  }

  const { data, error } = await supabase
    .from("counseling_requests")
    .update(dbPatch)
    .eq("id", id)
    .select(
      "id, netri_student_id, netri_class_id, requested_datetime, service_kind, location, student_note_enc, status, counselor_reply, created_at"
    )
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error("Pengajuan konseling tidak ditemukan.");
  }

  const studentsMap = await getStudentsMapByIdsFromSupabase([data.netri_student_id]);
  const stu = studentsMap.get(data.netri_student_id);
  return {
    id: data.id,
    studentId: data.netri_student_id,
    studentName: stu?.fullName ?? `Siswa (${data.netri_student_id})`,
    classId: data.netri_class_id,
    className: stu?.className ?? "-",
    requestedDatetime: data.requested_datetime,
    serviceKind: data.service_kind as CounselingServiceKind,
    location: data.location,
    studentNote: safeDecrypt(data.student_note_enc, encKey),
    status: data.status as CounselingRequestStatus,
    counselorReply: data.counselor_reply as string | null,
    createdAt: data.created_at,
  };
}

export async function updateCounselingRequestStatus(
  id: string,
  status: CounselingRequestStatus,
  counselorReply?: string
) {
  return updateCounselingRequest(id, { status, counselorReply });
}

export async function deleteCounselingRequest(
  id: string
): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getState();
    const before = st.counselingRequests.length;
    st.counselingRequests = st.counselingRequests.filter((r) => r.id !== id);
    if (st.counselingRequests.length === before) {
      throw new Error("Pengajuan konseling tidak ditemukan.");
    }
    return { deleted: true, id };
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("counseling_requests")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error("Pengajuan konseling tidak ditemukan.");
  }
  return { deleted: true, id: data.id };
}

function mapDailyJournalRow(row: {
  id: string;
  academic_year: string;
  semester: string;
  activity_date: string;
  target_subject: string;
  service_activity: string;
  description_text: string;
  achieved_outcome: string;
  idempotency_key: string;
  created_at: string;
}): StoredDailyJournal {
  return {
    id: row.id,
    academicYear: row.academic_year,
    semester: row.semester === "GENAP" ? "GENAP" : "GANJIL",
    activityDate: row.activity_date,
    targetSubject: row.target_subject,
    serviceActivity: row.service_activity,
    descriptionText: row.description_text,
    achievedOutcome: row.achieved_outcome,
    idempotencyKey: row.idempotency_key,
    createdAt: row.created_at,
  };
}

export async function listDailyJournals(): Promise<StoredDailyJournal[]> {
  if (!isSupabaseMode()) {
    return [...getState().dailyJournals].sort((a, b) =>
      b.activityDate.localeCompare(a.activityDate)
    );
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("daily_journals")
    .select(
      "id, academic_year, semester, activity_date, target_subject, service_activity, description_text, achieved_outcome, idempotency_key, created_at"
    )
    .order("activity_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []).map(mapDailyJournalRow);
}

export async function createDailyJournal(
  input: DailyJournalCreate
): Promise<StoredDailyJournal> {
  if (!isSupabaseMode()) {
    const st = getState();
    const existing = st.dailyJournals.find(
      (j) => j.idempotencyKey === input.idempotencyKey
    );
    if (existing) return existing;

    const created: StoredDailyJournal = {
      id: randomUUID(),
      ...input,
      createdAt: new Date().toISOString(),
    };
    st.dailyJournals = [created, ...st.dailyJournals];
    return created;
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: existErr } = await supabase
    .from("daily_journals")
    .select(
      "id, academic_year, semester, activity_date, target_subject, service_activity, description_text, achieved_outcome, idempotency_key, created_at"
    )
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existErr) throw existErr;
  if (existing) {
    return mapDailyJournalRow(existing);
  }

  const school = await getActiveNetriSchool();
  const { data: created, error } = await supabase
    .from("daily_journals")
    .insert({
      netri_school_id: school.id,
      academic_year: input.academicYear,
      semester: input.semester,
      activity_date: input.activityDate,
      target_subject: input.targetSubject,
      service_activity: input.serviceActivity,
      description_text: input.descriptionText,
      achieved_outcome: input.achievedOutcome,
      idempotency_key: input.idempotencyKey,
    })
    .select(
      "id, academic_year, semester, activity_date, target_subject, service_activity, description_text, achieved_outcome, idempotency_key, created_at"
    )
    .single();

  if (error) throw error;
  return mapDailyJournalRow(created);
}

export type DailyJournalPatchInput = Partial<Omit<DailyJournalCreate, "idempotencyKey">>;

export async function updateDailyJournal(
  id: string,
  patch: DailyJournalPatchInput
): Promise<StoredDailyJournal> {
  if (!isSupabaseMode()) {
    const st = getState();
    const target = st.dailyJournals.find((j) => j.id === id);
    if (!target) {
      throw new Error("Catatan jurnal harian tidak ditemukan.");
    }
    if (patch.academicYear !== undefined) target.academicYear = patch.academicYear;
    if (patch.semester !== undefined) target.semester = patch.semester;
    if (patch.activityDate !== undefined) target.activityDate = patch.activityDate;
    if (patch.targetSubject !== undefined) target.targetSubject = patch.targetSubject;
    if (patch.serviceActivity !== undefined) target.serviceActivity = patch.serviceActivity;
    if (patch.descriptionText !== undefined) target.descriptionText = patch.descriptionText;
    if (patch.achievedOutcome !== undefined) target.achievedOutcome = patch.achievedOutcome;
    return target;
  }

  const supabase = getBkSupabaseClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.academicYear !== undefined) dbPatch.academic_year = patch.academicYear;
  if (patch.semester !== undefined) dbPatch.semester = patch.semester;
  if (patch.activityDate !== undefined) dbPatch.activity_date = patch.activityDate;
  if (patch.targetSubject !== undefined) dbPatch.target_subject = patch.targetSubject;
  if (patch.serviceActivity !== undefined) dbPatch.service_activity = patch.serviceActivity;
  if (patch.descriptionText !== undefined) dbPatch.description_text = patch.descriptionText;
  if (patch.achievedOutcome !== undefined) dbPatch.achieved_outcome = patch.achievedOutcome;

  const { data, error } = await supabase
    .from("daily_journals")
    .update(dbPatch)
    .eq("id", id)
    .select(
      "id, academic_year, semester, activity_date, target_subject, service_activity, description_text, achieved_outcome, idempotency_key, created_at"
    )
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error("Catatan jurnal harian tidak ditemukan.");
  }
  return mapDailyJournalRow(data);
}

export async function deleteDailyJournal(
  id: string
): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getState();
    const before = st.dailyJournals.length;
    st.dailyJournals = st.dailyJournals.filter((j) => j.id !== id);
    if (st.dailyJournals.length === before) {
      throw new Error("Catatan jurnal harian tidak ditemukan.");
    }
    return { deleted: true, id };
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("daily_journals")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error("Catatan jurnal harian tidak ditemukan.");
  }
  return { deleted: true, id: data.id };
}

export async function listCasesAndLetters(): Promise<{
  cases: DecryptedCaseRecord[];
  letters: StoredWarningLetter[];
}> {
  const encKey = getRuntimeEncryptionKey();

  if (!isSupabaseMode()) {
    const st = getState();
    const cases: DecryptedCaseRecord[] = st.caseRecords.map((c) => ({
      id: c.id,
      studentId: c.studentId,
      studentName: c.studentName,
      classId: c.classId,
      className: c.className,
      incidentDate: c.incidentDate,
      caseCategory: c.caseCategory,
      chronology: safeDecrypt(c.chronologyEnc, encKey),
      escalationLevel: c.escalationLevel,
      followUpStatus: c.followUpStatus,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));

    return {
      cases,
      letters: [...st.warningLetters],
    };
  }

  const supabase = getBkSupabaseClient();
  const [casesRes, lettersRes] = await Promise.all([
    supabase
      .from("case_records")
      .select(
        "id, netri_student_id, netri_class_id, incident_date, case_category, chronology_enc, escalation_level, follow_up_status, created_at, updated_at"
      )
      .order("incident_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("warning_letters")
      .select(
        "id, case_record_id, netri_student_id, letter_type, letter_number, issued_date, appointment_datetime, letter_payload_json, idempotency_key, created_at"
      )
      .order("issued_date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (casesRes.error) throw casesRes.error;
  if (lettersRes.error) throw lettersRes.error;

  const studentIds = [
    ...(casesRes.data ?? []).map((c) => c.netri_student_id),
    ...(lettersRes.data ?? []).map((l) => l.netri_student_id),
  ];
  const studentsMap = await getStudentsMapByIdsFromSupabase(studentIds);

  const cases: DecryptedCaseRecord[] = (casesRes.data ?? []).map((row) => {
    const stu = studentsMap.get(row.netri_student_id);
    return {
      id: row.id,
      studentId: row.netri_student_id,
      studentName: stu?.fullName ?? `Siswa (${row.netri_student_id})`,
      classId: row.netri_class_id,
      className: stu?.className ?? "-",
      incidentDate: row.incident_date,
      caseCategory: row.case_category,
      chronology: safeDecrypt(row.chronology_enc, encKey),
      escalationLevel: row.escalation_level as EscalationLevel,
      followUpStatus: row.follow_up_status as "aktif" | "dipantau" | "selesai",
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  const letters: StoredWarningLetter[] = (lettersRes.data ?? []).map((row) => {
    const stu = studentsMap.get(row.netri_student_id);
    const payload = (row.letter_payload_json ?? {}) as {
      studentName?: string;
      studentNis?: string | null;
      className?: string;
      parentName?: string | null;
      parentAddress?: string | null;
      appointmentLocation?: string | null;
      reasonSummary?: string;
    };

    return {
      id: row.id,
      caseRecordId: row.case_record_id,
      studentId: row.netri_student_id,
      studentName: payload.studentName ?? stu?.fullName ?? `Siswa (${row.netri_student_id})`,
      studentNis: payload.studentNis ?? stu?.nis ?? null,
      className: payload.className ?? stu?.className ?? "-",
      parentName: payload.parentName ?? stu?.parentName ?? null,
      parentAddress: payload.parentAddress ?? stu?.address ?? null,
      letterType: row.letter_type as WarningLetterType,
      letterNumber: row.letter_number,
      issuedDate: row.issued_date,
      appointmentDatetime: row.appointment_datetime,
      appointmentLocation: payload.appointmentLocation ?? null,
      reasonSummary: payload.reasonSummary ?? "",
      idempotencyKey: row.idempotency_key,
      createdAt: row.created_at,
    };
  });

  return { cases, letters };
}

export async function createCaseRecord(input: CaseRecordCreate) {
  const encKey = getRuntimeEncryptionKey();

  if (!isSupabaseMode()) {
    const st = getState();
    const existing = st.caseRecords.find(
      (c) => c.idempotencyKey === input.idempotencyKey
    );
    if (existing) return existing;

    const student = findStudentOrThrowMock(input.studentId);
    const now = new Date().toISOString();

    const created: StoredCaseRecord = {
      id: randomUUID(),
      studentId: student.id,
      studentName: student.fullName,
      classId: student.classId,
      className: student.className,
      incidentDate: input.incidentDate,
      caseCategory: input.caseCategory,
      chronologyEnc: encryptSensitiveText(input.chronology, encKey),
      escalationLevel: input.escalationLevel,
      followUpStatus: "aktif",
      idempotencyKey: input.idempotencyKey,
      createdAt: now,
      updatedAt: now,
    };
    st.caseRecords = [created, ...st.caseRecords];
    return created;
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: existErr } = await supabase
    .from("case_records")
    .select(
      "id, netri_student_id, netri_class_id, incident_date, case_category, escalation_level, follow_up_status, created_at, updated_at"
    )
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existErr) throw existErr;
  if (existing) {
    return {
      id: existing.id,
      escalationLevel: existing.escalation_level as EscalationLevel,
      followUpStatus: existing.follow_up_status as "aktif" | "dipantau" | "selesai",
    };
  }

  const student = await getStudentByIdFromSupabase(input.studentId);
  const { data: created, error } = await supabase
    .from("case_records")
    .insert({
      netri_school_id: student.schoolId,
      netri_student_id: student.id,
      netri_class_id: student.classId,
      incident_date: input.incidentDate,
      case_category: input.caseCategory,
      chronology_enc: encryptSensitiveText(input.chronology, encKey),
      escalation_level: input.escalationLevel,
      follow_up_status: "aktif",
      idempotency_key: input.idempotencyKey,
    })
    .select(
      "id, netri_student_id, netri_class_id, incident_date, case_category, escalation_level, follow_up_status, created_at, updated_at"
    )
    .single();

  if (error) throw error;
  return {
    id: created.id,
    escalationLevel: created.escalation_level as EscalationLevel,
    followUpStatus: created.follow_up_status as "aktif" | "dipantau" | "selesai",
  };
}

export interface CaseRecordPatchInput {
  incidentDate?: string;
  caseCategory?: string;
  chronology?: string;
  escalationLevel?: EscalationLevel;
  followUpStatus?: "aktif" | "dipantau" | "selesai";
}

export async function updateCaseRecord(id: string, patch: CaseRecordPatchInput) {
  const encKey = getRuntimeEncryptionKey();
  const now = new Date().toISOString();

  if (!isSupabaseMode()) {
    const st = getState();
    const target = st.caseRecords.find((c) => c.id === id);
    if (!target) {
      throw new EntityNotFoundError("Catatan kasus tidak ditemukan.");
    }
    if (patch.incidentDate !== undefined) target.incidentDate = patch.incidentDate;
    if (patch.caseCategory !== undefined) target.caseCategory = patch.caseCategory;
    if (patch.chronology !== undefined) {
      target.chronologyEnc = encryptSensitiveText(patch.chronology, encKey);
    }
    if (patch.escalationLevel !== undefined) target.escalationLevel = patch.escalationLevel;
    if (patch.followUpStatus !== undefined) target.followUpStatus = patch.followUpStatus;
    target.updatedAt = now;

    return {
      id: target.id,
      incidentDate: target.incidentDate,
      caseCategory: target.caseCategory,
      chronology: safeDecrypt(target.chronologyEnc, encKey),
      escalationLevel: target.escalationLevel,
      followUpStatus: target.followUpStatus,
      updatedAt: target.updatedAt,
    };
  }

  const supabase = getBkSupabaseClient();
  const dbPatch: Record<string, unknown> = { updated_at: now };
  if (patch.incidentDate !== undefined) dbPatch.incident_date = patch.incidentDate;
  if (patch.caseCategory !== undefined) dbPatch.case_category = patch.caseCategory;
  if (patch.chronology !== undefined) {
    dbPatch.chronology_enc = encryptSensitiveText(patch.chronology, encKey);
  }
  if (patch.escalationLevel !== undefined) dbPatch.escalation_level = patch.escalationLevel;
  if (patch.followUpStatus !== undefined) dbPatch.follow_up_status = patch.followUpStatus;

  const { data: updated, error } = await supabase
    .from("case_records")
    .update(dbPatch)
    .eq("id", id)
    .select(
      "id, incident_date, case_category, chronology_enc, escalation_level, follow_up_status, updated_at"
    )
    .maybeSingle();

  if (error) throw error;
  if (!updated) {
    throw new EntityNotFoundError("Catatan kasus tidak ditemukan.");
  }
  return {
    id: updated.id,
    incidentDate: updated.incident_date as string,
    caseCategory: updated.case_category as string,
    chronology: safeDecrypt(updated.chronology_enc, encKey),
    escalationLevel: updated.escalation_level as EscalationLevel,
    followUpStatus: updated.follow_up_status as "aktif" | "dipantau" | "selesai",
    updatedAt: updated.updated_at as string,
  };
}

export async function escalateCaseRecord(
  id: string,
  followUpStatus?: "aktif" | "dipantau" | "selesai"
) {
  if (followUpStatus) {
    return updateCaseRecord(id, { followUpStatus });
  }

  if (!isSupabaseMode()) {
    const target = getState().caseRecords.find((c) => c.id === id);
    if (!target) {
      throw new EntityNotFoundError("Catatan kasus tidak ditemukan.");
    }
    return updateCaseRecord(id, {
      escalationLevel: getNextEscalationLevel(target.escalationLevel),
    });
  }

  const supabase = getBkSupabaseClient();
  const { data: target, error: findErr } = await supabase
    .from("case_records")
    .select("id, escalation_level")
    .eq("id", id)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!target) {
    throw new EntityNotFoundError("Catatan kasus tidak ditemukan.");
  }

  return updateCaseRecord(id, {
    escalationLevel: getNextEscalationLevel(target.escalation_level as EscalationLevel),
  });
}

export async function deleteCaseRecord(
  id: string
): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getState();
    const before = st.caseRecords.length;
    st.caseRecords = st.caseRecords.filter((c) => c.id !== id);
    if (st.caseRecords.length === before) {
      throw new EntityNotFoundError("Catatan kasus tidak ditemukan.");
    }
    // Selaras dengan ON DELETE CASCADE pada warning_letters di Postgres
    st.warningLetters = st.warningLetters.filter((l) => l.caseRecordId !== id);
    return { deleted: true, id };
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("case_records")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new EntityNotFoundError("Catatan kasus tidak ditemukan.");
  }
  return { deleted: true, id: data.id };
}

export async function createWarningLetter(
  input: WarningLetterCreate
): Promise<StoredWarningLetter> {
  if (!isSupabaseMode()) {
    const st = getState();
    const existing = st.warningLetters.find(
      (l) => l.idempotencyKey === input.idempotencyKey
    );
    if (existing) return existing;

    const student = findStudentOrThrowMock(input.studentId);
    const seq = st.warningLetters.length + 1;
    const letterNumber = generateLetterNumber(
      input.letterType,
      seq,
      input.issuedDate
    );

    const created: StoredWarningLetter = {
      id: randomUUID(),
      caseRecordId: input.caseRecordId,
      studentId: student.id,
      studentName: student.fullName,
      studentNis: student.nis,
      className: student.className,
      parentName: input.parentName?.trim() || student.parentName,
      parentAddress: input.parentAddress?.trim() || student.address,
      letterType: input.letterType,
      letterNumber,
      issuedDate: input.issuedDate,
      appointmentDatetime: input.appointmentDatetime ?? null,
      appointmentLocation: input.appointmentLocation?.trim() || "Ruang Bimbingan dan Konseling SMP Negeri 3 Cibungbulang",
      reasonSummary: input.reasonSummary,
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date().toISOString(),
    };

    const relatedCase = st.caseRecords.find((c) => c.id === input.caseRecordId);
    if (relatedCase && input.letterType !== "panggilan_ortu") {
      relatedCase.escalationLevel = input.letterType;
      relatedCase.updatedAt = new Date().toISOString();
    }

    st.warningLetters = [created, ...st.warningLetters];
    return created;
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: existErr } = await supabase
    .from("warning_letters")
    .select(
      "id, case_record_id, netri_student_id, letter_type, letter_number, issued_date, appointment_datetime, letter_payload_json, idempotency_key, created_at"
    )
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existErr) throw existErr;
  if (existing) {
    const payload = (existing.letter_payload_json ?? {}) as {
      studentName?: string;
      studentNis?: string | null;
      className?: string;
      parentName?: string | null;
      parentAddress?: string | null;
      appointmentLocation?: string | null;
      reasonSummary?: string;
    };
    return {
      id: existing.id,
      caseRecordId: existing.case_record_id,
      studentId: existing.netri_student_id,
      studentName: payload.studentName ?? existing.netri_student_id,
      studentNis: payload.studentNis ?? null,
      className: payload.className ?? "-",
      parentName: payload.parentName ?? null,
      parentAddress: payload.parentAddress ?? null,
      letterType: existing.letter_type as WarningLetterType,
      letterNumber: existing.letter_number,
      issuedDate: existing.issued_date,
      appointmentDatetime: existing.appointment_datetime,
      appointmentLocation: payload.appointmentLocation ?? null,
      reasonSummary: payload.reasonSummary ?? "",
      idempotencyKey: existing.idempotency_key,
      createdAt: existing.created_at,
    };
  }

  const [student, countRes] = await Promise.all([
    getStudentByIdFromSupabase(input.studentId),
    supabase.from("warning_letters").select("id", { count: "exact", head: true }),
  ]);

  const seq = (countRes.count ?? 0) + 1;
  const letterNumber = generateLetterNumber(input.letterType, seq, input.issuedDate);
  const resolvedParentName = input.parentName?.trim() || student.parentName;
  const resolvedParentAddress = input.parentAddress?.trim() || student.address;
  const resolvedAppointmentLocation =
    input.appointmentLocation?.trim() ||
    "Ruang Bimbingan dan Konseling SMP Negeri 3 Cibungbulang";

  // Simpan nama/alamat orang tua yang diisi saat buat surat agar langsung tersimpan di ekstensi BK
  if (input.parentName?.trim() || input.parentAddress?.trim()) {
    await supabase.from("student_bk_extensions").upsert(
      {
        netri_student_id: student.id,
        netri_school_id: student.schoolId,
        ...(input.parentName?.trim() ? { parent_name: input.parentName.trim() } : {}),
        ...(input.parentAddress?.trim() ? { address: input.parentAddress.trim() } : {}),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "netri_student_id" }
    );
  }

  const payloadJson = {
    studentName: student.fullName,
    studentNis: student.nis,
    className: student.className,
    parentName: resolvedParentName,
    parentAddress: resolvedParentAddress,
    appointmentLocation: resolvedAppointmentLocation,
    reasonSummary: input.reasonSummary,
  };

  const { data: created, error } = await supabase
    .from("warning_letters")
    .insert({
      case_record_id: input.caseRecordId,
      netri_school_id: student.schoolId,
      netri_student_id: student.id,
      letter_type: input.letterType,
      letter_number: letterNumber,
      issued_date: input.issuedDate,
      appointment_datetime: input.appointmentDatetime ?? null,
      letter_payload_json: payloadJson,
      idempotency_key: input.idempotencyKey,
    })
    .select(
      "id, case_record_id, netri_student_id, letter_type, letter_number, issued_date, appointment_datetime, idempotency_key, created_at"
    )
    .single();

  if (error) throw error;

  // Sinkronkan tingkat eskalasi kasus di database jika bukan surat panggilan orang tua
  if (input.letterType !== "panggilan_ortu") {
    await supabase
      .from("case_records")
      .update({
        escalation_level: input.letterType,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.caseRecordId);
  }

  return {
    id: created.id,
    caseRecordId: created.case_record_id,
    studentId: created.netri_student_id,
    studentName: student.fullName,
    studentNis: student.nis,
    className: student.className,
    parentName: resolvedParentName,
    parentAddress: resolvedParentAddress,
    letterType: created.letter_type as WarningLetterType,
    letterNumber: created.letter_number,
    issuedDate: created.issued_date,
    appointmentDatetime: created.appointment_datetime,
    appointmentLocation: resolvedAppointmentLocation,
    reasonSummary: input.reasonSummary,
    idempotencyKey: created.idempotency_key,
    createdAt: created.created_at,
  };
}

export interface WarningLetterPatchInput {
  letterType?: WarningLetterType;
  issuedDate?: string;
  parentName?: string | null;
  parentAddress?: string | null;
  appointmentDatetime?: string | null;
  appointmentLocation?: string | null;
  reasonSummary?: string;
}

export async function updateWarningLetter(
  id: string,
  patch: WarningLetterPatchInput
): Promise<StoredWarningLetter> {
  if (!isSupabaseMode()) {
    const st = getState();
    const target = st.warningLetters.find((l) => l.id === id);
    if (!target) {
      throw new EntityNotFoundError("Arsip surat resmi tidak ditemukan.");
    }
    if (patch.letterType !== undefined) target.letterType = patch.letterType;
    if (patch.issuedDate !== undefined) target.issuedDate = patch.issuedDate;
    if (patch.parentName !== undefined) target.parentName = patch.parentName;
    if (patch.parentAddress !== undefined) target.parentAddress = patch.parentAddress;
    if (patch.appointmentDatetime !== undefined) {
      target.appointmentDatetime = patch.appointmentDatetime;
    }
    if (patch.appointmentLocation !== undefined) {
      target.appointmentLocation = patch.appointmentLocation;
    }
    if (patch.reasonSummary !== undefined) target.reasonSummary = patch.reasonSummary;
    return target;
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: findErr } = await supabase
    .from("warning_letters")
    .select(
      "id, case_record_id, netri_student_id, letter_type, letter_number, issued_date, appointment_datetime, letter_payload_json, idempotency_key, created_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!existing) {
    throw new EntityNotFoundError("Arsip surat resmi tidak ditemukan.");
  }

  const currentPayload = (existing.letter_payload_json ?? {}) as {
    studentName?: string;
    studentNis?: string | null;
    className?: string;
    parentName?: string | null;
    parentAddress?: string | null;
    appointmentLocation?: string | null;
    reasonSummary?: string;
  };

  // Jaga studentName, studentNis, dan className asli Netri SMS tidak ikut diubah
  const mergedPayload = {
    ...currentPayload,
    ...(patch.parentName !== undefined ? { parentName: patch.parentName } : {}),
    ...(patch.parentAddress !== undefined ? { parentAddress: patch.parentAddress } : {}),
    ...(patch.appointmentLocation !== undefined
      ? { appointmentLocation: patch.appointmentLocation }
      : {}),
    ...(patch.reasonSummary !== undefined ? { reasonSummary: patch.reasonSummary } : {}),
  };

  const { data: updated, error } = await supabase
    .from("warning_letters")
    .update({
      ...(patch.letterType !== undefined ? { letter_type: patch.letterType } : {}),
      ...(patch.issuedDate !== undefined ? { issued_date: patch.issuedDate } : {}),
      ...(patch.appointmentDatetime !== undefined
        ? { appointment_datetime: patch.appointmentDatetime }
        : {}),
      letter_payload_json: mergedPayload,
    })
    .eq("id", id)
    .select(
      "id, case_record_id, netri_student_id, letter_type, letter_number, issued_date, appointment_datetime, letter_payload_json, idempotency_key, created_at"
    )
    .single();

  if (error) throw error;
  const p = (updated.letter_payload_json ?? {}) as typeof currentPayload;
  return {
    id: updated.id,
    caseRecordId: updated.case_record_id,
    studentId: updated.netri_student_id,
    studentName: p.studentName ?? updated.netri_student_id,
    studentNis: p.studentNis ?? null,
    className: p.className ?? "-",
    parentName: p.parentName ?? null,
    parentAddress: p.parentAddress ?? null,
    letterType: updated.letter_type as WarningLetterType,
    letterNumber: updated.letter_number,
    issuedDate: updated.issued_date,
    appointmentDatetime: updated.appointment_datetime,
    appointmentLocation: p.appointmentLocation ?? null,
    reasonSummary: p.reasonSummary ?? "",
    idempotencyKey: updated.idempotency_key,
    createdAt: updated.created_at,
  };
}

export async function deleteWarningLetter(
  id: string
): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getState();
    const before = st.warningLetters.length;
    st.warningLetters = st.warningLetters.filter((l) => l.id !== id);
    if (st.warningLetters.length === before) {
      throw new EntityNotFoundError("Arsip surat resmi tidak ditemukan.");
    }
    return { deleted: true, id };
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("warning_letters")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new EntityNotFoundError("Arsip surat resmi tidak ditemukan.");
  }
  return { deleted: true, id: data.id };
}

export async function getProgramSuite(): Promise<{
  programBk: ProgramBkDocument;
  protaEntries: ProtaProsemEntry[];
  rplDocuments: RplDocument[];
}> {
  if (!isSupabaseMode()) {
    const st = getState();
    return {
      programBk: st.programBk,
      protaEntries: st.protaEntries,
      rplDocuments: st.rplDocuments,
    };
  }

  const supabase = getBkSupabaseClient();
  const [school, classes] = await Promise.all([
    getActiveNetriSchool(),
    listNetriClassesFromSupabase(),
  ]);

  const [progRes, protaRes, rplRes] = await Promise.all([
    supabase
      .from("program_bk_documents")
      .select(
        "id, netri_school_id, academic_year, semester, vision_mission_html, need_description_html, custom_sections_json, updated_at"
      )
      .eq("netri_school_id", school.id)
      .eq("academic_year", school.activeAcademicYear)
      .eq("semester", school.activeSemester)
      .maybeSingle(),
    supabase
      .from("prota_prosem_entries")
      .select(
        "id, academic_year, semester, grade_level, sort_order, developmental_aspect, service_topic, service_type, month_schedule_json"
      )
      .eq("netri_school_id", school.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("rpl_documents")
      .select(
        "id, netri_school_id, netri_class_id, approach, topic_title, alur_capaian, content_html, updated_at"
      )
      .eq("netri_school_id", school.id)
      .order("updated_at", { ascending: false }),
  ]);

  if (progRes.error) throw progRes.error;
  if (protaRes.error) throw protaRes.error;
  if (rplRes.error) throw rplRes.error;

  const programBk: ProgramBkDocument = progRes.data
    ? {
        id: progRes.data.id,
        netriSchoolId: progRes.data.netri_school_id,
        academicYear: progRes.data.academic_year,
        semester: progRes.data.semester === "GENAP" ? "GENAP" : "GANJIL",
        visionMissionHtml: progRes.data.vision_mission_html,
        needDescriptionHtml: progRes.data.need_description_html,
        customSections: (progRes.data.custom_sections_json ?? {}) as Record<string, string>,
        updatedAt: progRes.data.updated_at,
      }
    : buildDefaultProgramBk(
        school.id,
        school.name,
        school.activeAcademicYear,
        school.activeSemester
      );

  const protaEntries: ProtaProsemEntry[] = (protaRes.data ?? []).map((row) => ({
    id: row.id,
    academicYear: row.academic_year,
    semester: row.semester === "GENAP" ? "GENAP" : "GANJIL",
    gradeLevel: row.grade_level as "VII" | "VIII" | "IX",
    sortOrder: row.sort_order,
    developmentalAspect: row.developmental_aspect,
    serviceTopic: row.service_topic,
    serviceType: row.service_type,
    monthSchedule: (row.month_schedule_json ?? {}) as Record<string, string>,
  }));

  const defaultClassId = classes[0]?.id ?? "class-7a";
  const rplDocuments: RplDocument[] =
    (rplRes.data ?? []).length > 0
      ? (rplRes.data ?? []).map((row) => ({
          id: row.id,
          netriSchoolId: row.netri_school_id,
          netriClassId: row.netri_class_id,
          approach: row.approach as RplApproach,
          topicTitle: row.topic_title,
          alurCapaian: row.alur_capaian,
          contentHtml: row.content_html,
          updatedAt: row.updated_at,
        }))
      : [
          {
            id: "e0000000-0000-4000-8000-000000000001",
            netriSchoolId: school.id,
            netriClassId: defaultClassId,
            approach: "POPBK",
            topicTitle: MOCK_IMUPD_SMP_ITEMS[2].materiLayanan,
            alurCapaian: MOCK_IMUPD_SMP_ITEMS[2].alurCapaian,
            contentHtml: buildInitialRplHtml(
              "POPBK",
              MOCK_IMUPD_SMP_ITEMS[2].materiLayanan,
              MOCK_IMUPD_SMP_ITEMS[2].alurCapaian
            ),
            updatedAt: new Date().toISOString(),
          },
        ];

  return { programBk, protaEntries, rplDocuments };
}

export async function updateProgramSuite(payload: {
  programBk?: Pick<ProgramBkDocument, "visionMissionHtml" | "needDescriptionHtml"> & {
    customSections?: Record<string, string>;
  };
  protaEntries?: ProtaProsemEntry[];
  rplDocument?: RplDocument;
}) {
  if (!isSupabaseMode()) {
    const st = getState();
    if (payload.programBk) {
      st.programBk = {
        ...st.programBk,
        visionMissionHtml: payload.programBk.visionMissionHtml,
        needDescriptionHtml: payload.programBk.needDescriptionHtml,
        customSections: payload.programBk.customSections
          ? { ...st.programBk.customSections, ...payload.programBk.customSections }
          : st.programBk.customSections,
        updatedAt: new Date().toISOString(),
      };
    }
    if (payload.protaEntries) {
      st.protaEntries = payload.protaEntries;
    }
    if (payload.rplDocument) {
      const idx = st.rplDocuments.findIndex((r) => r.id === payload.rplDocument?.id);
      if (idx !== -1) {
        st.rplDocuments[idx] = {
          ...payload.rplDocument,
          updatedAt: new Date().toISOString(),
        };
      } else {
        st.rplDocuments.push({
          ...payload.rplDocument,
          updatedAt: new Date().toISOString(),
        });
      }
    }
    return getProgramSuite();
  }

  const supabase = getBkSupabaseClient();
  const school = await getActiveNetriSchool();

  if (payload.programBk) {
    let mergedCustom: Record<string, string> | undefined;
    if (payload.programBk.customSections) {
      const { data: existingProg } = await supabase
        .from("program_bk_documents")
        .select("custom_sections_json")
        .eq("netri_school_id", school.id)
        .eq("academic_year", school.activeAcademicYear)
        .eq("semester", school.activeSemester)
        .maybeSingle();
      mergedCustom = {
        ...((existingProg?.custom_sections_json ?? {}) as Record<string, string>),
        ...payload.programBk.customSections,
      };
    }

    const { error } = await supabase.from("program_bk_documents").upsert(
      {
        netri_school_id: school.id,
        academic_year: school.activeAcademicYear,
        semester: school.activeSemester,
        vision_mission_html: payload.programBk.visionMissionHtml,
        need_description_html: payload.programBk.needDescriptionHtml,
        ...(mergedCustom ? { custom_sections_json: mergedCustom } : {}),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "netri_school_id,academic_year,semester" }
    );
    if (error) throw error;
  }

  if (payload.protaEntries) {
    for (const entry of payload.protaEntries) {
      const { error } = await supabase.from("prota_prosem_entries").upsert(
        {
          id: entry.id,
          netri_school_id: school.id,
          academic_year: entry.academicYear,
          semester: entry.semester,
          grade_level: entry.gradeLevel,
          sort_order: entry.sortOrder,
          developmental_aspect: entry.developmentalAspect,
          service_topic: entry.serviceTopic,
          service_type: entry.serviceType,
          month_schedule_json: entry.monthSchedule,
        },
        { onConflict: "id" }
      );
      if (error) throw error;
    }
  }

  if (payload.rplDocument) {
    const doc = payload.rplDocument;
    const { error } = await supabase.from("rpl_documents").upsert(
      {
        id: doc.id,
        netri_school_id: doc.netriSchoolId || school.id,
        netri_class_id: doc.netriClassId,
        approach: doc.approach,
        topic_title: doc.topicTitle,
        alur_capaian: doc.alurCapaian,
        content_html: doc.contentHtml,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (error) throw error;
  }

  return getProgramSuite();
}

export async function upsertStudentBkExtension(input: StudentBkExtensionUpdate) {
  if (!isSupabaseMode()) {
    const target = findStudentOrThrowMock(input.studentId);
    if (input.nisn !== undefined && input.nisn) target.nisn = input.nisn;
    if (input.birthDate !== undefined) target.birthDate = input.birthDate;
    if (input.birthPlace !== undefined) target.birthPlace = input.birthPlace;
    if (input.religion !== undefined) target.religion = input.religion;
    if (input.address !== undefined) target.address = input.address;
    if (input.parentName !== undefined) target.parentName = input.parentName;
    return target;
  }

  const student = await getStudentByIdFromSupabase(input.studentId);
  const supabase = getBkSupabaseClient();
  const { error } = await supabase.from("student_bk_extensions").upsert(
    {
      netri_student_id: student.id,
      netri_school_id: student.schoolId,
      ...(input.nisn !== undefined ? { nisn: input.nisn } : {}),
      ...(input.birthDate !== undefined ? { birth_date: input.birthDate } : {}),
      ...(input.birthPlace !== undefined ? { birth_place: input.birthPlace } : {}),
      ...(input.religion !== undefined ? { religion: input.religion } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.parentName !== undefined ? { parent_name: input.parentName } : {}),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "netri_student_id" }
  );

  if (error) throw error;
  return getStudentByIdFromSupabase(input.studentId);
}

export async function savePushSubscription(
  counselorId: string,
  subscription: { endpoint: string; p256dhKey: string; authKey: string }
) {
  if (!isSupabaseMode()) {
    return { saved: true, mode: "mock" as const };
  }

  const supabase = getBkSupabaseClient();
  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      counselor_id: counselorId,
      endpoint: subscription.endpoint,
      p256dh_key: subscription.p256dhKey,
      auth_key: subscription.authKey,
    },
    { onConflict: "endpoint" }
  );

  if (error) throw error;
  return { saved: true, mode: "supabase" as const };
}

export async function listHomeroomSettings() {
  if (!isSupabaseMode()) {
    return {
      classes: [...MOCK_NETRI_CLASSES],
      teachers: [...MOCK_NETRI_TEACHERS],
    };
  }

  const [classes, teachers] = await Promise.all([
    listNetriClassesFromSupabase(),
    listNetriTeachersFromSupabase(),
  ]);
  return { classes, teachers };
}

export async function saveHomeroomAssignments(
  assignments: Array<{ classId: string; teacherUserId: string | null }>
) {
  if (!isSupabaseMode()) {
    for (const item of assignments) {
      const cls = MOCK_NETRI_CLASSES.find((c) => c.id === item.classId);
      if (!cls) continue;
      const teacher = item.teacherUserId
        ? MOCK_NETRI_TEACHERS.find((t) => t.id === item.teacherUserId) ?? null
        : null;
      cls.homeroomTeacherId = teacher?.id ?? null;
      cls.homeroomTeacherName = teacher?.fullName ?? null;
    }
    return listHomeroomSettings();
  }

  const supabase = getBkSupabaseClient();
  const now = new Date().toISOString();
  const rows = assignments.map((item) => ({
    netri_class_id: item.classId,
    teacher_user_id: item.teacherUserId?.trim() || null,
    updated_at: now,
  }));

  if (rows.length > 0) {
    const { error } = await supabase
      .from("class_homeroom_assignments")
      .upsert(rows, { onConflict: "netri_class_id" });
    if (error) throw error;
  }

  return listHomeroomSettings();
}

// ============================================================================
// PEMETAAN KELAS SISWA BARU (PPDB / KELAS VII — Literasi Baca, Numerik, Soal Cerita)
// ============================================================================

export async function getPlacementSettings(): Promise<PlacementSettings> {
  if (!isSupabaseMode()) {
    return { ...getState().placementSettings };
  }

  const suite = await getProgramSuite();
  const raw = suite.programBk.customSections?.placementSettings;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<PlacementSettings>;
      return { ...DEFAULT_PLACEMENT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_PLACEMENT_SETTINGS };
    }
  }
  return { ...DEFAULT_PLACEMENT_SETTINGS };
}

export async function updatePlacementSettings(
  patch: Partial<PlacementSettings>
): Promise<PlacementSettings> {
  if (!isSupabaseMode()) {
    const st = getState();
    st.placementSettings = { ...st.placementSettings, ...patch };
    return { ...st.placementSettings };
  }

  const suite = await getProgramSuite();
  const current = await getPlacementSettings();
  const next: PlacementSettings = { ...current, ...patch };
  await updateProgramSuite({
    programBk: {
      visionMissionHtml: suite.programBk.visionMissionHtml,
      needDescriptionHtml: suite.programBk.needDescriptionHtml,
      customSections: { placementSettings: JSON.stringify(next) },
    },
  });
  return next;
}

export async function listPlacementQuestions(
  includeInactive = false
): Promise<PlacementQuestion[]> {
  if (!isSupabaseMode()) {
    const list = getState().placementQuestions;
    return (includeInactive ? list : list.filter((q) => q.isActive)).sort(
      (a, b) => a.questionNumber - b.questionNumber
    );
  }

  const supabase = getBkSupabaseClient();
  let query = supabase
    .from("placement_questions")
    .select(
      "id, question_number, category, passage_text, question_text, options_json, correct_option, difficulty, is_active"
    )
    .order("question_number", { ascending: true });
  if (!includeInactive) {
    query = query.eq("is_active", true);
  }
  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    questionNumber: row.question_number,
    category: row.category as PlacementQuestion["category"],
    passageText: row.passage_text ?? "",
    questionText: row.question_text,
    options: (row.options_json ?? []) as PlacementQuestion["options"],
    correctOption: row.correct_option as PlacementQuestion["correctOption"],
    difficulty: (row.difficulty ?? "sedang") as PlacementQuestion["difficulty"],
    isActive: row.is_active,
  }));
}

export async function upsertPlacementQuestion(
  input: PlacementQuestionUpsert
): Promise<PlacementQuestion> {
  if (!isSupabaseMode()) {
    const st = getState();
    if (input.id) {
      const idx = st.placementQuestions.findIndex((q) => q.id === input.id);
      if (idx !== -1) {
        st.placementQuestions[idx] = { ...input, id: input.id };
        return st.placementQuestions[idx];
      }
    }
    const created: PlacementQuestion = { ...input, id: randomUUID() };
    st.placementQuestions.push(created);
    st.placementQuestions.sort((a, b) => a.questionNumber - b.questionNumber);
    return created;
  }

  const supabase = getBkSupabaseClient();
  const school = await getActiveNetriSchool();
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    netri_school_id: school.id,
    question_number: input.questionNumber,
    category: input.category,
    passage_text: input.passageText ?? "",
    question_text: input.questionText,
    options_json: input.options,
    correct_option: input.correctOption,
    difficulty: input.difficulty,
    is_active: input.isActive,
  };

  const { data, error } = await supabase
    .from("placement_questions")
    .upsert(payload, { onConflict: input.id ? "id" : "netri_school_id,question_number" })
    .select(
      "id, question_number, category, passage_text, question_text, options_json, correct_option, difficulty, is_active"
    )
    .single();
  if (error) throw error;

  return {
    id: data.id,
    questionNumber: data.question_number,
    category: data.category as PlacementQuestion["category"],
    passageText: data.passage_text ?? "",
    questionText: data.question_text,
    options: (data.options_json ?? []) as PlacementQuestion["options"],
    correctOption: data.correct_option as PlacementQuestion["correctOption"],
    difficulty: (data.difficulty ?? "sedang") as PlacementQuestion["difficulty"],
    isActive: data.is_active,
  };
}

export async function deletePlacementQuestion(id: string): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getState();
    st.placementQuestions = st.placementQuestions.filter((q) => q.id !== id);
    return { deleted: true, id };
  }
  const supabase = getBkSupabaseClient();
  const { error } = await supabase.from("placement_questions").delete().eq("id", id);
  if (error) throw error;
  return { deleted: true, id };
}

export async function listPlacementSubmissions(): Promise<PlacementSubmission[]> {
  if (!isSupabaseMode()) {
    return [...getState().placementSubmissions].sort(
      (a, b) => b.totalScore - a.totalScore || a.fullName.localeCompare(b.fullName, "id")
    );
  }
  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("placement_submissions")
    .select(
      "id, academic_year, registration_no, full_name, gender, origin_school, screening_json, literasi_score, numerik_score, soal_cerita_score, total_score, correct_count, total_questions, readiness_level, assigned_class_name, counselor_note, submitted_at"
    )
    .order("total_score", { ascending: false });
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    academicYear: row.academic_year,
    registrationNo: row.registration_no,
    fullName: row.full_name,
    gender: row.gender as "L" | "P",
    originSchool: row.origin_school,
    literasiScore: row.literasi_score,
    numerikScore: row.numerik_score,
    soalCeritaScore: row.soal_cerita_score,
    totalScore: row.total_score,
    correctCount: row.correct_count,
    totalQuestions: row.total_questions,
    readinessLevel: row.readiness_level as PlacementSubmission["readinessLevel"],
    screening: (row.screening_json ?? {
      readingFluency: "cukup_lancar",
      studyHabit: "kadang_kadang",
      homeSupport: "didampingi_ortu",
      interestNote: "",
    }) as PlacementSubmission["screening"],
    assignedClassName: row.assigned_class_name,
    counselorNote: row.counselor_note,
    submittedAt: row.submitted_at,
  }));
}

export async function submitPlacementSubmission(input: PlacementSubmitInput) {
  const settings = await getPlacementSettings();
  if (!settings.isOpen) {
    throw new Error("Sesi tes pemetaan siswa baru sedang ditutup oleh Guru BK.");
  }
  if (
    settings.accessCode.trim() &&
    (input.accessCode ?? "").trim().toUpperCase() !==
      settings.accessCode.trim().toUpperCase()
  ) {
    throw new Error("Kode akses PPDB tidak sesuai. Periksa kembali kode dari panitia/Guru BK.");
  }

  const questions = await listPlacementQuestions(false);
  const scored = scorePlacementSubmission(questions, input.answers);

  if (!isSupabaseMode()) {
    const st = getState();
    const existing = st.placementSubmissions.find(
      (s) =>
        s.academicYear === input.academicYear &&
        s.registrationNo.toLowerCase() === input.registrationNo.toLowerCase()
    );
    const record: PlacementSubmission = {
      id: existing?.id ?? randomUUID(),
      academicYear: input.academicYear,
      registrationNo: input.registrationNo,
      fullName: input.fullName,
      gender: input.gender,
      originSchool: input.originSchool,
      literasiScore: scored.literasiScore,
      numerikScore: scored.numerikScore,
      soalCeritaScore: scored.soalCeritaScore,
      totalScore: scored.totalScore,
      correctCount: scored.correctCount,
      totalQuestions: scored.totalQuestions,
      readinessLevel: scored.readinessLevel,
      screening: input.screening,
      assignedClassName: existing?.assignedClassName ?? null,
      counselorNote: existing?.counselorNote ?? null,
      submittedAt: new Date().toISOString(),
    };
    st.placementSubmissions = [
      record,
      ...st.placementSubmissions.filter((s) => s.id !== record.id),
    ];
    return {
      id: record.id,
      fullName: record.fullName,
      registrationNo: record.registrationNo,
      totalQuestions: record.totalQuestions,
      submittedAt: record.submittedAt,
    };
  }

  const supabase = getBkSupabaseClient();
  const school = await getActiveNetriSchool();
  const { data, error } = await supabase
    .from("placement_submissions")
    .upsert(
      {
        netri_school_id: school.id,
        academic_year: input.academicYear,
        registration_no: input.registrationNo,
        full_name: input.fullName,
        gender: input.gender,
        origin_school: input.originSchool,
        answers_json: input.answers,
        screening_json: input.screening,
        literasi_score: scored.literasiScore,
        numerik_score: scored.numerikScore,
        soal_cerita_score: scored.soalCeritaScore,
        total_score: scored.totalScore,
        correct_count: scored.correctCount,
        total_questions: scored.totalQuestions,
        readiness_level: scored.readinessLevel,
        idempotency_key: input.idempotencyKey,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "netri_school_id,academic_year,registration_no" }
    )
    .select("id, full_name, registration_no, total_questions, submitted_at")
    .single();
  if (error) throw error;

  return {
    id: data.id,
    fullName: data.full_name,
    registrationNo: data.registration_no,
    totalQuestions: data.total_questions,
    submittedAt: data.submitted_at,
  };
}

export async function updatePlacementAssignments(
  assignments: Array<{ submissionId: string; assignedClassName: string | null }>
) {
  if (!isSupabaseMode()) {
    const st = getState();
    const map = new Map(assignments.map((a) => [a.submissionId, a.assignedClassName]));
    st.placementSubmissions = st.placementSubmissions.map((s) =>
      map.has(s.id) ? { ...s, assignedClassName: map.get(s.id) ?? null } : s
    );
    const settings = st.placementSettings;
    return {
      submissions: await listPlacementSubmissions(),
      classSummaries: computePlacementClassSummaries(
        st.placementSubmissions,
        generateClassNames(settings.targetClassCount)
      ),
    };
  }

  const supabase = getBkSupabaseClient();
  for (const a of assignments) {
    const { error } = await supabase
      .from("placement_submissions")
      .update({ assigned_class_name: a.assignedClassName })
      .eq("id", a.submissionId);
    if (error) throw error;
  }

  const [submissions, settings] = await Promise.all([
    listPlacementSubmissions(),
    getPlacementSettings(),
  ]);
  return {
    submissions,
    classSummaries: computePlacementClassSummaries(
      submissions,
      generateClassNames(settings.targetClassCount)
    ),
  };
}

export async function updatePlacementSubmission(
  id: string,
  patch: { assignedClassName?: string | null; counselorNote?: string | null }
) {
  if (!isSupabaseMode()) {
    const st = getState();
    const target = st.placementSubmissions.find((s) => s.id === id);
    if (!target) throw new EntityNotFoundError("Data peserta pemetaan tidak ditemukan.");
    if (patch.assignedClassName !== undefined) {
      target.assignedClassName = patch.assignedClassName;
    }
    if (patch.counselorNote !== undefined) {
      target.counselorNote = patch.counselorNote;
    }
    return target;
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("placement_submissions")
    .update({
      ...(patch.assignedClassName !== undefined
        ? { assigned_class_name: patch.assignedClassName }
        : {}),
      ...(patch.counselorNote !== undefined ? { counselor_note: patch.counselorNote } : {}),
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new EntityNotFoundError("Data peserta pemetaan tidak ditemukan.");
  const all = await listPlacementSubmissions();
  return all.find((s) => s.id === id) ?? null;
}

export async function deletePlacementSubmission(id: string): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getState();
    st.placementSubmissions = st.placementSubmissions.filter((s) => s.id !== id);
    return { deleted: true, id };
  }
  const supabase = getBkSupabaseClient();
  const { error } = await supabase.from("placement_submissions").delete().eq("id", id);
  if (error) throw error;
  return { deleted: true, id };
}
