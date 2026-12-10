"use client";

import { useEffect, useState } from "react";
import { Check, Search, Users } from "lucide-react";
import type { NetriClass, NetriStudent } from "@/contracts";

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
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("limit", "45");
        if (classFilter) params.set("classId", classFilter);
        if (search.trim()) params.set("search", search.trim());

        const res = await fetch(`/api/v1/netri/students?${params.toString()}`);
        const json = await res.json();
        if (json.success) {
          setStudents(json.data.items);
        }
      } catch {
        // Biarkan daftar sebelumnya tetap terlihat jika jaringan melambat
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [classFilter, search]);

  const active =
    selectedStudent ??
    students.find((s) => s.id === value) ??
    null;

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">{label}</span>
        {active && (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
            <Check className="h-3 w-3" />
            {active.fullName} ({active.className})
          </span>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <select
          aria-label="Filter kelas"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="min-h-[38px] w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-slate-50 px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
        >
          <option value="">Semua Kelas (22 Rombel)</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Kelas {c.name} ({c.studentCount} siswa)
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama / NIS siswa..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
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
        className="min-h-[42px] w-full min-w-0 truncate rounded-xl border border-[var(--border-subtle)] bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-[var(--brand-primary)]"
      >
        {active && !students.some((s) => s.id === active.id) && (
          <option value={active.id}>
            {active.fullName} — Kelas {active.className} (NIS {active.nis ?? active.nisn})
          </option>
        )}
        {students.length === 0 ? (
          <option value="">
            {loading ? "Memuat daftar siswa..." : "Tidak ada siswa cocok"}
          </option>
        ) : (
          students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.fullName} — Kelas {s.className} (NIS {s.nis ?? s.nisn})
            </option>
          ))
        )}
      </select>

      <p className="flex items-center gap-1 text-[11px] text-slate-500">
        <Users className="h-3 w-3" />
        {loading
          ? "Mencari di database Netri SMS..."
          : `Menampilkan ${students.length} siswa ${classFilter ? "di kelas terpilih" : "(gunakan filter kelas atau ketik nama untuk mempersempit)"}.`}
      </p>
    </div>
  );
}
