const MAX_JOURNAL_TARGET_LENGTH = 180;

/**
 * Memformat label `targetSubject` untuk entri Jurnal Harian BK agar selalu ringkas
 * dan mematuhi batas skema database (`VARCHAR(180)`).
 */
export function formatJournalTargetLabel(input: {
  mode: "whole_class" | "students";
  className: string;
  classStudentCount?: number;
  studentNames?: string[];
}): string {
  const cleanClass = input.className.trim();
  if (!cleanClass) return "";

  if (input.mode === "whole_class") {
    const count = input.classStudentCount ?? 0;
    const label =
      count > 0 ? `Kelas ${cleanClass} (${count} Siswa)` : `Kelas ${cleanClass}`;
    return label.slice(0, MAX_JOURNAL_TARGET_LENGTH);
  }

  const names = (input.studentNames ?? []).map((n) => n.trim()).filter(Boolean);
  if (names.length === 0) return "";

  const suffix = ` (Kelas ${cleanClass})`;
  const full = `${names.join(", ")}${suffix}`;
  if (full.length <= MAX_JOURNAL_TARGET_LENGTH) {
    return full;
  }

  // Muat sebanyak mungkin nama di depan sambil menyisakan ringkasan jumlah siswa lain
  const kept: string[] = [];
  for (let i = 0; i < names.length; i++) {
    const remaining = names.length - (i + 1);
    const candidateNames = [...kept, names[i]];
    const candidateTail =
      remaining > 0 ? ` + ${remaining} siswa lain${suffix}` : suffix;
    const candidate = `${candidateNames.join(", ")}${candidateTail}`;
    if (candidate.length <= MAX_JOURNAL_TARGET_LENGTH) {
      kept.push(names[i]);
    } else {
      break;
    }
  }

  if (kept.length > 0) {
    const restCount = names.length - kept.length;
    return `${kept.join(", ")} + ${restCount} siswa lain${suffix}`.slice(
      0,
      MAX_JOURNAL_TARGET_LENGTH
    );
  }

  // Fallback ekstrem bila 1 nama siswa melebihi ~165 karakter
  const allowedNameLen = Math.max(20, MAX_JOURNAL_TARGET_LENGTH - suffix.length - 3);
  return `${names[0].slice(0, allowedNameLen)}...${suffix}`;
}
