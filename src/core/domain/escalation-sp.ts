import type { EscalationLevel, WarningLetterType } from "@/contracts";

// Urutan eskalasi pembinaan siswa SMP NON-POIN
const ESCALATION_ORDER: readonly EscalationLevel[] = [
  "pembinaan_lisan",
  "surat_perjanjian",
  "sp1",
  "sp2",
  "sp3",
];

const ESCALATION_LABELS: Readonly<Record<EscalationLevel, string>> = {
  pembinaan_lisan: "Pembinaan Lisan",
  surat_perjanjian: "Surat Perjanjian Siswa",
  sp1: "Surat Peringatan 1 (SP 1)",
  sp2: "Surat Peringatan 2 (SP 2)",
  sp3: "Surat Peringatan 3 (SP 3)",
};

const LETTER_PREFIX_CODE: Readonly<Record<WarningLetterType, string>> = {
  surat_perjanjian: "SPj-BK",
  sp1: "SP1-BK",
  sp2: "SP2-BK",
  sp3: "SP3-BK",
  panggilan_ortu: "PGL-BK",
};

export function getEscalationLabel(level: EscalationLevel): string {
  return ESCALATION_LABELS[level];
}

// Menentukan tingkat eskalasi berikutnya secara otomatis bila kasus berulang
export function getNextEscalationLevel(current: EscalationLevel): EscalationLevel {
  const idx = ESCALATION_ORDER.indexOf(current);
  if (idx === -1 || idx >= ESCALATION_ORDER.length - 1) {
    return "sp3";
  }
  return ESCALATION_ORDER[idx + 1];
}

// Membuat nomor surat dinas BK resmi Kemendikbud otomatis
// Contoh: "421.3/004/SP1-BK/SMPN3/VIII/2026"
export function generateLetterNumber(
  letterType: WarningLetterType,
  sequenceNumber: number,
  issuedDateIso: string
): string {
  const romanMonths = [
    "I",
    "II",
    "III",
    "IV",
    "V",
    "VI",
    "VII",
    "VIII",
    "IX",
    "X",
    "XI",
    "XII",
  ];
  const [yearStr, monthStr] = issuedDateIso.split("-");
  const monthIdx = Math.max(0, Math.min(11, Number.parseInt(monthStr, 10) - 1));
  const paddedSeq = String(Math.max(1, sequenceNumber)).padStart(3, "0");

  return `421.3/${paddedSeq}/${LETTER_PREFIX_CODE[letterType]}/SMPN3/${romanMonths[monthIdx]}/${yearStr}`;
}
