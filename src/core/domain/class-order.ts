import type { GradeLevel } from "@/contracts";

/**
 * Mengambil bobot angka tingkat kelas (VII -> 7, VIII -> 8, IX -> 9)
 * sehingga pengurutan tidak memakai urutan alfabet string Romawi ("IX" < "VII").
 */
export function getGradeSortWeight(
  gradeLevel?: GradeLevel | string | null,
  className?: string | null
): number {
  const g = (gradeLevel ?? "").trim().toUpperCase();
  if (g === "VII" || g === "7") return 7;
  if (g === "VIII" || g === "8") return 8;
  if (g === "IX" || g === "9") return 9;

  const n = (className ?? "").trim().toUpperCase();
  const numericPrefix = n.match(/^(\d+)/);
  if (numericPrefix) {
    return Number(numericPrefix[1]);
  }
  if (/^VIII(?:\b|[-_\s])/.test(n)) return 8;
  if (/^VII(?:\b|[-_\s])/.test(n)) return 7;
  if (/^IX(?:\b|[-_\s])/.test(n)) return 9;

  return 99;
}

/** Membandingkan dua label kelas secara alami dari tingkat VII (7A) hingga IX (9G). */
export function compareClassLabels(labelA: string, labelB: string): number {
  const wA = getGradeSortWeight(undefined, labelA);
  const wB = getGradeSortWeight(undefined, labelB);
  if (wA !== wB) return wA - wB;
  return labelA.localeCompare(labelB, "id", {
    numeric: true,
    sensitivity: "base",
  });
}

/** Mengurutkan daftar objek kelas Netri dari Kelas 7A paling atas sampai Kelas 9G paling bawah. */
export function sortNetriClasses<
  T extends { name: string; gradeLevel?: GradeLevel | string | null }
>(classes: readonly T[]): T[] {
  return [...classes].sort((a, b) => {
    const wA = getGradeSortWeight(a.gradeLevel, a.name);
    const wB = getGradeSortWeight(b.gradeLevel, b.name);
    if (wA !== wB) return wA - wB;
    return a.name.localeCompare(b.name, "id", {
      numeric: true,
      sensitivity: "base",
    });
  });
}
