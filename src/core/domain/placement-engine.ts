import type {
  PlacementCategory,
  PlacementClassSummary,
  PlacementOptionKey,
  PlacementPublicQuestion,
  PlacementQuestion,
  PlacementReadiness,
  PlacementStrategy,
  PlacementSubmission,
} from "@/contracts";

export interface PlacementScoreResult {
  literasiScore: number;
  numerikScore: number;
  soalCeritaScore: number;
  totalScore: number;
  correctCount: number;
  totalQuestions: number;
  readinessLevel: PlacementReadiness;
}

export function determinePlacementReadiness(totalScore: number): PlacementReadiness {
  if (totalScore >= 75) return "mahir";
  if (totalScore >= 50) return "cakap";
  return "perlu_pendampingan";
}

export function formatReadinessLabel(level: PlacementReadiness): string {
  switch (level) {
    case "mahir":
      return "Mahir";
    case "cakap":
      return "Cakap";
    case "perlu_pendampingan":
      return "Perlu Pendampingan";
  }
}

export function scorePlacementSubmission(
  questions: readonly PlacementQuestion[],
  answers: Readonly<Record<string, PlacementOptionKey>>
): PlacementScoreResult {
  const active = questions.filter((q) => q.isActive);
  const byCat: Record<PlacementCategory, { correct: number; total: number }> = {
    literasi_baca: { correct: 0, total: 0 },
    numerik: { correct: 0, total: 0 },
    soal_cerita: { correct: 0, total: 0 },
  };

  let correctCount = 0;

  for (const q of active) {
    const bucket = byCat[q.category];
    bucket.total += 1;
    const given = answers[q.id] ?? answers[String(q.questionNumber)];
    if (given && given === q.correctOption) {
      bucket.correct += 1;
      correctCount += 1;
    }
  }

  const pct = (c: number, t: number) => (t > 0 ? Math.round((c / t) * 100) : 0);
  const literasiScore = pct(byCat.literasi_baca.correct, byCat.literasi_baca.total);
  const numerikScore = pct(byCat.numerik.correct, byCat.numerik.total);
  const soalCeritaScore = pct(byCat.soal_cerita.correct, byCat.soal_cerita.total);
  const totalQuestions = active.length;
  const totalScore = pct(correctCount, totalQuestions);

  return {
    literasiScore,
    numerikScore,
    soalCeritaScore,
    totalScore,
    correctCount,
    totalQuestions,
    readinessLevel: determinePlacementReadiness(totalScore),
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Acak urutan soal di dalam masing-masing bagian (Literasi Baca -> Numerik -> Soal Cerita)
// secara deterministik berdasarkan identitas pendaftar (anti-contek antar kursi bersebelahan).
export function shuffleQuestionsBySection<
  T extends Pick<PlacementPublicQuestion, "category" | "questionNumber">
>(questions: readonly T[], seedText: string): T[] {
  const rand = mulberry32(hashSeed(seedText || "default-ppdb"));
  const sections: PlacementCategory[] = ["literasi_baca", "numerik", "soal_cerita"];
  const output: T[] = [];

  for (const cat of sections) {
    const group = questions
      .filter((q) => q.category === cat)
      .sort((a, b) => a.questionNumber - b.questionNumber);
    for (let i = group.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = group[i];
      group[i] = group[j];
      group[j] = tmp;
    }
    output.push(...group);
  }

  return output;
}

export function generateClassNames(count: number): string[] {
  const safeCount = Math.max(2, Math.min(12, Math.floor(count)));
  const names: string[] = [];
  for (let i = 0; i < safeCount; i++) {
    names.push(`7${String.fromCharCode(65 + i)}`);
  }
  return names;
}

export function computePlacementClassSummaries(
  submissions: readonly PlacementSubmission[],
  classNames: readonly string[]
): PlacementClassSummary[] {
  return classNames.map((className) => {
    const members = submissions.filter((s) => s.assignedClassName === className);
    const n = members.length;
    const avg = (getter: (m: PlacementSubmission) => number) =>
      n > 0 ? Math.round(members.reduce((sum, m) => sum + getter(m), 0) / n) : 0;
    const schools = new Set(members.map((m) => m.originSchool.trim().toUpperCase()));

    return {
      className,
      totalStudents: n,
      maleCount: members.filter((m) => m.gender === "L").length,
      femaleCount: members.filter((m) => m.gender === "P").length,
      avgLiterasi: avg((m) => m.literasiScore),
      avgNumerik: avg((m) => m.numerikScore),
      avgSoalCerita: avg((m) => m.soalCeritaScore),
      avgTotal: avg((m) => m.totalScore),
      mahirCount: members.filter((m) => m.readinessLevel === "mahir").length,
      cakapCount: members.filter((m) => m.readinessLevel === "cakap").length,
      pendampinganCount: members.filter(
        (m) => m.readinessLevel === "perlu_pendampingan"
      ).length,
      originSchoolCount: schools.size,
    };
  });
}

// Algoritma pemetaan rombel Kelas VII (7A..7H):
// - heterogen: Stratified Snake-Draft terpisah per gender (menyeimbangkan skor total, rasio L/P, dan sebaran asal SD)
// - klaster  : Dikelompokkan urut skor total tertinggi -> terendah (opsional untuk kebutuhan matrikulasi)
export function generateBalancedClassMapping(
  submissions: readonly PlacementSubmission[],
  classCount: number,
  strategy: PlacementStrategy
): {
  assignments: Array<{ submissionId: string; assignedClassName: string }>;
  classSummaries: PlacementClassSummary[];
} {
  const classNames = generateClassNames(classCount);
  const k = classNames.length;
  const assignmentMap = new Map<string, string>();

  if (strategy === "klaster") {
    const sorted = [...submissions].sort(
      (a, b) =>
        b.totalScore - a.totalScore ||
        b.literasiScore + b.numerikScore - (a.literasiScore + a.numerikScore) ||
        a.fullName.localeCompare(b.fullName, "id")
    );
    const total = sorted.length;
    const baseSize = Math.floor(total / k);
    const remainder = total % k;
    let cursor = 0;

    for (let c = 0; c < k; c++) {
      const size = baseSize + (c < remainder ? 1 : 0);
      for (let i = 0; i < size && cursor < total; i++) {
        assignmentMap.set(sorted[cursor].id, classNames[c]);
        cursor++;
      }
    }
  } else {
    const sortFn = (a: PlacementSubmission, b: PlacementSubmission) =>
      b.totalScore - a.totalScore ||
      a.originSchool.localeCompare(b.originSchool, "id") ||
      a.fullName.localeCompare(b.fullName, "id");

    const males = submissions.filter((s) => s.gender === "L").sort(sortFn);
    const females = submissions.filter((s) => s.gender === "P").sort(sortFn);

    const assignSnake = (list: PlacementSubmission[], startReversed: boolean) => {
      list.forEach((student, idx) => {
        const round = Math.floor(idx / k);
        const posInRound = idx % k;
        const goReverse = startReversed ? round % 2 === 0 : round % 2 === 1;
        const classIdx = goReverse ? k - 1 - posInRound : posInRound;
        assignmentMap.set(student.id, classNames[classIdx]);
      });
    };

    assignSnake(males, false);
    assignSnake(females, true);
  }

  const assignments = submissions.map((s) => ({
    submissionId: s.id,
    assignedClassName: assignmentMap.get(s.id) ?? classNames[0],
  }));

  const updatedSubmissions: PlacementSubmission[] = submissions.map((s) => ({
    ...s,
    assignedClassName: assignmentMap.get(s.id) ?? classNames[0],
  }));

  return {
    assignments,
    classSummaries: computePlacementClassSummaries(updatedSubmissions, classNames),
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildPlacementCsv(
  submissions: readonly PlacementSubmission[]
): string {
  const headers = [
    "No",
    "No Pendaftaran / NISN",
    "Nama Lengkap",
    "L/P",
    "Asal SD/MI",
    "Kelas Pemetaan",
    "Skor Literasi Baca",
    "Skor Numerik",
    "Skor Soal Cerita",
    "Skor Total",
    "Kategori Kesiapan",
    "Kelancaran Baca (Skrining)",
    "Kebiasaan Belajar (Skrining)",
    "Pendampingan di Rumah",
    "Minat / Bakat Awal",
    "Catatan Guru BK",
  ];

  const sorted = [...submissions].sort(
    (a, b) =>
      (a.assignedClassName ?? "ZZZ").localeCompare(b.assignedClassName ?? "ZZZ", "id") ||
      a.fullName.localeCompare(b.fullName, "id")
  );

  const lines = [headers.map(escapeCsvCell).join(",")];
  sorted.forEach((s, idx) => {
    lines.push(
      [
        idx + 1,
        s.registrationNo,
        s.fullName,
        s.gender,
        s.originSchool,
        s.assignedClassName ?? "Belum Dipetakan",
        s.literasiScore,
        s.numerikScore,
        s.soalCeritaScore,
        s.totalScore,
        formatReadinessLabel(s.readinessLevel),
        s.screening.readingFluency,
        s.screening.studyHabit,
        s.screening.homeSupport,
        s.screening.interestNote,
        s.counselorNote ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  });

  return `\uFEFF${lines.join("\r\n")}`;
}
