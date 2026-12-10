import { randomUUID } from "node:crypto";
import type {
  EvaluationRole,
  ServiceDocumentCategory,
  ServiceDocumentCreateInput,
  ServiceEvaluationSubmitInput,
  SociometrySubmitInput,
  SupportAssessmentResult,
  SupportAssessmentSubmitInput,
  SupportInstrumentType,
} from "@/contracts";
import {
  MOCK_ATTENDANCE_ALERTS,
  MOCK_NETRI_CLASSES,
  MOCK_NETRI_SCHOOL,
  MOCK_NETRI_STUDENTS,
} from "./mock-netri-seed";
import { EntityNotFoundError } from "@/core/api/response";
import {
  getImuPdDataset,
  listCasesAndLetters,
  listCounselingRequests,
} from "./bk-store";
import {
  getActiveNetriSchool,
  getBkSupabaseClient,
  getStudentAttendanceAlertFromSupabase,
  getStudentByIdFromSupabase,
  getStudentsMapByIdsFromSupabase,
  isSupabaseMode,
  listClassStudentsFromSupabase,
  listNetriClassesFromSupabase,
} from "./supabase-admin";
import { scoreSupportAssessmentSmp } from "@/core/domain/smp-instruments";
import {
  buildClassSociogram,
  type SociometryRawResponse,
} from "@/core/domain/sociometry-engine";
import { findSmpDocumentModule } from "@/core/domain/smp-document-catalog";
import { decryptSensitiveText, encryptSensitiveText } from "@/core/security/crypto";

const DEV_MOCK_HEX_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function getRuntimeKey(): string {
  const envKey = process.env.BK_ENCRYPTION_KEY;
  if (envKey && /^[0-9a-fA-F]{64}$/.test(envKey.trim())) {
    return envKey.trim();
  }
  if (isSupabaseMode()) {
    throw new Error("BK_ENCRYPTION_KEY (64 hex) wajib diisi saat BK_DATA_MODE=supabase.");
  }
  return DEV_MOCK_HEX_KEY;
}

function safeDecrypt(ciphertext: string | null | undefined, key: string): string {
  if (!ciphertext) return "";
  try {
    return decryptSensitiveText(ciphertext, key);
  } catch {
    return "[Catatan terenkripsi tidak dapat didekripsi pada kunci saat ini]";
  }
}

export interface StoredSupportResponse {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  gradeLevel: "VII" | "VIII" | "IX";
  instrumentType: SupportInstrumentType;
  academicYear: string;
  answers: Record<string, number>;
  result: SupportAssessmentResult;
  idempotencyKey: string;
  submittedAt: string;
}

export interface StoredSociometryRecord extends SociometryRawResponse {
  id: string;
  classId: string;
  academicYear: string;
  reasonsEnc: string | null;
  idempotencyKey: string;
}

export interface StoredEvaluationRecord {
  id: string;
  role: EvaluationRole;
  academicYear: string;
  respondentLabel: string;
  scores: Record<string, number>;
  averageScore: number;
  commentText: string;
  idempotencyKey: string;
  submittedAt: string;
}

export interface DecryptedServiceDocument {
  id: string;
  moduleSlug: string;
  category: ServiceDocumentCategory;
  title: string;
  targetSubject: string;
  documentDate: string;
  fields: Record<string, string>;
  confidentialNotes: string;
  createdAt: string;
}

export interface StoredServiceDocument {
  id: string;
  moduleSlug: string;
  category: ServiceDocumentCategory;
  title: string;
  targetSubject: string;
  documentDate: string;
  fields: Record<string, string>;
  confidentialNotesEnc: string | null;
  idempotencyKey: string;
  createdAt: string;
}

interface BkFase3MemoryState {
  supportResponses: StoredSupportResponse[];
  sociometryRecords: StoredSociometryRecord[];
  evaluations: StoredEvaluationRecord[];
  serviceDocuments: StoredServiceDocument[];
}

function findStudentMock(studentId: string) {
  const student = MOCK_NETRI_STUDENTS.find((s) => s.id === studentId);
  if (!student) throw new Error("Data siswa tidak ditemukan.");
  return student;
}

function createInitialFase3State(): BkFase3MemoryState {
  const key = getRuntimeKey();
  const s1 = MOCK_NETRI_STUDENTS[0];
  const s2 = MOCK_NETRI_STUDENTS[1];
  const s3 = MOCK_NETRI_STUDENTS[2];
  const s4 = MOCK_NETRI_STUDENTS[3];
  const s5 = MOCK_NETRI_STUDENTS[4];
  const s6 = MOCK_NETRI_STUDENTS[5];

  const r5Answers = {
    "1": 4, "2": 4, "3": 3, "4": 4, "5": 1, "6": 2,
    "7": 2, "8": 2, "9": 3, "10": 2, "11": 2, "12": 1,
  };
  const r6Answers = {
    "1": 1, "2": 2, "3": 4, "4": 4, "5": 3, "6": 2,
    "7": 4, "8": 4, "9": 3, "10": 2, "11": 3, "12": 2,
  };
  const vak1Answers = {
    "1": 4, "2": 4, "3": 3, "4": 4, "5": 2, "6": 2,
    "7": 2, "8": 2, "9": 3, "10": 3, "11": 2, "12": 2,
  };
  const mi2Answers = {
    "1": 4, "2": 2, "3": 3, "4": 2, "5": 4, "6": 4, "7": 3, "8": 3,
  };
  const pers5Answers = {
    "1": 2, "2": 2, "3": 4, "4": 4, "5": 2, "6": 1, "7": 3, "8": 2,
  };

  const supportResponses: StoredSupportResponse[] = [
    {
      id: "f3000000-0000-4000-8000-000000000001",
      studentId: s5.id,
      studentName: s5.fullName,
      classId: s5.classId,
      className: s5.className,
      gradeLevel: s5.gradeLevel,
      instrumentType: "riasec",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      answers: r5Answers,
      result: scoreSupportAssessmentSmp("riasec", r5Answers),
      idempotencyKey: "f3100000-0000-4000-8000-000000000001",
      submittedAt: "2026-08-19T08:00:00.000Z",
    },
    {
      id: "f3000000-0000-4000-8000-000000000002",
      studentId: s6.id,
      studentName: s6.fullName,
      classId: s6.classId,
      className: s6.className,
      gradeLevel: s6.gradeLevel,
      instrumentType: "riasec",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      answers: r6Answers,
      result: scoreSupportAssessmentSmp("riasec", r6Answers),
      idempotencyKey: "f3100000-0000-4000-8000-000000000002",
      submittedAt: "2026-08-19T08:10:00.000Z",
    },
    {
      id: "f3000000-0000-4000-8000-000000000003",
      studentId: s1.id,
      studentName: s1.fullName,
      classId: s1.classId,
      className: s1.className,
      gradeLevel: s1.gradeLevel,
      instrumentType: "vak",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      answers: vak1Answers,
      result: scoreSupportAssessmentSmp("vak", vak1Answers),
      idempotencyKey: "f3100000-0000-4000-8000-000000000003",
      submittedAt: "2026-08-19T08:20:00.000Z",
    },
    {
      id: "f3000000-0000-4000-8000-000000000004",
      studentId: s2.id,
      studentName: s2.fullName,
      classId: s2.classId,
      className: s2.className,
      gradeLevel: s2.gradeLevel,
      instrumentType: "multiple_intelligence",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      answers: mi2Answers,
      result: scoreSupportAssessmentSmp("multiple_intelligence", mi2Answers),
      idempotencyKey: "f3100000-0000-4000-8000-000000000004",
      submittedAt: "2026-08-19T08:30:00.000Z",
    },
    {
      id: "f3000000-0000-4000-8000-000000000005",
      studentId: s5.id,
      studentName: s5.fullName,
      classId: s5.classId,
      className: s5.className,
      gradeLevel: s5.gradeLevel,
      instrumentType: "personality",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      answers: pers5Answers,
      result: scoreSupportAssessmentSmp("personality", pers5Answers),
      idempotencyKey: "f3100000-0000-4000-8000-000000000005",
      submittedAt: "2026-08-19T08:40:00.000Z",
    },
  ];

  const sociometryRecords: StoredSociometryRecord[] = [
    {
      id: "s3000000-0000-4000-8000-000000000001",
      studentId: s1.id,
      classId: s1.classId,
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      positivePeerIds: [s2.id],
      negativePeerIds: [],
      positiveReason: "Sangat ramah dan suka membantu saat belajar kelompok.",
      reasonsEnc: encryptSensitiveText("Sangat ramah dan suka membantu saat belajar kelompok.", key),
      idempotencyKey: "s3100000-0000-4000-8000-000000000001",
      submittedAt: "2026-08-20T09:00:00.000Z",
    },
    {
      id: "s3000000-0000-4000-8000-000000000002",
      studentId: s2.id,
      classId: s2.classId,
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      positivePeerIds: [s1.id],
      negativePeerIds: [],
      positiveReason: "Kompak saat mengerjakan tugas proyek IPA.",
      reasonsEnc: encryptSensitiveText("Kompak saat mengerjakan tugas proyek IPA.", key),
      idempotencyKey: "s3100000-0000-4000-8000-000000000002",
      submittedAt: "2026-08-20T09:05:00.000Z",
    },
    {
      id: "s3000000-0000-4000-8000-000000000003",
      studentId: s3.id,
      classId: s3.classId,
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      positivePeerIds: [s4.id],
      negativePeerIds: [],
      positiveReason: "Rajin dan fokus berdiskusi.",
      reasonsEnc: encryptSensitiveText("Rajin dan fokus berdiskusi.", key),
      idempotencyKey: "s3100000-0000-4000-8000-000000000003",
      submittedAt: "2026-08-20T09:10:00.000Z",
    },
    {
      id: "s3000000-0000-4000-8000-000000000004",
      studentId: s6.id,
      classId: s6.classId,
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      positivePeerIds: [s5.id],
      negativePeerIds: [],
      positiveReason: "Tegas memimpin tugas kelompok.",
      reasonsEnc: encryptSensitiveText("Tegas memimpin tugas kelompok.", key),
      idempotencyKey: "s3100000-0000-4000-8000-000000000004",
      submittedAt: "2026-08-20T09:15:00.000Z",
    },
  ];

  const evaluations: StoredEvaluationRecord[] = [
    {
      id: "e3000000-0000-4000-8000-000000000001",
      role: "siswa",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      respondentLabel: "Siswa Kelas IX-A (Anonim)",
      scores: { q1: 4, q2: 4, q3: 3, q4: 4 },
      averageScore: 3.75,
      commentText: "Penjelasan Guru BK mudah dipahami dan sangat membantu memilih SMA/SMK.",
      idempotencyKey: "e3100000-0000-4000-8000-000000000001",
      submittedAt: "2026-08-22T10:00:00.000Z",
    },
    {
      id: "e3000000-0000-4000-8000-000000000002",
      role: "orang_tua",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      respondentLabel: "Wali Murid Kelas VII-A",
      scores: { q1: 4, q2: 4, q3: 4, q4: 3 },
      averageScore: 3.75,
      commentText: "Terima kasih atas komunikasi cepat mengenai kehadiran anak kami.",
      idempotencyKey: "e3100000-0000-4000-8000-000000000002",
      submittedAt: "2026-08-23T11:00:00.000Z",
    },
    {
      id: "e3000000-0000-4000-8000-000000000003",
      role: "kepala_guru",
      academicYear: MOCK_NETRI_SCHOOL.activeAcademicYear,
      respondentLabel: "Rina Marlina, M.Pd (Wali Kelas IX-A)",
      scores: { q1: 4, q2: 4, q3: 4, q4: 4 },
      averageScore: 4.0,
      commentText: "Kolaborasi penanganan siswa dan pemetaan karir kelas IX sangat tertib.",
      idempotencyKey: "e3100000-0000-4000-8000-000000000003",
      submittedAt: "2026-08-24T09:30:00.000Z",
    },
  ];

  const serviceDocuments: StoredServiceDocument[] = [
    {
      id: "d3000000-0000-4000-8000-000000000001",
      moduleSlug: "laporan-kunjungan-rumah",
      category: "responsif",
      title: "Laporan Kunjungan Rumah — Dimas Saputra (IX-A)",
      targetSubject: "Dimas Saputra (Kelas IX-A)",
      documentDate: "2026-08-26",
      fields: {
        alamat: "Jl. Raya Cibungbulang Km 18, Kab. Bogor",
        pihakDitemui: "Bapak Agus Saputra (Ayah Kandung)",
        temuan:
          "Jarak tempuh rumah cukup jauh dan orang tua bekerja sejak subuh sehingga pengawasan bangun pagi kurang optimal.",
        kesepakatan:
          "Orang tua menyiapkan alarm serta berkoordinasi langsung dengan wali kelas dan Guru BK setiap pagi selama 2 minggu ke depan.",
      },
      confidentialNotesEnc: encryptSensitiveText(
        "Keluarga sangat kooperatif dan menyambut baik pendampingan sekolah.",
        key
      ),
      idempotencyKey: "d3100000-0000-4000-8000-000000000001",
      createdAt: "2026-08-26T14:00:00.000Z",
    },
  ];

  return {
    supportResponses,
    sociometryRecords,
    evaluations,
    serviceDocuments,
  };
}

const globalForFase3 = globalThis as typeof globalThis & {
  __bkFase3State?: BkFase3MemoryState;
};

function getFase3State(): BkFase3MemoryState {
  if (!globalForFase3.__bkFase3State) {
    globalForFase3.__bkFase3State = createInitialFase3State();
  }
  return globalForFase3.__bkFase3State;
}

export async function listSupportAssessments(
  type?: SupportInstrumentType
): Promise<StoredSupportResponse[]> {
  if (!isSupabaseMode()) {
    const rows = getFase3State().supportResponses;
    return type ? rows.filter((r) => r.instrumentType === type) : [...rows];
  }

  const supabase = getBkSupabaseClient();
  let query = supabase
    .from("support_assessment_responses")
    .select(
      "id, netri_student_id, netri_class_id, instrument_type, academic_year, answers_json, result_json, idempotency_key, submitted_at"
    )
    .order("submitted_at", { ascending: false });

  if (type) {
    query = query.eq("instrument_type", type);
  }

  const { data, error } = await query;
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
      gradeLevel: stu?.gradeLevel ?? "VII",
      instrumentType: row.instrument_type as SupportInstrumentType,
      academicYear: row.academic_year,
      answers: (row.answers_json ?? {}) as Record<string, number>,
      result: row.result_json as SupportAssessmentResult,
      idempotencyKey: row.idempotency_key,
      submittedAt: row.submitted_at,
    };
  });
}

export async function submitSupportAssessment(
  input: SupportAssessmentSubmitInput
): Promise<StoredSupportResponse> {
  if (!isSupabaseMode()) {
    const st = getFase3State();
    const existing = st.supportResponses.find(
      (r) => r.idempotencyKey === input.idempotencyKey
    );
    if (existing) return existing;

    const student = findStudentMock(input.studentId);
    const result = scoreSupportAssessmentSmp(input.instrumentType, input.answers);

    const created: StoredSupportResponse = {
      id: randomUUID(),
      studentId: student.id,
      studentName: student.fullName,
      classId: student.classId,
      className: student.className,
      gradeLevel: student.gradeLevel,
      instrumentType: input.instrumentType,
      academicYear: input.academicYear,
      answers: input.answers,
      result,
      idempotencyKey: input.idempotencyKey,
      submittedAt: new Date().toISOString(),
    };

    st.supportResponses = [
      created,
      ...st.supportResponses.filter(
        (r) =>
          !(
            r.studentId === student.id &&
            r.instrumentType === input.instrumentType &&
            r.academicYear === input.academicYear
          )
      ),
    ];

    return created;
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: existErr } = await supabase
    .from("support_assessment_responses")
    .select(
      "id, netri_student_id, netri_class_id, instrument_type, academic_year, answers_json, result_json, idempotency_key, submitted_at"
    )
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existErr) throw existErr;
  if (existing) {
    const stu = await getStudentByIdFromSupabase(existing.netri_student_id);
    return {
      id: existing.id,
      studentId: stu.id,
      studentName: stu.fullName,
      classId: stu.classId,
      className: stu.className,
      gradeLevel: stu.gradeLevel,
      instrumentType: existing.instrument_type as SupportInstrumentType,
      academicYear: existing.academic_year,
      answers: existing.answers_json as Record<string, number>,
      result: existing.result_json as SupportAssessmentResult,
      idempotencyKey: existing.idempotency_key,
      submittedAt: existing.submitted_at,
    };
  }

  const student = await getStudentByIdFromSupabase(input.studentId);
  const result = scoreSupportAssessmentSmp(input.instrumentType, input.answers);

  const { data: saved, error } = await supabase
    .from("support_assessment_responses")
    .upsert(
      {
        netri_school_id: student.schoolId,
        netri_student_id: student.id,
        netri_class_id: student.classId,
        instrument_type: input.instrumentType,
        academic_year: input.academicYear,
        answers_json: input.answers,
        result_json: result,
        idempotency_key: input.idempotencyKey,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "netri_student_id,instrument_type,academic_year" }
    )
    .select("id, submitted_at")
    .single();

  if (error) throw error;

  return {
    id: saved.id,
    studentId: student.id,
    studentName: student.fullName,
    classId: student.classId,
    className: student.className,
    gradeLevel: student.gradeLevel,
    instrumentType: input.instrumentType,
    academicYear: input.academicYear,
    answers: input.answers,
    result,
    idempotencyKey: input.idempotencyKey,
    submittedAt: saved.submitted_at,
  };
}

export async function updateSupportAssessment(
  id: string,
  patch: { smpRecommendation: string }
): Promise<{ id: string; smpRecommendation: string }> {
  const cleanRec = patch.smpRecommendation.trim();
  if (!isSupabaseMode()) {
    const st = getFase3State();
    const target = st.supportResponses.find((r) => r.id === id);
    if (!target) {
      throw new EntityNotFoundError("Respons instrumen pendukung tidak ditemukan.");
    }
    target.result = {
      ...target.result,
      smpRecommendation: cleanRec,
    };
    return { id: target.id, smpRecommendation: cleanRec };
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: findErr } = await supabase
    .from("support_assessment_responses")
    .select("id, result_json")
    .eq("id", id)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!existing) {
    throw new EntityNotFoundError("Respons instrumen pendukung tidak ditemukan.");
  }

  const currentResult = (existing.result_json ?? {}) as SupportAssessmentResult;
  const nextResult: SupportAssessmentResult = {
    ...currentResult,
    smpRecommendation: cleanRec,
  };

  const { error } = await supabase
    .from("support_assessment_responses")
    .update({ result_json: nextResult })
    .eq("id", id);

  if (error) throw error;
  return { id: existing.id, smpRecommendation: cleanRec };
}

export async function deleteSupportAssessment(
  id: string
): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getFase3State();
    const before = st.supportResponses.length;
    st.supportResponses = st.supportResponses.filter((r) => r.id !== id);
    if (st.supportResponses.length === before) {
      throw new EntityNotFoundError("Respons instrumen pendukung tidak ditemukan.");
    }
    return { deleted: true, id };
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("support_assessment_responses")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new EntityNotFoundError("Respons instrumen pendukung tidak ditemukan.");
  }
  return { deleted: true, id: data.id };
}

export async function getSociometryByClass(classId?: string) {
  if (!isSupabaseMode()) {
    const targetClass =
      MOCK_NETRI_CLASSES.find((c) => c.id === classId) ?? MOCK_NETRI_CLASSES[0];
    const classStudents = MOCK_NETRI_STUDENTS.filter(
      (s) => s.classId === targetClass.id
    );
    const rawResponses = getFase3State().sociometryRecords.filter(
      (r) => r.classId === targetClass.id
    );

    const sociogram = buildClassSociogram(
      targetClass.id,
      classStudents,
      rawResponses
    );

    return {
      selectedClass: targetClass,
      classes: [...MOCK_NETRI_CLASSES],
      sociogram,
    };
  }

  const classes = await listNetriClassesFromSupabase();
  if (classes.length === 0) {
    throw new Error("Belum ada kelas aktif yang ditemukan di Netri SMS.");
  }

  const targetClass = classes.find((c) => c.id === classId) ?? classes[0];
  const supabase = getBkSupabaseClient();
  const key = getRuntimeKey();

  const [classStudents, socioRes] = await Promise.all([
    listClassStudentsFromSupabase(targetClass.id),
    supabase
      .from("sociometry_responses")
      .select(
        "id, netri_student_id, netri_class_id, academic_year, positive_peer_ids, negative_peer_ids, reasons_enc, idempotency_key, submitted_at"
      )
      .eq("netri_class_id", targetClass.id)
      .order("submitted_at", { ascending: false }),
  ]);

  if (socioRes.error) throw socioRes.error;

  const rawResponses: SociometryRawResponse[] = (socioRes.data ?? []).map((row) => {
    const reasons = safeDecrypt(row.reasons_enc, key);
    return {
      studentId: row.netri_student_id,
      positivePeerIds: Array.isArray(row.positive_peer_ids)
        ? row.positive_peer_ids
        : [],
      negativePeerIds: Array.isArray(row.negative_peer_ids)
        ? row.negative_peer_ids
        : [],
      positiveReason: reasons || undefined,
      submittedAt: row.submitted_at,
    };
  });

  const sociogram = buildClassSociogram(
    targetClass.id,
    classStudents,
    rawResponses
  );

  return {
    selectedClass: targetClass,
    classes,
    sociogram,
  };
}

export async function submitSociometry(input: SociometrySubmitInput) {
  const key = getRuntimeKey();

  if (!isSupabaseMode()) {
    const st = getFase3State();
    const existing = st.sociometryRecords.find(
      (r) => r.idempotencyKey === input.idempotencyKey
    );
    if (existing) return existing;

    const student = findStudentMock(input.studentId);
    const combinedReason = [input.positiveReason, input.negativeReason]
      .filter(Boolean)
      .join(" | ");

    const created: StoredSociometryRecord = {
      id: randomUUID(),
      studentId: student.id,
      classId: student.classId,
      academicYear: input.academicYear,
      positivePeerIds: input.positivePeerIds,
      negativePeerIds: input.negativePeerIds,
      positiveReason: input.positiveReason,
      negativeReason: input.negativeReason,
      reasonsEnc: combinedReason ? encryptSensitiveText(combinedReason, key) : null,
      idempotencyKey: input.idempotencyKey,
      submittedAt: new Date().toISOString(),
    };

    st.sociometryRecords = [
      created,
      ...st.sociometryRecords.filter(
        (r) =>
          !(
            r.studentId === student.id &&
            r.classId === student.classId &&
            r.academicYear === input.academicYear
          )
      ),
    ];

    return created;
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: existErr } = await supabase
    .from("sociometry_responses")
    .select("id, netri_student_id, netri_class_id, academic_year, submitted_at")
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existErr) throw existErr;
  if (existing) {
    return {
      id: existing.id,
      studentId: existing.netri_student_id,
      classId: existing.netri_class_id,
      academicYear: existing.academic_year,
      submittedAt: existing.submitted_at,
    };
  }

  const student = await getStudentByIdFromSupabase(input.studentId);
  const combinedReason = [input.positiveReason, input.negativeReason]
    .filter(Boolean)
    .join(" | ");

  const { data: saved, error } = await supabase
    .from("sociometry_responses")
    .upsert(
      {
        netri_school_id: student.schoolId,
        netri_student_id: student.id,
        netri_class_id: student.classId,
        academic_year: input.academicYear,
        positive_peer_ids: input.positivePeerIds,
        negative_peer_ids: input.negativePeerIds,
        reasons_enc: combinedReason ? encryptSensitiveText(combinedReason, key) : null,
        idempotency_key: input.idempotencyKey,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "netri_student_id,netri_class_id,academic_year" }
    )
    .select("id, submitted_at")
    .single();

  if (error) throw error;

  return {
    id: saved.id,
    studentId: student.id,
    classId: student.classId,
    academicYear: input.academicYear,
    submittedAt: saved.submitted_at,
  };
}

export async function deleteSociometryResponse(
  studentId: string,
  classId?: string
): Promise<{ deleted: true; studentId: string }> {
  if (!isSupabaseMode()) {
    const st = getFase3State();
    const before = st.sociometryRecords.length;
    st.sociometryRecords = st.sociometryRecords.filter(
      (r) =>
        !(
          r.studentId === studentId &&
          (classId ? r.classId === classId : true)
        )
    );
    if (st.sociometryRecords.length === before) {
      throw new EntityNotFoundError("Isian sosiometri siswa tidak ditemukan.");
    }
    return { deleted: true, studentId };
  }

  const supabase = getBkSupabaseClient();
  let query = supabase
    .from("sociometry_responses")
    .delete()
    .eq("netri_student_id", studentId);
  if (classId) {
    query = query.eq("netri_class_id", classId);
  }
  const { data, error } = await query.select("id");
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new EntityNotFoundError("Isian sosiometri siswa tidak ditemukan.");
  }
  return { deleted: true, studentId };
}

function summarizeEvaluationsByRole(items: StoredEvaluationRecord[]) {
  const roles: readonly EvaluationRole[] = ["siswa", "orang_tua", "kepala_guru"];

  const summaryByRole = roles.map((role) => {
    const group = items.filter((e) => e.role === role);
    const avg =
      group.length > 0
        ? Number(
            (
              group.reduce((acc, g) => acc + g.averageScore, 0) / group.length
            ).toFixed(2)
          )
        : 0;
    return {
      role,
      respondentCount: group.length,
      averageScore: avg,
      percentage: Math.round((avg / 4) * 100),
    };
  });

  return { items, summaryByRole };
}

export async function listServiceEvaluations() {
  if (!isSupabaseMode()) {
    return summarizeEvaluationsByRole([...getFase3State().evaluations]);
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("service_evaluations")
    .select(
      "id, role, academic_year, respondent_label, scores_json, average_score, comment_text, idempotency_key, submitted_at"
    )
    .order("submitted_at", { ascending: false });

  if (error) throw error;

  const items: StoredEvaluationRecord[] = (data ?? []).map((row) => ({
    id: row.id,
    role: row.role as EvaluationRole,
    academicYear: row.academic_year,
    respondentLabel: row.respondent_label,
    scores: (row.scores_json ?? {}) as Record<string, number>,
    averageScore: Number(row.average_score),
    commentText: row.comment_text ?? "",
    idempotencyKey: row.idempotency_key,
    submittedAt: row.submitted_at,
  }));

  return summarizeEvaluationsByRole(items);
}

export async function submitServiceEvaluation(
  input: ServiceEvaluationSubmitInput
): Promise<StoredEvaluationRecord> {
  const scoreVals = Object.values(input.scores);
  const avg =
    scoreVals.length > 0
      ? Number(
          (
            scoreVals.reduce((acc, v) => acc + v, 0) / scoreVals.length
          ).toFixed(2)
        )
      : 0;

  if (!isSupabaseMode()) {
    const st = getFase3State();
    const existing = st.evaluations.find(
      (e) => e.idempotencyKey === input.idempotencyKey
    );
    if (existing) return existing;

    const created: StoredEvaluationRecord = {
      id: randomUUID(),
      role: input.role,
      academicYear: input.academicYear,
      respondentLabel: input.respondentLabel,
      scores: input.scores,
      averageScore: avg,
      commentText: input.commentText ?? "",
      idempotencyKey: input.idempotencyKey,
      submittedAt: new Date().toISOString(),
    };

    st.evaluations = [created, ...st.evaluations];
    return created;
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: existErr } = await supabase
    .from("service_evaluations")
    .select(
      "id, role, academic_year, respondent_label, scores_json, average_score, comment_text, idempotency_key, submitted_at"
    )
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existErr) throw existErr;
  if (existing) {
    return {
      id: existing.id,
      role: existing.role as EvaluationRole,
      academicYear: existing.academic_year,
      respondentLabel: existing.respondent_label,
      scores: existing.scores_json as Record<string, number>,
      averageScore: Number(existing.average_score),
      commentText: existing.comment_text ?? "",
      idempotencyKey: existing.idempotency_key,
      submittedAt: existing.submitted_at,
    };
  }

  const school = await getActiveNetriSchool();
  const { data: created, error } = await supabase
    .from("service_evaluations")
    .insert({
      netri_school_id: school.id,
      role: input.role,
      academic_year: input.academicYear,
      respondent_label: input.respondentLabel,
      scores_json: input.scores,
      average_score: avg,
      comment_text: input.commentText ?? "",
      idempotency_key: input.idempotencyKey,
    })
    .select(
      "id, role, academic_year, respondent_label, scores_json, average_score, comment_text, idempotency_key, submitted_at"
    )
    .single();

  if (error) throw error;

  return {
    id: created.id,
    role: created.role as EvaluationRole,
    academicYear: created.academic_year,
    respondentLabel: created.respondent_label,
    scores: created.scores_json as Record<string, number>,
    averageScore: Number(created.average_score),
    commentText: created.comment_text ?? "",
    idempotencyKey: created.idempotency_key,
    submittedAt: created.submitted_at,
  };
}

export async function updateServiceEvaluation(
  id: string,
  patch: {
    respondentLabel?: string;
    commentText?: string;
    averageScore?: number;
  }
): Promise<StoredEvaluationRecord> {
  if (!isSupabaseMode()) {
    const st = getFase3State();
    const target = st.evaluations.find((e) => e.id === id);
    if (!target) {
      throw new EntityNotFoundError("Data penilaian pelayanan tidak ditemukan.");
    }
    if (patch.respondentLabel !== undefined) {
      target.respondentLabel = patch.respondentLabel.trim();
    }
    if (patch.commentText !== undefined) {
      target.commentText = patch.commentText.trim();
    }
    if (patch.averageScore !== undefined) {
      target.averageScore = Number(patch.averageScore.toFixed(2));
    }
    return target;
  }

  const supabase = getBkSupabaseClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.respondentLabel !== undefined) {
    dbPatch.respondent_label = patch.respondentLabel.trim();
  }
  if (patch.commentText !== undefined) {
    dbPatch.comment_text = patch.commentText.trim();
  }
  if (patch.averageScore !== undefined) {
    dbPatch.average_score = Number(patch.averageScore.toFixed(2));
  }

  const { data: updated, error } = await supabase
    .from("service_evaluations")
    .update(dbPatch)
    .eq("id", id)
    .select(
      "id, role, academic_year, respondent_label, scores_json, average_score, comment_text, idempotency_key, submitted_at"
    )
    .maybeSingle();

  if (error) throw error;
  if (!updated) {
    throw new EntityNotFoundError("Data penilaian pelayanan tidak ditemukan.");
  }

  return {
    id: updated.id,
    role: updated.role as EvaluationRole,
    academicYear: updated.academic_year,
    respondentLabel: updated.respondent_label,
    scores: (updated.scores_json ?? {}) as Record<string, number>,
    averageScore: Number(updated.average_score),
    commentText: updated.comment_text ?? "",
    idempotencyKey: updated.idempotency_key,
    submittedAt: updated.submitted_at,
  };
}

export async function deleteServiceEvaluation(
  id: string
): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getFase3State();
    const before = st.evaluations.length;
    st.evaluations = st.evaluations.filter((e) => e.id !== id);
    if (st.evaluations.length === before) {
      throw new EntityNotFoundError("Data penilaian pelayanan tidak ditemukan.");
    }
    return { deleted: true, id };
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("service_evaluations")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new EntityNotFoundError("Data penilaian pelayanan tidak ditemukan.");
  }
  return { deleted: true, id: data.id };
}

export async function listServiceDocuments(moduleSlug?: string) {
  const key = getRuntimeKey();

  if (!isSupabaseMode()) {
    const docs = getFase3State().serviceDocuments.filter((d) =>
      moduleSlug ? d.moduleSlug === moduleSlug : true
    );

    return docs.map((d) => ({
      id: d.id,
      moduleSlug: d.moduleSlug,
      category: d.category,
      title: d.title,
      targetSubject: d.targetSubject,
      documentDate: d.documentDate,
      fields: d.fields,
      confidentialNotes: safeDecrypt(d.confidentialNotesEnc, key),
      createdAt: d.createdAt,
    }));
  }

  const supabase = getBkSupabaseClient();
  let query = supabase
    .from("service_documents")
    .select(
      "id, module_slug, category, title, target_subject, document_date, payload_json, confidential_notes_enc, created_at"
    )
    .order("document_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (moduleSlug) {
    query = query.eq("module_slug", moduleSlug);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    moduleSlug: row.module_slug,
    category: row.category as ServiceDocumentCategory,
    title: row.title,
    targetSubject: row.target_subject,
    documentDate: row.document_date,
    fields: (row.payload_json ?? {}) as Record<string, string>,
    confidentialNotes: safeDecrypt(row.confidential_notes_enc, key),
    createdAt: row.created_at,
  }));
}

export async function createServiceDocument(input: ServiceDocumentCreateInput) {
  const mod = findSmpDocumentModule(input.moduleSlug);
  const key = getRuntimeKey();
  const category = mod?.category ?? "responsif";

  if (!isSupabaseMode()) {
    const st = getFase3State();
    const existing = st.serviceDocuments.find(
      (d) => d.idempotencyKey === input.idempotencyKey
    );
    if (existing) return existing;

    const created: StoredServiceDocument = {
      id: randomUUID(),
      moduleSlug: input.moduleSlug,
      category,
      title: input.title,
      targetSubject: input.targetSubject,
      documentDate: input.documentDate,
      fields: input.fields,
      confidentialNotesEnc: input.confidentialNotes?.trim()
        ? encryptSensitiveText(input.confidentialNotes.trim(), key)
        : null,
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date().toISOString(),
    };

    st.serviceDocuments = [created, ...st.serviceDocuments];
    return created;
  }

  const supabase = getBkSupabaseClient();
  const { data: existing, error: existErr } = await supabase
    .from("service_documents")
    .select(
      "id, module_slug, category, title, target_subject, document_date, payload_json, confidential_notes_enc, created_at"
    )
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existErr) throw existErr;
  if (existing) {
    return {
      id: existing.id,
      moduleSlug: existing.module_slug,
      category: existing.category as ServiceDocumentCategory,
      title: existing.title,
      targetSubject: existing.target_subject,
      documentDate: existing.document_date,
      fields: (existing.payload_json ?? {}) as Record<string, string>,
      confidentialNotes: safeDecrypt(existing.confidential_notes_enc, key),
      createdAt: existing.created_at,
    };
  }

  const school = await getActiveNetriSchool();
  const confidentialNotesEnc = input.confidentialNotes?.trim()
    ? encryptSensitiveText(input.confidentialNotes.trim(), key)
    : null;

  const { data: created, error } = await supabase
    .from("service_documents")
    .insert({
      netri_school_id: school.id,
      module_slug: input.moduleSlug,
      category,
      title: input.title,
      target_subject: input.targetSubject,
      document_date: input.documentDate,
      payload_json: input.fields,
      confidential_notes_enc: confidentialNotesEnc,
      idempotency_key: input.idempotencyKey,
    })
    .select(
      "id, module_slug, category, title, target_subject, document_date, payload_json, created_at"
    )
    .single();

  if (error) throw error;

  return {
    id: created.id,
    moduleSlug: created.module_slug,
    category: created.category as ServiceDocumentCategory,
    title: created.title,
    targetSubject: created.target_subject,
    documentDate: created.document_date,
    fields: (created.payload_json ?? {}) as Record<string, string>,
    confidentialNotes: input.confidentialNotes?.trim() ?? "",
    createdAt: created.created_at,
  };
}

export async function updateServiceDocument(
  id: string,
  patch: {
    targetSubject?: string;
    documentDate?: string;
    fields?: Record<string, string>;
    confidentialNotes?: string;
  }
) {
  const key = getRuntimeKey();

  if (!isSupabaseMode()) {
    const st = getFase3State();
    const target = st.serviceDocuments.find((d) => d.id === id);
    if (!target) {
      throw new EntityNotFoundError("Arsip dokumen layanan tidak ditemukan.");
    }
    if (patch.targetSubject !== undefined) target.targetSubject = patch.targetSubject;
    if (patch.documentDate !== undefined) target.documentDate = patch.documentDate;
    if (patch.fields !== undefined) target.fields = patch.fields;
    if (patch.confidentialNotes !== undefined) {
      const cleanNote = patch.confidentialNotes.trim();
      target.confidentialNotesEnc = cleanNote
        ? encryptSensitiveText(cleanNote, key)
        : null;
    }

    return {
      id: target.id,
      moduleSlug: target.moduleSlug,
      category: target.category,
      title: target.title,
      targetSubject: target.targetSubject,
      documentDate: target.documentDate,
      fields: target.fields,
      confidentialNotes: safeDecrypt(target.confidentialNotesEnc, key),
      createdAt: target.createdAt,
    };
  }

  const supabase = getBkSupabaseClient();
  const dbPatch: Record<string, unknown> = {};
  if (patch.targetSubject !== undefined) dbPatch.target_subject = patch.targetSubject;
  if (patch.documentDate !== undefined) dbPatch.document_date = patch.documentDate;
  if (patch.fields !== undefined) dbPatch.payload_json = patch.fields;
  if (patch.confidentialNotes !== undefined) {
    const cleanNote = patch.confidentialNotes.trim();
    dbPatch.confidential_notes_enc = cleanNote
      ? encryptSensitiveText(cleanNote, key)
      : null;
  }

  const { data: updated, error } = await supabase
    .from("service_documents")
    .update(dbPatch)
    .eq("id", id)
    .select(
      "id, module_slug, category, title, target_subject, document_date, payload_json, confidential_notes_enc, created_at"
    )
    .maybeSingle();

  if (error) throw error;
  if (!updated) {
    throw new EntityNotFoundError("Arsip dokumen layanan tidak ditemukan.");
  }

  return {
    id: updated.id,
    moduleSlug: updated.module_slug,
    category: updated.category as ServiceDocumentCategory,
    title: updated.title,
    targetSubject: updated.target_subject,
    documentDate: updated.document_date,
    fields: (updated.payload_json ?? {}) as Record<string, string>,
    confidentialNotes: safeDecrypt(updated.confidential_notes_enc, key),
    createdAt: updated.created_at,
  };
}

export async function deleteServiceDocument(
  id: string
): Promise<{ deleted: true; id: string }> {
  if (!isSupabaseMode()) {
    const st = getFase3State();
    const before = st.serviceDocuments.length;
    st.serviceDocuments = st.serviceDocuments.filter((d) => d.id !== id);
    if (st.serviceDocuments.length === before) {
      throw new EntityNotFoundError("Arsip dokumen layanan tidak ditemukan.");
    }
    return { deleted: true, id };
  }

  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("service_documents")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new EntityNotFoundError("Arsip dokumen layanan tidak ditemukan.");
  }
  return { deleted: true, id: data.id };
}

// Menggabungkan profil menyeluruh Rapor BK & Buku Pribadi Siswa dari Netri + Fase 1 + Fase 3
export async function getStudentRaporBkProfile(studentId: string) {
  const supabaseMode = isSupabaseMode();
  const student = supabaseMode
    ? await getStudentByIdFromSupabase(studentId)
    : findStudentMock(studentId);

  const [imuDataset, supportRows, socioRes, attendanceAlert, counselingList, casesAndLetters] =
    await Promise.all([
      getImuPdDataset(),
      listSupportAssessments(),
      getSociometryByClass(student.classId),
      supabaseMode
        ? getStudentAttendanceAlertFromSupabase(student.id)
        : Promise.resolve(
            MOCK_ATTENDANCE_ALERTS.find((a) => a.studentId === student.id) ?? null
          ),
      listCounselingRequests(),
      listCasesAndLetters(),
    ]);

  const imuResponse =
    imuDataset.responses.find((r) => r.studentId === student.id) ?? null;
  const studentSupportRows = supportRows.filter((r) => r.studentId === student.id);
  const socio =
    socioRes.sociogram.nodes.find((n) => n.studentId === student.id) ?? null;
  const studentCounseling = counselingList.filter((c) => c.studentId === student.id);
  const studentCases = casesAndLetters.cases.filter(
    (c) => c.studentId === student.id
  );
  const studentLetters = casesAndLetters.letters.filter(
    (l) => l.studentId === student.id
  );

  return {
    student,
    attendanceAlert,
    imuResponse,
    supportAssessments: {
      riasec:
        studentSupportRows.find((x) => x.instrumentType === "riasec")?.result ?? null,
      vak: studentSupportRows.find((x) => x.instrumentType === "vak")?.result ?? null,
      multipleIntelligence:
        studentSupportRows.find((x) => x.instrumentType === "multiple_intelligence")
          ?.result ?? null,
      personality:
        studentSupportRows.find((x) => x.instrumentType === "personality")?.result ??
        null,
    },
    sociometryNode: socio,
    counselingHistory: studentCounseling,
    caseHistory: studentCases,
    warningLetters: studentLetters,
  };
}
