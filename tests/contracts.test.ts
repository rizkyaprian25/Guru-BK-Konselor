import assert from "node:assert/strict";
import test from "node:test";
import {
  CaseRecordCreateSchema,
  ImuPdSubmitSchema,
  SchoolBkProfileSchema,
  StudentVerifyInputSchema,
  type LikertScore,
} from "@/contracts";
import { MOCK_IMUPD_SMP_ITEMS, MOCK_NETRI_STUDENTS, MOCK_SCHOOL_ID } from "@/core/data/mock-netri-seed";
import { MockNetriAdapter } from "@/core/data/netri-adapter";
import {
  generateLetterNumber,
  getEscalationLabel,
  getNextEscalationLevel,
} from "@/core/domain/escalation-sp";
import { calculateImuPdProfile, determineUrgencyLevel } from "@/core/domain/imupd-scoring";
import { SMP_DOCUMENT_CATALOG } from "@/core/domain/smp-document-catalog";
import { scoreSupportAssessmentSmp } from "@/core/domain/smp-instruments";
import { buildClassSociogram } from "@/core/domain/sociometry-engine";
import { decryptSensitiveText, encryptSensitiveText } from "@/core/security/crypto";
import { checkRateLimit, resetRateLimitForTest } from "@/core/security/rate-limit";

const TEST_HEX_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

test("determineUrgencyLevel memetakan 4 skala persentase dengan tepat", () => {
  assert.equal(determineUrgencyLevel(0).urgencyLevel, "tidak_segera");
  assert.equal(determineUrgencyLevel(25).recommendedService, "Layanan Konsultasi");

  assert.equal(determineUrgencyLevel(26).urgencyLevel, "kurang_segera");
  assert.equal(determineUrgencyLevel(50).recommendedService, "Bimbingan Kelompok");

  assert.equal(determineUrgencyLevel(51).urgencyLevel, "segera");
  assert.equal(determineUrgencyLevel(75).recommendedService, "Konseling Kelompok");

  assert.equal(determineUrgencyLevel(76).urgencyLevel, "sangat_segera");
  assert.equal(determineUrgencyLevel(100).recommendedService, "Konseling Individu");
});

test("calculateImuPdProfile menghitung skor 4 bidang & rekomendasi layanan dengan akurat", () => {
  const answers: Record<string, LikertScore> = {
    "1": 4, // pribadi (masalah)
    "2": 3, // pribadi (masalah)
    "3": 4, // sosial (masalah)
    "4": 2, // sosial (bukan masalah)
    "5": 3, // belajar (masalah)
    "6": 1, // belajar
    "7": 4, // karir (masalah)
    "8": 4, // karir (masalah)
  };
  // Total item masalah = 6 dari 8 => 75% => Segera (Konseling Kelompok)
  const result = calculateImuPdProfile(MOCK_IMUPD_SMP_ITEMS, answers);

  assert.equal(result.totalFlaggedCount, 6);
  assert.equal(result.totalItemsCount, 8);
  assert.equal(result.overallPercentage, 75);
  assert.equal(result.urgencyLevel, "segera");
  assert.equal(result.recommendedService, "Konseling Kelompok");

  const pribadi = result.domainScores.find((d) => d.domain === "pribadi");
  assert.equal(pribadi?.percentage, 100);
  assert.deepEqual(pribadi?.flaggedItemNumbers, [1, 2]);
});

test("Eskalasi pembinaan non-poin dan penomoran surat SP/Panggilan Ortu", () => {
  assert.equal(getNextEscalationLevel("pembinaan_lisan"), "surat_perjanjian");
  assert.equal(getNextEscalationLevel("surat_perjanjian"), "sp1");
  assert.equal(getNextEscalationLevel("sp1"), "sp2");
  assert.equal(getNextEscalationLevel("sp2"), "sp3");
  assert.equal(getNextEscalationLevel("sp3"), "sp3");
  assert.equal(getEscalationLabel("sp1"), "Surat Peringatan 1 (SP 1)");

  assert.equal(
    generateLetterNumber("sp1", 4, "2026-08-19"),
    "421.3/004/SP1-BK/SMPN3/VIII/2026"
  );
  assert.equal(
    generateLetterNumber("panggilan_ortu", 12, "2026-12-01"),
    "421.3/012/PGL-BK/SMPN3/XII/2026"
  );
});

test("Enkripsi AES-256-GCM melakukan round-trip teks rahasia & menolak ciphertext yang diubah", () => {
  const secretNote = "Ananda menceritakan tekanan keluarga di rumah dan butuh konseling lanjutan.";
  const cipher = encryptSensitiveText(secretNote, TEST_HEX_KEY);

  assert.notEqual(cipher, secretNote);
  assert.equal(decryptSensitiveText(cipher, TEST_HEX_KEY), secretNote);

  const tampered = cipher.slice(0, -4) + "AAAA";
  assert.throws(() => decryptSensitiveText(tampered, TEST_HEX_KEY));
});

test("Validasi skema Zod menolak logo kop melebihi 80KB dan menerima payload valid", () => {
  const validVerify = StudentVerifyInputSchema.safeParse({
    nisn: "0131234501",
    tanggalLahir: "2013-05-14",
  });
  assert.equal(validVerify.success, true);

  const badVerify = StudentVerifyInputSchema.safeParse({
    nisn: "abc",
    tanggalLahir: "14-05-2013",
  });
  assert.equal(badVerify.success, false);

  const oversizedLogo = "data:image/webp;base64," + "A".repeat(120000);
  const badLogoSchool = SchoolBkProfileSchema.safeParse({
    netriSchoolId: MOCK_SCHOOL_ID,
    agencyHeaderLine1: "PEMKAB MUARO JAMBI",
    agencyHeaderLine2: "DINAS PENDIDIKAN",
    principalTitleLabel: "Kepala Sekolah",
    agencyLogoDataUri: oversizedLogo,
    schoolLogoDataUri: null,
    printSettings: {
      paperSize: "F4",
      tableCellPaddingPx: 8,
      lineHeight: 1.4,
      hideWatermark: true,
    },
  });
  assert.equal(badLogoSchool.success, false);

  const validCase = CaseRecordCreateSchema.safeParse({
    studentId: "44444444-4444-4444-8444-444444444401",
    classId: "22222222-2222-4222-8222-222222222207",
    incidentDate: "2026-08-20",
    caseCategory: "Kedisiplinan Kehadiran",
    chronology: "Terlambat dan alfa berulang tanpa keterangan orang tua.",
    escalationLevel: "pembinaan_lisan",
    idempotencyKey: "66666666-6666-4666-8666-666666666601",
  });
  assert.equal(validCase.success, true);

  const validImuSubmit = ImuPdSubmitSchema.safeParse({
    studentId: "44444444-4444-4444-8444-444444444401",
    classId: "22222222-2222-4222-8222-222222222207",
    instrumentId: "33333333-3333-4333-8333-333333333307",
    academicYear: "2026/2027",
    answers: { "1": 4, "2": 2 },
    idempotencyKey: "77777777-7777-4777-8777-777777777701",
  });
  assert.equal(validImuSubmit.success, true);
});

test("MockNetriAdapter memverifikasi siswa via NISN+Tgl Lahir dan mengembalikan Radar Deteksi Dini", async () => {
  const adapter = new MockNetriAdapter();
  const overview = await adapter.getSchoolOverview();

  assert.equal(overview.school.level, "SMP");
  assert.equal(overview.classes.length, 3);
  assert.ok(overview.attendanceAlerts.some((a) => a.alfaCount >= 3));

  const okSession = await adapter.verifyStudentCredentials("0131234501", "2013-05-14");
  assert.ok(okSession);
  assert.equal(okSession.fullName, "Aulia Pratama");
  assert.equal(okSession.nisnMasked, "*6001");

  const wrongDob = await adapter.verifyStudentCredentials("0131234501", "2013-01-01");
  assert.equal(wrongDob, null);
});

test("Rate limiter memblokir percobaan berlebih dalam jendela waktu", () => {
  resetRateLimitForTest("test-ip");
  for (let i = 0; i < 3; i++) {
    assert.equal(checkRateLimit("test-ip", 3, 60_000, 1000 + i).allowed, true);
  }
  const blocked = checkRateLimit("test-ip", 3, 60_000, 1005);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
});

test("Instrumen SMP (RIASEC SMA/SMK/MA, VAK, Kecerdasan Majemuk, Kepribadian) menghasilkan pemetaan tepat", () => {
  const riasec = scoreSupportAssessmentSmp("riasec", {
    "1": 4, "2": 4, "3": 3, "4": 3, "5": 1, "6": 1,
    "7": 1, "8": 1, "9": 1, "10": 1, "11": 1, "12": 1,
  });
  assert.equal(riasec.dominantCode, "RI");
  assert.ok(riasec.smpRecommendation.includes("SMK"));

  const vak = scoreSupportAssessmentSmp("vak", {
    "1": 4, "2": 4, "3": 4, "4": 4,
    "5": 1, "6": 1, "7": 1, "8": 1,
    "9": 2, "10": 2, "11": 2, "12": 2,
  });
  assert.equal(vak.dominantCode, "V");

  const mi = scoreSupportAssessmentSmp("multiple_intelligence", {
    "1": 4, "2": 4, "3": 2, "4": 1, "5": 1, "6": 4, "7": 2, "8": 1,
  });
  assert.ok(mi.smpRecommendation.includes("Ekstrakurikuler SMP"));

  const pers = scoreSupportAssessmentSmp("personality", {
    "1": 1, "2": 1, "3": 4, "4": 4, "5": 2, "6": 1, "7": 2, "8": 2,
  });
  assert.equal(pers.dominantCode, "Koleris");
});

test("buildClassSociogram mendeteksi pasangan timbal-balik dan siswa terisolir", () => {
  const classStudents = MOCK_NETRI_STUDENTS.slice(0, 3);
  const socio = buildClassSociogram(classStudents[0].classId, classStudents, [
    {
      studentId: classStudents[0].id,
      positivePeerIds: [classStudents[1].id],
      negativePeerIds: [],
      submittedAt: "2026-08-20T09:00:00.000Z",
    },
    {
      studentId: classStudents[1].id,
      positivePeerIds: [classStudents[0].id],
      negativePeerIds: [classStudents[2].id],
      submittedAt: "2026-08-20T09:05:00.000Z",
    },
  ]);

  assert.equal(socio.nodes.length, 3);
  assert.ok(socio.edges.some((e) => e.isMutual));
  assert.equal(socio.isolateAlerts.length, 1);
  assert.equal(socio.isolateAlerts[0].studentId, classStudents[2].id);
});

test("Katalog Pusat Dokumen SMP memiliki seluruh 28 modul lengkap dengan slug unik", () => {
  assert.equal(SMP_DOCUMENT_CATALOG.length, 28);
  const slugs = new Set(SMP_DOCUMENT_CATALOG.map((m) => m.slug));
  assert.equal(slugs.size, 28);
});


test("signSessionToken & verifySessionToken memvalidasi cookie HMAC-SHA256 dan menolak manipulasi/kedaluwarsa", async () => {
  const { signSessionToken, verifySessionToken } = await import(
    "@/core/security/session"
  );

  const validToken = await signSessionToken({
    kind: "guru" as const,
    sub: "auth-uuid-1",
    email: "guru@smpn3cibungbulang.sch.id",
    fullName: "Guru BK SMPN 3",
    role: "guru_bk" as const,
    schoolId: "default",
    counselorId: "60000000-0000-4000-8000-000000000001",
    exp: Date.now() + 60_000,
  });

  const verified = await verifySessionToken<{ kind: string; schoolId: string; exp: number }>(
    validToken
  );
  assert.ok(verified);
  assert.equal(verified.kind, "guru");
  assert.equal(verified.schoolId, "default");

  const tamperedToken = validToken.slice(0, -3) + "XYZ";
  assert.equal(await verifySessionToken(tamperedToken), null);

  const expiredToken = await signSessionToken({
    kind: "siswa" as const,
    studentId: "stu-01",
    exp: Date.now() - 1000,
  });
  assert.equal(await verifySessionToken(expiredToken), null);
});

test("NetriStudentSchema menerima ID bertipe TEXT asli Netri SMS & birthDate nullable", async () => {
  const { NetriStudentSchema } = await import("@/contracts");
  const parsed = NetriStudentSchema.safeParse({
    id: "stu-7a-001",
    schoolId: "default",
    classId: "class-7a",
    className: "7A",
    gradeLevel: "VII",
    nis: "262707001",
    nisn: "262707001",
    fullName: "Ahmad Fauzan",
    gender: "L",
    birthDate: null,
    birthPlace: null,
    religion: null,
    address: null,
    parentName: null,
    parentPhone: "081234567890",
    photoUrl: null,
    isActive: true,
  });
  assert.equal(parsed.success, true);
});

test("StudentVerifyInputSchema & MockNetriAdapter mendukung verifikasi Kelas + NIS serta pencarian nama siswa", async () => {
  const firstStudent = MOCK_NETRI_STUDENTS[0];
  const studentNis = firstStudent.nis ?? firstStudent.nisn;
  const validClassNis = StudentVerifyInputSchema.safeParse({
    nisn: studentNis,
    classId: firstStudent.classId,
  });
  assert.equal(validClassNis.success, true);

  const adapter = new MockNetriAdapter();
  const verified = await adapter.verifyStudentCredentials(studentNis, {
    classId: firstStudent.classId,
  });
  assert.ok(verified);
  assert.equal(verified.studentId, firstStudent.id);

  const wrongClass = await adapter.verifyStudentCredentials(studentNis, {
    classId: "cls-wrong-9z",
  });
  assert.equal(wrongClass, null);

  const searchRes = await adapter.listStudentsByClass(
    undefined,
    1,
    25,
    firstStudent.fullName.split(" ")[0]
  );
  assert.ok(searchRes.total >= 1);
  assert.ok(searchRes.items.some((s) => s.id === firstStudent.id));
});

test("sortNetriClasses & compareClassLabels mengurutkan kelas tepat dari VII (7A) hingga IX (9G)", async () => {
  const { sortNetriClasses, compareClassLabels } = await import(
    "@/core/domain/class-order"
  );

  const scrambled = [
    { id: "c9g", name: "9G", gradeLevel: "IX" as const },
    { id: "c9a", name: "9A", gradeLevel: "IX" as const },
    { id: "c8b", name: "8B", gradeLevel: "VIII" as const },
    { id: "c7h", name: "7H", gradeLevel: "VII" as const },
    { id: "c7a", name: "7A", gradeLevel: "VII" as const },
    { id: "c8a", name: "8A", gradeLevel: "VIII" as const },
  ];

  const sorted = sortNetriClasses(scrambled).map((c) => c.name);
  assert.deepEqual(sorted, ["7A", "7H", "8A", "8B", "9A", "9G"]);

  const labels = ["IX-A", "VII-B", "VIII-A", "VII-A"].sort(compareClassLabels);
  assert.deepEqual(labels, ["VII-A", "VII-B", "VIII-A", "IX-A"]);
});

test("resolveDocxBlocks mempertahankan urutan persis blok tabel dan paragraf (BAB I sebelum BAB II-VI)", async () => {
  const { resolveDocxBlocks } = await import("@/core/documents/docx-exporter");
  const blocks = resolveDocxBlocks({
    blocks: [
      { type: "paragraph", heading: "BAB I. Identitas", body: "" },
      { type: "table", headers: ["A", "B"], rows: [["Sekolah", "SMPN 3"]], keepTogether: true },
      { type: "paragraph", heading: "BAB II. Rasional", body: "Isi rasional." },
    ],
  });
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].type, "paragraph");
  assert.equal(blocks[1].type, "table");
  assert.equal(blocks[2].type, "paragraph");
});

test("buildDocxDocument menghasilkan OOXML valid berisi keepNext, cantSplit, landscape, dan BAB I sebelum BAB II", async () => {
  const zlib = await import("node:zlib");
  const { Packer } = await import("docx");
  const { buildDocxDocument } = await import("@/core/documents/docx-exporter");

  const doc = await buildDocxDocument({
    filename: "Test_Prota_Landscape",
    paperSize: "F4",
    orientation: "landscape",
    kop: {
      agencyLine1: "PEMERINTAH KABUPATEN BOGOR",
      agencyLine2: "DINAS PENDIDIKAN",
      schoolName: "SMP NEGERI 3 CIBUNGBULANG",
      schoolAddress: "Jl. Raya Cemplang KM 04",
      schoolContact: "Telp. (0251) 123456",
    },
    documentTitle: "PROGRAM TAHUNAN BIMBINGAN DAN KONSELING",
    blocks: [
      {
        type: "table",
        headers: ["BAB I. Identitas", "Keterangan"],
        rows: [["Sekolah", "SMPN 3 Cibungbulang"]],
        keepTogether: true,
      },
      {
        type: "paragraph",
        heading: "BAB II. Rasional",
        body: "Rasional layanan BK SMP.",
      },
    ],
    signature: {
      principalTitle: "Kepala Sekolah,",
      principalName: "Dra. Juwariyah, M.Pd",
      principalNip: "NIP 196801011990012001",
      cityAndDate: "Cibungbulang, 10 Desember 2026",
      counselorTitle: "Guru BK,",
      counselorName: "Nika Musrifah, S.Pd",
      counselorNip: "NIP 199001012020012002",
    },
  });

  const buf = await Packer.toBuffer(doc);
  // Ekstrak word/document.xml langsung dari kontainer ZIP OOXML
  let xmlText = "";
  let offset = 0;
  while (offset + 30 < buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
    const compression = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.toString("utf8", offset + 30, offset + 30 + nameLen);
    const dataStart = offset + 30 + nameLen + extraLen;
    const dataEnd = dataStart + compressedSize;
    if (name === "word/document.xml") {
      const slice = buf.subarray(dataStart, dataEnd);
      xmlText =
        compression === 8
          ? zlib.inflateRawSync(slice).toString("utf8")
          : slice.toString("utf8");
      break;
    }
    offset = dataEnd;
  }

  assert.ok(xmlText.length > 0, "word/document.xml harus ditemukan dalam paket .docx");
  assert.ok(xmlText.includes("w:cantSplit"), "OOXML harus menyertakan w:cantSplit");
  assert.ok(xmlText.includes("w:keepNext"), "OOXML harus menyertakan w:keepNext");
  assert.ok(xmlText.includes('w:orient="landscape"'), "OOXML harus menyertakan orientasi landscape");
  const idxBab1 = xmlText.indexOf("BAB I. Identitas");
  const idxBab2 = xmlText.indexOf("BAB II. Rasional");
  assert.ok(idxBab1 > -1 && idxBab2 > -1 && idxBab1 < idxBab2, "BAB I harus muncul sebelum BAB II");
});

test("formatJournalTargetLabel memformat sekelas & multi-siswa aman di bawah batas 180 karakter", async () => {
  const { formatJournalTargetLabel } = await import("@/core/domain/journal-target");

  assert.equal(
    formatJournalTargetLabel({
      mode: "whole_class",
      className: "7A",
      classStudentCount: 40,
    }),
    "Kelas 7A (40 Siswa)"
  );

  assert.equal(
    formatJournalTargetLabel({
      mode: "students",
      className: "7H",
      studentNames: ["M. HAFIZ SAPUTRA"],
    }),
    "M. HAFIZ SAPUTRA (Kelas 7H)"
  );

  const manyNames = Array.from({ length: 14 }, (_, i) => `Peserta Didik Panjang Nomor ${i + 1}`);
  const formattedMany = formatJournalTargetLabel({
    mode: "students",
    className: "8B",
    studentNames: manyNames,
  });
  assert.ok(formattedMany.length <= 180);
  assert.ok(formattedMany.includes("siswa lain (Kelas 8B)"));
});

test("CRUD update & delete berjalan akurat untuk ajuan konseling dan jurnal harian pada store lokal", async () => {
  const {
    createCounselingRequest,
    updateCounselingRequest,
    deleteCounselingRequest,
    listCounselingRequests,
    createDailyJournal,
    updateDailyJournal,
    deleteDailyJournal,
    listDailyJournals,
  } = await import("@/core/data/bk-store");

  const firstStudent = MOCK_NETRI_STUDENTS[0];
  const createdReq = await createCounselingRequest(
    {
      studentId: firstStudent.id,
      classId: firstStudent.classId,
      requestedDatetime: "2026-12-15T02:00:00.000Z",
      serviceKind: "konseling_individu",
      location: "Ruang BK",
      studentNote: "Ingin konsultasi pembagian waktu belajar.",
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
    },
    { initialStatus: "diterima", counselorReply: "Jam 09.00 WIB" }
  );

  const editedReq = await updateCounselingRequest(createdReq.id, {
    status: "selesai",
    location: "Ruang Konseling 2",
    counselorReply: "Sudah diberi jadwal belajar mingguan.",
  });
  assert.equal(editedReq.status, "selesai");
  assert.equal(editedReq.location, "Ruang Konseling 2");
  assert.equal(editedReq.counselorReply, "Sudah diberi jadwal belajar mingguan.");

  await deleteCounselingRequest(createdReq.id);
  const remainingReqs = await listCounselingRequests();
  assert.equal(
    remainingReqs.some((r) => r.id === createdReq.id),
    false
  );

  const createdJournal = await createDailyJournal({
    academicYear: "2026/2027",
    semester: "GANJIL",
    activityDate: "2026-12-15",
    targetSubject: "Kelas 7A (40 Siswa)",
    serviceActivity: "Bimbingan Klasikal",
    descriptionText: "Sosialisasi pencegahan perundungan.",
    achievedOutcome: "Siswa membuat komitmen kelas ramah.",
    idempotencyKey: "22222222-2222-4222-8222-222222222222",
  });

  const editedJournal = await updateDailyJournal(createdJournal.id, {
    targetSubject: "Kelas 7B (38 Siswa)",
    achievedOutcome: "Evaluasi komitmen bersama selesai.",
  });
  assert.equal(editedJournal.targetSubject, "Kelas 7B (38 Siswa)");
  assert.equal(editedJournal.achievedOutcome, "Evaluasi komitmen bersama selesai.");

  await deleteDailyJournal(createdJournal.id);
  const remainingJournals = await listDailyJournals();
  assert.equal(
    remainingJournals.some((j) => j.id === createdJournal.id),
    false
  );
});

test("CRUD Edit & Hapus berjalan akurat pada Kasus, Surat Resmi, Dokumen 28 Modul, IMU-PD, Instrumen, Penilaian & Sosiometri", async () => {
  const {
    createCaseRecord,
    updateCaseRecord,
    deleteCaseRecord,
    createWarningLetter,
    updateWarningLetter,
    deleteWarningLetter,
    listCasesAndLetters,
    submitImuPdResponse,
    updateImuPdResponse,
    deleteImuPdResponse,
    getImuPdDataset,
  } = await import("@/core/data/bk-store");
  const {
    createServiceDocument,
    updateServiceDocument,
    deleteServiceDocument,
    listServiceDocuments,
    submitSupportAssessment,
    updateSupportAssessment,
    deleteSupportAssessment,
    listSupportAssessments,
    submitServiceEvaluation,
    updateServiceEvaluation,
    deleteServiceEvaluation,
    listServiceEvaluations,
    submitSociometry,
    deleteSociometryResponse,
    getSociometryByClass,
  } = await import("@/core/data/bk-fase3-store");

  const stu = MOCK_NETRI_STUDENTS[0];

  // 1. Kasus & Surat Resmi + cascade
  const c1 = await createCaseRecord({
    studentId: stu.id,
    classId: stu.classId,
    incidentDate: "2026-12-10",
    caseCategory: "Kedisiplinan",
    chronology: "Terlambat berulang 4 kali berturut-turut.",
    escalationLevel: "pembinaan_lisan",
    idempotencyKey: "33333333-3333-4333-8333-333333333333",
  });
  const c1Edited = await updateCaseRecord(c1.id, {
    caseCategory: "Kehadiran & Jam Masuk",
    escalationLevel: "sp1",
    followUpStatus: "dipantau",
  });
  assert.equal(c1Edited.caseCategory, "Kehadiran & Jam Masuk");
  assert.equal(c1Edited.escalationLevel, "sp1");

  const l1 = await createWarningLetter({
    caseRecordId: c1.id,
    studentId: stu.id,
    letterType: "panggilan_ortu",
    issuedDate: "2026-12-11",
    appointmentDatetime: "2026-12-14T02:00:00.000Z",
    appointmentLocation: "Ruang BK",
    parentName: "Orang Tua Uji",
    parentAddress: "Cibungbulang",
    reasonSummary: "Undangan konsultasi kehadiran.",
    idempotencyKey: "44444444-4444-4444-8444-444444444444",
  });
  const l1Edited = await updateWarningLetter(l1.id, {
    parentName: "Ibu Orang Tua Uji",
    reasonSummary: "Konsultasi pendampingan belajar & kehadiran.",
  });
  assert.equal(l1Edited.studentName, stu.fullName);
  assert.equal(l1Edited.parentName, "Ibu Orang Tua Uji");

  await deleteCaseRecord(c1.id);
  const afterCascade = await listCasesAndLetters();
  assert.equal(afterCascade.cases.some((x) => x.id === c1.id), false);
  assert.equal(afterCascade.letters.some((x) => x.id === l1.id), false);

  // Create & Delete surat langsung
  const c2 = await createCaseRecord({
    studentId: stu.id,
    classId: stu.classId,
    incidentDate: "2026-12-10",
    caseCategory: "Sosial",
    chronology: "Klarifikasi kesalahpahaman antar teman.",
    escalationLevel: "pembinaan_lisan",
    idempotencyKey: "55555555-5555-4555-8555-555555555555",
  });
  const l2 = await createWarningLetter({
    caseRecordId: c2.id,
    studentId: stu.id,
    letterType: "surat_perjanjian",
    issuedDate: "2026-12-11",
    reasonSummary: "Kesepakatan damai dan saling menghargai.",
    idempotencyKey: "66666666-6666-4666-8666-666666666666",
  });
  await deleteWarningLetter(l2.id);
  const afterLetterDel = await listCasesAndLetters();
  assert.equal(afterLetterDel.letters.some((x) => x.id === l2.id), false);
  await deleteCaseRecord(c2.id);

  // 2. Dokumen 28 Modul
  const d1 = await createServiceDocument({
    moduleSlug: "home-visit",
    title: "Berita Acara Home Visit",
    targetSubject: stu.fullName,
    documentDate: "2026-12-11",
    fields: { tujuan: "Kunjungan awal" },
    confidentialNotes: "Catatan awal.",
    idempotencyKey: "77777777-7777-4777-8777-777777777777",
  });
  const d1Edited = await updateServiceDocument(d1.id, {
    targetSubject: `${stu.fullName} & Orang Tua`,
    confidentialNotes: "Catatan tindak lanjut diperbarui.",
  });
  assert.equal(d1Edited.targetSubject, `${stu.fullName} & Orang Tua`);
  await deleteServiceDocument(d1.id);
  const docsAfter = await listServiceDocuments("home-visit");
  assert.equal(docsAfter.some((x) => x.id === d1.id), false);

  // 3. Respons IMU-PD
  const imu = await submitImuPdResponse({
    studentId: stu.id,
    classId: stu.classId,
    instrumentId: "imupd-smp-2026",
    academicYear: "2026/2027",
    answers: { "1": 3, "2": 2 },
    freeTextConcern: "Curhat awal siswa.",
    idempotencyKey: "88888888-8888-4888-8888-888888888888",
  });
  const imuEdited = await updateImuPdResponse(imu.id, {
    freeTextConcern: "Catatan konselor: sudah dijadwalkan bimbingan.",
  });
  assert.equal(imuEdited.freeTextConcern, "Catatan konselor: sudah dijadwalkan bimbingan.");
  await deleteImuPdResponse(imu.id);
  const imuDs = await getImuPdDataset();
  assert.equal(imuDs.responses.some((x) => x.id === imu.id), false);

  // 4. Instrumen Pendukung
  const sup = await submitSupportAssessment({
    studentId: stu.id,
    classId: stu.classId,
    instrumentType: "riasec",
    academicYear: "2026/2027",
    answers: { "1": 4, "2": 4 },
    idempotencyKey: "99999999-9999-4999-8999-999999999999",
  });
  const supEdited = await updateSupportAssessment(sup.id, {
    smpRecommendation: "Direkomendasikan ikut klub robotik dan peminatan teknik.",
  });
  assert.equal(supEdited.smpRecommendation, "Direkomendasikan ikut klub robotik dan peminatan teknik.");
  await deleteSupportAssessment(sup.id);
  const supsAfter = await listSupportAssessments("riasec");
  assert.equal(supsAfter.some((x) => x.id === sup.id), false);

  // 5. Penilaian Layanan
  const ev = await submitServiceEvaluation({
    role: "siswa",
    academicYear: "2026/2027",
    respondentLabel: "Responden Uji",
    scores: { "1": 4, "2": 3 },
    commentText: "Layanan baik.",
    idempotencyKey: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  });
  const evEdited = await updateServiceEvaluation(ev.id, {
    respondentLabel: "Siswa Kelas 7A",
    commentText: "Sangat membantu.",
    averageScore: 3.75,
  });
  assert.equal(evEdited.respondentLabel, "Siswa Kelas 7A");
  assert.equal(evEdited.averageScore, 3.75);
  await deleteServiceEvaluation(ev.id);
  const evsAfter = await listServiceEvaluations();
  assert.equal(evsAfter.items.some((x) => x.id === ev.id), false);

  // 6. Sosiometri Reset
  const stu2 = MOCK_NETRI_STUDENTS[1];
  await submitSociometry({
    studentId: stu2.id,
    classId: stu2.classId,
    academicYear: "2026/2027",
    positivePeerIds: [stu.id],
    negativePeerIds: [],
    idempotencyKey: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  });
  await deleteSociometryResponse(stu2.id, stu2.classId);
  const socioAfter = await getSociometryByClass(stu2.classId);
  const node2 = socioAfter.sociogram.nodes.find((n) => n.studentId === stu2.id);
  assert.equal(node2?.chosenPeerNames.length ?? 0, 0);
});

test("SKKPD 10 Tugas Perkembangan & 90 materi resmi (VII/VIII/IX) lengkap", async () => {
  const { SKKPD_TEN_ASPECTS, SKKPD_ITEMS_BY_GRADE, buildModuleTeachingPackage } =
    await import("../src/core/domain/skkpd-curriculum");
  const { calculateAspectScores } = await import("../src/core/domain/imupd-scoring");
  const {
    buildProgramAnalytics,
    generateAutoProtaEntries,
    buildYearlyModuleRoadmap,
  } = await import("../src/core/domain/program-generator");

  assert.equal(SKKPD_TEN_ASPECTS.length, 10);
  assert.equal(SKKPD_ITEMS_BY_GRADE.VII.length, 30);
  assert.equal(SKKPD_ITEMS_BY_GRADE.VIII.length, 30);
  assert.equal(SKKPD_ITEMS_BY_GRADE.IX.length, 30);

  const itemsByGrade = {
    VII: SKKPD_ITEMS_BY_GRADE.VII.map((x) => ({
      ...x,
      id: `33333333-3333-4333-8333-7000000000${String(x.itemNumber).padStart(2, "0")}`,
      isActive: true,
    })),
    VIII: SKKPD_ITEMS_BY_GRADE.VIII.map((x) => ({
      ...x,
      id: `33333333-3333-4333-8333-8000000000${String(x.itemNumber).padStart(2, "0")}`,
      isActive: true,
    })),
    IX: SKKPD_ITEMS_BY_GRADE.IX.map((x) => ({
      ...x,
      id: `33333333-3333-4333-8333-9000000000${String(x.itemNumber).padStart(2, "0")}`,
      isActive: true,
    })),
  };

  // Uji Ya/Tidak encoding (Ya=4, Tidak=1)
  const answers: Record<string, 1 | 2 | 3 | 4> = {};
  for (let i = 1; i <= 30; i++) {
    answers[String(i)] = i <= 10 ? 4 : 1;
  }
  const aspectScores = calculateAspectScores(itemsByGrade.VII, answers);
  assert.ok(aspectScores.length >= 5);

  const profile = calculateImuPdProfile(itemsByGrade.VII, answers);
  assert.equal(profile.totalFlaggedCount, 10);

  const analytics = buildProgramAnalytics(
    itemsByGrade,
    [
      {
        id: "r1",
        studentId: "s1",
        classId: "cls-7a",
        className: "7A",
        gradeLevel: "VII",
        answers,
        analysis: profile,
      },
    ],
    [{ id: "cls-7a", schoolId: "default", name: "7A", gradeLevel: "VII", academicYear: "2026/2027", homeroomTeacherId: null, homeroomTeacherName: null, studentCount: 32 }]
  );
  assert.equal(analytics.totalRespondents, 1);
  assert.equal(
    analytics.layananDasarSplit.kelasBesarPct +
      analytics.layananDasarSplit.klasikalPct +
      analytics.layananDasarSplit.mediaPct,
    100
  );
  assert.ok(analytics.actionPlanRows.length >= 6);

  const autoProta = generateAutoProtaEntries(
    "2026/2027",
    analytics.classTopicRankings,
    itemsByGrade
  );
  assert.equal(autoProta.length, 36); // 12 per grade (6 Ganjil + 6 Genap)

  const roadmap = buildYearlyModuleRoadmap(
    "VII",
    analytics.classTopicRankings[0],
    itemsByGrade,
    []
  );
  assert.equal(roadmap.length, 30);
  const pkg = buildModuleTeachingPackage(roadmap[0], "DL");
  assert.ok(pkg.lkpdQuestions.length >= 3);
  assert.ok(pkg.tahapInti.includes("Berkesadaran"));
});

test("Pemetaan Kelas Siswa Baru: 24 soal, skoring server, sebaran heterogen & CSV", async () => {
  const { STARTER_PLACEMENT_QUESTIONS } = await import(
    "../src/core/domain/placement-questions-seed"
  );
  const {
    scorePlacementSubmission,
    shuffleQuestionsBySection,
    generateBalancedClassMapping,
    buildPlacementCsv,
  } = await import("../src/core/domain/placement-engine");

  assert.equal(STARTER_PLACEMENT_QUESTIONS.length, 24);
  assert.equal(
    STARTER_PLACEMENT_QUESTIONS.filter((q) => q.category === "literasi_baca").length,
    8
  );
  assert.equal(
    STARTER_PLACEMENT_QUESTIONS.filter((q) => q.category === "numerik").length,
    8
  );
  assert.equal(
    STARTER_PLACEMENT_QUESTIONS.filter((q) => q.category === "soal_cerita").length,
    8
  );

  const fullQuestions = STARTER_PLACEMENT_QUESTIONS.map((q) => ({ ...q, isActive: true }));
  const allCorrect: Record<string, "A" | "B" | "C" | "D"> = {};
  for (const q of fullQuestions) allCorrect[q.id] = q.correctOption;

  const perfect = scorePlacementSubmission(fullQuestions, allCorrect);
  assert.equal(perfect.totalScore, 100);
  assert.equal(perfect.readinessLevel, "mahir");

  const shuffled = shuffleQuestionsBySection(fullQuestions, "PPDB-2026-001");
  assert.equal(shuffled.length, 24);
  assert.equal(shuffled[0].category, "literasi_baca");
  assert.equal(shuffled[23].category, "soal_cerita");

  const sampleSubs = Array.from({ length: 16 }, (_, i) => ({
    id: `88888888-8888-4888-8888-8888888800${String(i + 1).padStart(2, "0")}`,
    academicYear: "2026/2027",
    registrationNo: `PPDB-${i + 1}`,
    fullName: `Siswa ${i + 1}`,
    gender: (i % 2 === 0 ? "L" : "P") as "L" | "P",
    originSchool: i % 3 === 0 ? "SDN A" : i % 3 === 1 ? "SDN B" : "SDN C",
    literasiScore: 40 + ((i * 7) % 60),
    numerikScore: 40 + ((i * 5) % 60),
    soalCeritaScore: 40 + ((i * 3) % 60),
    totalScore: 30 + i * 4,
    correctCount: 8 + (i % 15),
    totalQuestions: 24,
    readinessLevel: (30 + i * 4 >= 75
      ? "mahir"
      : 30 + i * 4 >= 50
        ? "cakap"
        : "perlu_pendampingan") as "mahir" | "cakap" | "perlu_pendampingan",
    screening: {
      readingFluency: "lancar" as const,
      studyHabit: "kadang_kadang" as const,
      homeSupport: "didampingi_ortu" as const,
      interestNote: "IPA",
    },
    assignedClassName: null,
    counselorNote: null,
    submittedAt: new Date().toISOString(),
  }));

  const hetero = generateBalancedClassMapping(sampleSubs, 4, "heterogen");
  assert.equal(hetero.assignments.length, 16);
  assert.equal(hetero.classSummaries.length, 4);
  for (const cs of hetero.classSummaries) {
    assert.equal(cs.totalStudents, 4);
    assert.equal(cs.maleCount, 2);
    assert.equal(cs.femaleCount, 2);
  }

  const csv = buildPlacementCsv(
    sampleSubs.map((s, idx) => ({
      ...s,
      assignedClassName: hetero.assignments[idx].assignedClassName,
    }))
  );
  assert.ok(csv.includes("Skor Literasi Baca"));
  assert.ok(csv.includes("PPDB-1"));
});

test("official-builders menghasilkan 6 dokumen resmi lengkap setara Bahan Pendukung", async () => {
  const { Packer } = await import("docx");
  const { buildDocxDocument } = await import("@/core/documents/docx-exporter");
  const {
    buildActionPlanPopBkDocxPayload,
    buildAsesmenKebutuhanReportDocxPayload,
    buildFullProgramTahunanDocxPayload,
    buildFullRplWithAttachmentsDocxPayload,
    buildProtaProsemPopBkDocxPayload,
    buildSilabusDanTemaTopikDocxPayload,
  } = await import("@/core/documents/official-builders");
  const {
    buildProgramAnalytics,
    generateAutoProtaEntries,
  } = await import("@/core/domain/program-generator");
  const {
    DEFAULT_BUDGET_ITEMS,
    SKKPD_ITEMS_BY_GRADE,
  } = await import("@/core/domain/skkpd-curriculum");
  const { MOCK_NETRI_CLASSES } = await import("@/core/data/mock-netri-seed");

  const makeItems = (g: "VII" | "VIII" | "IX") =>
    SKKPD_ITEMS_BY_GRADE[g].map((s, idx) => ({
      id: `99999999-9999-4999-8999-${String(g === "VII" ? 100 : g === "VIII" ? 200 : 300)}${String(idx + 1).padStart(9, "0")}`,
      itemNumber: s.itemNumber,
      domain: s.domain,
      statementText: s.statementText,
      alurCapaian: s.alurCapaian,
      materiLayanan: s.materiLayanan,
      aspekPerkembangan: s.aspekPerkembangan,
      tataranInternalisasi: s.tataranInternalisasi,
      targetGrade: g,
      isActive: true,
    }));

  const itemsByGrade = {
    VII: makeItems("VII"),
    VIII: makeItems("VIII"),
    IX: makeItems("IX"),
  };

  const sampleAnswers = Object.fromEntries(
    itemsByGrade.VII.map((it) => [String(it.itemNumber), (it.itemNumber % 2 === 0 ? 4 : 1) as LikertScore])
  );
  const analytics = buildProgramAnalytics(
    itemsByGrade,
    [
      {
        id: "resp-1",
        studentId: "stu-1",
        classId: MOCK_NETRI_CLASSES[0].id,
        className: "VII-A",
        gradeLevel: "VII",
        answers: sampleAnswers,
        analysis: calculateImuPdProfile(itemsByGrade.VII, sampleAnswers),
      },
    ],
    MOCK_NETRI_CLASSES
  );

  // Action Plan harus memuat seluruh 4 komponen POP BK
  const komponenSet = new Set(analytics.actionPlanRows.map((r) => r.komponen));
  assert.ok(komponenSet.has("Layanan Dasar"));
  assert.ok(komponenSet.has("Layanan Responsif"));
  assert.ok(komponenSet.has("Layanan Peminatan dan Perencanaan Individual"));
  assert.ok(komponenSet.has("Dukungan Sistem"));

  const kop = {
    agencyLine1: "PEMERINTAH KABUPATEN BOGOR",
    agencyLine2: "DINAS PENDIDIKAN",
    schoolName: "SMP Negeri 3 Cibungbulang",
    schoolAddress: "Jalan Raya Cemplang - Cibatok KM. 04",
    schoolContact: "NPSN: 20200602",
  };
  const signature = {
    principalTitle: "Kepala Sekolah",
    principalName: "Dra. Juwariyah, M.Pd",
    principalNip: "196904041997022002",
    cityAndDate: "Cibungbulang, 23 Desember 2026",
    counselorTitle: "Guru Bimbingan dan Konseling",
    counselorName: "Nika Musrifah, S.Pd",
    counselorIdLabel: "NIP",
    counselorNip: "199002032020122013",
  };

  const progPayload = buildFullProgramTahunanDocxPayload({
    academicYear: "2026/2027",
    semester: "GANJIL",
    schoolName: kop.schoolName,
    npsn: "20200602",
    schoolAddress: kop.schoolAddress,
    districtCity: "Kabupaten Bogor",
    totalStudents: 884,
    classCount: 22,
    approvalDay: "Kamis",
    approvalDateLabel: "23 Desember 2026",
    kop,
    signature,
    narratives: {},
    analytics,
    itemsByGrade,
    budgetItems: DEFAULT_BUDGET_ITEMS,
  });
  assert.ok(progPayload.coverPage);
  assert.ok(progPayload.approvalPage);
  assert.ok(progPayload.prefacePage);
  const progHeadings = (progPayload.blocks ?? [])
    .filter((b): b is { type: "paragraph"; heading?: string; body: string } => b.type === "paragraph")
    .map((b) => b.heading ?? "");
  for (const prefix of ["A. ", "B. ", "C. ", "D. ", "E. ", "F. ", "G. ", "H. ", "I. ", "J. ", "K. ", "L. "]) {
    assert.ok(progHeadings.some((h) => h.startsWith(prefix)), `Missing section ${prefix}`);
  }
  const class7ATable = (progPayload.blocks ?? []).find(
    (b) => b.type === "table" && b.headers[1] === "Materi Layanan"
  );
  assert.ok(class7ATable && class7ATable.type === "table" && class7ATable.rows.length === 30);

  const silabusPayload = buildSilabusDanTemaTopikDocxPayload({
    academicYear: "2026/2027",
    gradeLevel: "VII",
    items: itemsByGrade.VII,
    kop,
    signature,
  });
  assert.ok(
    (silabusPayload.blocks ?? []).some(
      (b) => b.type === "section_heading" && b.text.includes("TEMA/TOPIK") && b.pageBreakBefore
    )
  );

  const actionPayload = buildActionPlanPopBkDocxPayload({
    academicYear: "2026/2027",
    analytics,
    kop,
    signature,
  });
  const protaEntries = generateAutoProtaEntries("2026/2027", analytics.classTopicRankings, itemsByGrade);
  assert.equal(protaEntries.length, 36);
  const protaPayload = buildProtaProsemPopBkDocxPayload({
    academicYear: "2026/2027",
    semester: "GANJIL",
    protaEntries,
    kop,
    signature,
  });
  const rplPayload = buildFullRplWithAttachmentsDocxPayload({
    academicYear: "2026/2027",
    approach: "POPBK",
    approachLabel: "POP BK",
    targetClassLabel: "VII-A",
    topicTitle: "Beradaptasi di lingkungan sosial yang baru",
    alurCapaian: "Menampilkan perilaku sosial sesuai norma",
    fields: {
      komponenLayanan: "Layanan Dasar",
      bidangLayanan: "Pribadi",
      fungsiLayanan: "Pemahaman",
      tujuanUmum: "Umum",
      tujuanKhusus: "Khusus",
      alokasiWaktu: "1 x 40 Menit",
      metodeTeknik: "Diskusi",
      mediaAlat: "PPT",
      tahapAwal: "Awal",
      tahapInti: "Inti",
      tahapPenutup: "Penutup",
      evaluasiProses: "Proses",
      evaluasiHasil: "Hasil",
    },
    includeAttachments: true,
    kop,
    signature,
  });
  const rplHeadings = (rplPayload.blocks ?? [])
    .filter((b) => b.type === "section_heading")
    .map((b) => b.text);
  assert.ok(rplHeadings.some((t) => t.includes("LAMPIRAN 1")));
  assert.ok(rplHeadings.some((t) => t.includes("LAMPIRAN 2")));
  assert.ok(rplHeadings.some((t) => t.includes("LAMPIRAN 3")));

  const asesmenPayload = buildAsesmenKebutuhanReportDocxPayload({
    academicYear: "2026/2027",
    analytics,
    totalStudents: 884,
    kop,
    signature,
  });

  // Pastikan seluruh 6 payload berhasil dirender menjadi buffer .docx valid (> 5 KB)
  for (const p of [progPayload, silabusPayload, actionPayload, protaPayload, rplPayload, asesmenPayload]) {
    const doc = await buildDocxDocument(p);
    const buf = await Packer.toBuffer(doc);
    assert.ok(buf.length > 5000, `DOCX buffer too small for ${p.filename}: ${buf.length}`);
  }
});
