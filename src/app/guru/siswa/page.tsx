"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Check, Search } from "lucide-react";
import type { NetriClass, NetriStudent } from "@/contracts";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

// Halaman Kelas & Siswa dari Netri SMS (tanpa input ulang manual atau buat kode kelas)
export default function GuruSiswaPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [students, setStudents] = useState<NetriStudent[]>([]);
  const [respondedIds, setRespondedIds] = useState<Set<string>>(new Set());
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const loadStudents = useCallback(async (classId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = classId ? `?classId=${encodeURIComponent(classId)}` : "";
      const [ovRes, stRes, imuRes] = await Promise.all([
        fetch("/api/v1/netri/overview"),
        fetch(`/api/v1/netri/students${qs}`),
        fetch("/api/v1/assessments/imupd"),
      ]);
      const [ovJson, stJson, imuJson] = await Promise.all([
        ovRes.json(),
        stRes.json(),
        imuRes.json(),
      ]);

      if (!ovJson.success || !stJson.success) {
        throw new Error("Gagal mengambil daftar kelas & siswa Netri.");
      }

      setClasses(ovJson.data.classes);
      setStudents(stJson.data.items);
      if (imuJson.success) {
        const ids = new Set<string>(
          (imuJson.data.responses as Array<{ studentId: string }>).map((r) => r.studentId)
        );
        setRespondedIds(ids);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data siswa.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudents(selectedClassId || undefined);
  }, [loadStudents, selectedClassId]);

  async function copyStudentPortalLink() {
    const url = `${window.location.origin}/akses-siswa`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const filtered = students.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return s.fullName.toLowerCase().includes(q) || s.nisn.includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Kelas &amp; Siswa (Netri SMS)</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Master data rombel VII–IX dan biodata siswa tersinkron otomatis dari Netri.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copyStudentPortalLink()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Tautan Disalin!" : "Salin Tautan Portal Siswa"}
        </button>
      </div>

      {/* Filter Kelas & Pencarian */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
        <select
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
        >
          <option value="">Semua Kelas (VII–IX)</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              Kelas {cls.name} (Wali: {cls.homeroomTeacherName ?? "-"})
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            placeholder="Cari nama atau NISN siswa..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadStudents(selectedClassId || undefined)} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada data siswa yang cocok"
          description="Ubah filter kelas atau kata kunci pencarian nama/NISN."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                <th className="px-4 py-3">NIS / NISN</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">L/P</th>
                <th className="px-4 py-3">Kelas</th>
                <th className="px-4 py-3">Orang Tua / Wali</th>
                <th className="px-4 py-3">Status IMU-PD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((s) => {
                const filled = respondedIds.has(s.id);
                return (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-mono text-xs">
                      {s.nis ?? "-"} / {s.nisn}
                    </td>
                    <td className="px-4 py-3 font-semibold">{s.fullName}</td>
                    <td className="px-4 py-3">{s.gender}</td>
                    <td className="px-4 py-3">{s.className}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                      {s.parentName ?? "-"} ({s.parentPhone ?? "-"})
                    </td>
                    <td className="px-4 py-3">
                      {filled ? (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          Sudah Mengisi
                        </span>
                      ) : (
                        <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                          Belum Mengisi
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
