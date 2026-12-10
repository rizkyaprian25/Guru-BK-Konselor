"use client";

import { useEffect, useState } from "react";
import { Check, Search, Users } from "lucide-react";
import type { NetriClass, NetriStudent } from "@/contracts";
import { cachedFetchJson } from "@/core/offline/client-cache";

// Pemilih siswa pintar untuk 884+ siswa Netri SMS: filter 22 kelas + pencarian real-time ke server
export function StudentPicker({
  classes,
  value,
  selectedStudent,
  onSelect,
  label = "Pilih Peserta Didik (Netri SMS)",
}: {
  classes: NetriClass[];
  value: string;
  selectedStudent?: NetriStudent | null;
  onSelect: (student: NetriStudent) => void;
  label?: string;
}) {
  const [classFilter, setClassFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [students, setStudents] = useState<NetriStudent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    const delayMs = search.trim() ? 220 : 0;
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        params.set("limit", "45");
        if (classFilter) params.set("classId", classFilter);
        if (search.trim()) params.set("search", search.trim());

        const url = `/api/v1/netri/students?${params.toString()}`;
        const json = await cachedFetchJson<{
          success: boolean;
          data?: { items: NetriStudent[] };
        }>(url, 30_000);
        if (!cancelled && json.success && json.data) {
          setStudents(json.data.items);
        }
      } catch {
        // Biarkan daftar sebelumnya tetap terlihat jika jaringan melambat
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [classFilter, search]);

  const active =
    selectedStudent ??
    students.find((s) => s.id === value) ??
    null;

  function formatStudentOptionLabel(s: NetriStudent): string {
    const nisVal = s.nis || s.nisn;
    return `${s.fullName} — Kelas ${s.className}${nisVal ? ` (NIS ${nisVal})` : ""}`;
  }

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-800">{label}</span>
        {active && (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
            <Check className="h-3.5 w-3.5" />
            {active.fullName} ({active.className})
          </span>
        )}
      </div>

      <div className="grid gap-2.5 md:grid-cols-12">
        <select
          aria-label="Filter kelas"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="min-h-[44px] w-full min-w-0 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none focus:border-[var(--brand-primary)] focus:bg-white md:col-span-5"
        >
          <option value="">Semua Kelas ({classes.length})</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Kelas {c.name} ({c.studentCount} siswa)
            </option>
          ))}
        </select>

        <div className="relative md:col-span-7">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama atau NIS"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
          />
        </div>
      </div>

      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          const picked = students.find((s) => s.id === e.target.value);
          if (picked) onSelect(picked);
        }}
        className="min-h-[44px] w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-[var(--brand-primary)]"
      >
        {active && !students.some((s) => s.id === active.id) && (
          <option value={active.id}>{formatStudentOptionLabel(active)}</option>
        )}
        {students.length === 0 && !active && (
          <option value="">
            {loading ? "Memuat daftar siswa..." : "Tidak ada siswa cocok"}
          </option>
        )}
        {students.length > 0 &&
          students.map((s) => (
            <option key={s.id} value={s.id}>
              {formatStudentOptionLabel(s)}
            </option>
          ))}
      </select>

      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <Users className="h-3.5 w-3.5" />
        {loading
          ? "Memuat daftar peserta didik..."
          : `Tersedia ${students.length} pilihan siswa ${classFilter ? "pada kelas terpilih" : "(filter kelas atau ketik nama/NIS)"}.`}
      </p>
    </div>
  );
}
