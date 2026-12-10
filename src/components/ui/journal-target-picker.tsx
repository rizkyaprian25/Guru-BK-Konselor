"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Search, UserCheck, Users, X } from "lucide-react";
import type { NetriClass, NetriStudent } from "@/contracts";
import { formatJournalTargetLabel } from "@/core/domain/journal-target";
import { cachedFetchJson } from "@/core/offline/client-cache";

type PickerScope = "whole_class" | "students";

export interface JournalTargetPrefill {
  classId?: string;
  className?: string;
  studentId?: string;
  studentName?: string;
}

/**
 * Pemilih sasaran layanan berjenjang untuk Jurnal Harian BK:
 * 1) Guru memilih kelas (7A–9G) atau mode manual khusus;
 * 2) Setelah kelas dipilih, baru memuat daftar siswa kelas tersebut (limit=50)
 *    untuk memilih "Sekaligus Sekelas" maupun 1 atau beberapa siswa sekaligus.
 */
export function JournalTargetPicker({
  classes,
  value,
  onChange,
  resetSignal = 0,
  prefill,
}: {
  classes: NetriClass[];
  value: string;
  onChange: (nextTarget: string) => void;
  resetSignal?: number;
  prefill?: JournalTargetPrefill | null;
}) {
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [isManualMode, setIsManualMode] = useState<boolean>(false);
  const [scope, setScope] = useState<PickerScope>("whole_class");
  const [classStudents, setClassStudents] = useState<NetriStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = useState<boolean>(false);
  const [studentSearch, setStudentSearch] = useState<string>("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? null,
    [classes, selectedClassId]
  );

  // Reset saat formulir disimpan atau tombol batal diklik
  useEffect(() => {
    if (resetSignal === 0) return;
    setSelectedClassId("");
    setIsManualMode(false);
    setScope("whole_class");
    setClassStudents([]);
    setStudentSearch("");
    setSelectedStudentIds([]);
  }, [resetSignal]);

  // Sinkronkan prefill (mis. dari pintasan "Catat ke Jurnal" di Ajuan Konseling)
  useEffect(() => {
    if (!prefill) return;
    const matchedClass =
      classes.find((c) => c.id === prefill.classId) ??
      classes.find((c) => c.name.toLowerCase() === prefill.className?.toLowerCase());
    if (matchedClass) {
      setIsManualMode(false);
      setSelectedClassId(matchedClass.id);
      if (prefill.studentId || prefill.studentName) {
        setScope("students");
        setSelectedStudentIds(prefill.studentId ? [prefill.studentId] : []);
      } else {
        setScope("whole_class");
      }
    }
  }, [prefill, classes]);

  // Muat siswa KHUSUS kelas yang dipilih saat mode "Pilih Siswa" atau untuk lookup nama
  useEffect(() => {
    if (!selectedClassId || isManualMode) {
      setClassStudents([]);
      return;
    }

    let cancelled = false;
    setLoadingStudents(true);

    cachedFetchJson<{
      success: boolean;
      data?: { items: NetriStudent[] };
    }>(`/api/v1/netri/students?classId=${encodeURIComponent(selectedClassId)}&limit=50`, 60_000)
      .then((json) => {
        if (cancelled) return;
        if (json.success && json.data?.items) {
          setClassStudents(json.data.items);
        } else {
          setClassStudents([]);
        }
      })
      .catch(() => {
        if (!cancelled) setClassStudents([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingStudents(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedClassId, isManualMode]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter((s) => {
      const nis = (s.nis || s.nisn || "").toLowerCase();
      return s.fullName.toLowerCase().includes(q) || nis.includes(q);
    });
  }, [classStudents, studentSearch]);

  const selectedStudentsList = useMemo(
    () => classStudents.filter((s) => selectedStudentIds.includes(s.id)),
    [classStudents, selectedStudentIds]
  );

  function handleSelectClassChange(nextVal: string) {
    setStudentSearch("");
    setSelectedStudentIds([]);

    if (nextVal === "__MANUAL__") {
      setSelectedClassId("");
      setIsManualMode(true);
      return;
    }

    setIsManualMode(false);
    setSelectedClassId(nextVal);
    if (!nextVal) {
      onChange("");
      return;
    }

    const cls = classes.find((c) => c.id === nextVal);
    if (cls && scope === "whole_class") {
      onChange(
        formatJournalTargetLabel({
          mode: "whole_class",
          className: cls.name,
          classStudentCount: cls.studentCount,
        })
      );
    } else if (scope === "students") {
      onChange("");
    }
  }

  function handleScopeChange(nextScope: PickerScope) {
    setScope(nextScope);
    if (!selectedClass) return;

    if (nextScope === "whole_class") {
      onChange(
        formatJournalTargetLabel({
          mode: "whole_class",
          className: selectedClass.name,
          classStudentCount: selectedClass.studentCount,
        })
      );
    } else {
      const names = classStudents
        .filter((s) => selectedStudentIds.includes(s.id))
        .map((s) => s.fullName);
      onChange(
        formatJournalTargetLabel({
          mode: "students",
          className: selectedClass.name,
          studentNames: names,
        })
      );
    }
  }

  function toggleStudentSelection(student: NetriStudent) {
    if (!selectedClass) return;
    const exists = selectedStudentIds.includes(student.id);
    const nextIds = exists
      ? selectedStudentIds.filter((id) => id !== student.id)
      : [...selectedStudentIds, student.id];
    setSelectedStudentIds(nextIds);

    const names = classStudents
      .filter((s) => nextIds.includes(s.id))
      .map((s) => s.fullName);

    onChange(
      formatJournalTargetLabel({
        mode: "students",
        className: selectedClass.name,
        studentNames: names,
      })
    );
  }

  return (
    <div className="space-y-2.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="journal-class-select" className="font-semibold text-slate-700">
          Sasaran Layanan (Terhubung Netri SMS)
        </label>
        {value && (
          <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{value}</span>
          </span>
        )}
      </div>

      {/* Langkah 1: Pilih Kelas dulu (7A-9G) atau Sasaran Manual */}
      <select
        id="journal-class-select"
        value={isManualMode ? "__MANUAL__" : selectedClassId}
        onChange={(e) => handleSelectClassChange(e.target.value)}
        className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm font-medium text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
      >
        <option value="">-- Pilih Kelas Terlebih Dahulu (7A–9G) --</option>
        {classes.map((cls) => (
          <option key={cls.id} value={cls.id}>
            Kelas {cls.name} ({cls.studentCount} siswa)
          </option>
        ))}
        <option value="__MANUAL__">Sasaran Khusus / Lintas Kelas (Tulis Manual)</option>
      </select>

      {/* Langkah 2: Muncul HANYA setelah kelas dipilih */}
      {selectedClass && !isManualMode && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleScopeChange("whole_class")}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                scope === "whole_class"
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Users className="h-4 w-4 shrink-0" />
              <span>Sekaligus Sekelas {selectedClass.name}</span>
            </button>

            <button
              type="button"
              onClick={() => handleScopeChange("students")}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                scope === "students"
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <UserCheck className="h-4 w-4 shrink-0" />
              <span>Pilih Siswa Kelas {selectedClass.name}</span>
            </button>
          </div>

          {scope === "whole_class" ? (
            <p className="text-xs text-slate-600">
              Sasaran otomatis diisi{" "}
              <strong className="text-slate-900">
                Kelas {selectedClass.name} ({selectedClass.studentCount} Siswa)
              </strong>{" "}
              — cocok untuk Bimbingan Klasikal.
            </p>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder={`Cari nama / NIS di Kelas ${selectedClass.name}...`}
                    className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)]"
                  />
                </div>
                {selectedStudentIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudentIds([]);
                      onChange("");
                    }}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Reset ({selectedStudentIds.length})
                  </button>
                )}
              </div>

              {selectedStudentsList.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedStudentsList.map((stu) => (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => toggleStudentSelection(stu)}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-900 hover:bg-blue-200"
                    >
                      <span>{stu.fullName}</span>
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}

              <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5">
                {loadingStudents ? (
                  <p className="p-3 text-xs text-slate-500">
                    Memuat daftar siswa Kelas {selectedClass.name}...
                  </p>
                ) : filteredStudents.length === 0 ? (
                  <p className="p-3 text-xs text-slate-500">
                    Tidak ada siswa yang cocok di Kelas {selectedClass.name}.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {filteredStudents.map((stu) => {
                      const checked = selectedStudentIds.includes(stu.id);
                      const nisVal = stu.nis || stu.nisn;
                      return (
                        <li key={stu.id}>
                          <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm hover:bg-slate-50">
                            <span className="flex min-w-0 items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleStudentSelection(stu)}
                                className="h-4 w-4 shrink-0 rounded border-slate-300 text-[var(--brand-primary)]"
                              />
                              <span className="truncate font-medium text-slate-900">
                                {stu.fullName}
                              </span>
                            </span>
                            {nisVal && (
                              <span className="shrink-0 font-mono text-xs text-slate-500">
                                {nisVal}
                              </span>
                            )}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Pilih 1 siswa untuk Konseling Individual atau centang beberapa siswa untuk layanan kelompok.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Mode Manual atau Pratinjau Nilai Edit yang Sudah Ada */}
      {(isManualMode || (!selectedClassId && value)) && (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={180}
          placeholder="Contoh: Wali Kelas VII & Orang Tua / Tim Pengembang"
          className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
        />
      )}
    </div>
  );
}
