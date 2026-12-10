"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileBadge2,
  Search,
} from "lucide-react";
import type { NetriAttendanceAlert, NetriClass, NetriStudent } from "@/contracts";
import { cachedFetchJson } from "@/core/offline/client-cache";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

const PAGE_SIZE = 45;

// Halaman Daftar Kelas & 884 Siswa dari Netri SMS (Paginasi & Pencarian Server-Side)
export default function GuruSiswaPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [students, setStudents] = useState<NetriStudent[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [page, setPage] = useState(1);
  const [respondedIds, setRespondedIds] = useState<Set<string>>(new Set());
  const [alertsMap, setAlertsMap] = useState<Map<string, NetriAttendanceAlert>>(new Map());
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [imuStatusFilter, setImuStatusFilter] = useState<"all" | "filled" | "unfilled">("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [copied, setCopied] = useState(false);

  // Debounce pencarian agar tidak memboroskan request ke Supabase
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(searchInput.trim());
    }, 260);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Muat ringkasan kelas, radar absensi, dan responden IMU-PD sekali di awal
  useEffect(() => {
    Promise.all([
      cachedFetchJson<{
        success: boolean;
        data: { classes: NetriClass[]; attendanceAlerts: NetriAttendanceAlert[] };
      }>("/api/v1/netri/overview"),
      fetch("/api/v1/assessments/imupd").then((res) => res.json()),
    ])
      .then(([ovJson, imuJson]) => {
        if (ovJson.success) {
          setClasses(ovJson.data.classes);
          const map = new Map<string, NetriAttendanceAlert>();
          for (const a of ovJson.data.attendanceAlerts) {
            map.set(a.studentId, a);
          }
          setAlertsMap(map);
        }
        if (imuJson.success) {
          setRespondedIds(
            new Set(
              (imuJson.data.responses as Array<{ studentId: string }>).map(
                (r) => r.studentId
              )
            )
          );
        }
      })
      .catch(() => {});
  }, []);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(PAGE_SIZE));
      if (selectedClassId) params.set("classId", selectedClassId);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const stRes = await fetch(`/api/v1/netri/students?${params.toString()}`);
      const stJson = await stRes.json();

      if (!stJson.success) {
        throw new Error(stJson.error?.message ?? "Gagal mengambil daftar siswa Netri.");
      }

      setStudents(stJson.data.items);
      setTotalStudents(stJson.data.total ?? stJson.data.items.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data siswa.");
    } finally {
      setLoading(false);
    }
  }, [page, selectedClassId, debouncedSearch]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  async function copyStudentPortalLink() {
    const url = `${window.location.origin}/akses-siswa`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Tautan Portal Siswa berhasil disalin.");
    setTimeout(() => setCopied(false), 2000);
  }

  const totalPages = Math.max(1, Math.ceil(totalStudents / PAGE_SIZE));
  const startRow = totalStudents === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endRow = Math.min(page * PAGE_SIZE, totalStudents);
  const selectedClassObj = classes.find((c) => c.id === selectedClassId);
  const displayedStudents =
    imuStatusFilter === "all"
      ? students
      : students.filter((s) =>
          imuStatusFilter === "filled" ? respondedIds.has(s.id) : !respondedIds.has(s.id)
        );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kelas & Daftar Peserta Didik"
        description="Daftar kelas, NIS, jenis kelamin, wali kelas, dan pantauan kehadiran ditarik otomatis dari data pokok Netri sekolah."
        badge={`${totalStudents} Siswa Terdata`}
        guide={{
          title: "Cara Menggunakan Daftar Siswa",
          steps: [
            "Filter berdasarkan kelas atau ketik nama/NIS untuk menemukan siswa dengan cepat.",
            "Gunakan filter status IMU-PD untuk memantau siswa yang belum mengisi angket kebutuhan.",
            "Klik Buka Profil untuk melihat rincian asesmen, kasus, dan cetak Rapor BK siswa tersebut.",
          ],
        }}
        actions={
          <button
            type="button"
            onClick={() => void copyStudentPortalLink()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Tautan Disalin" : "Salin Tautan Siswa"}
          </button>
        }
      />

      {/* Bar Filter Kelas, Status IMU-PD & Pencarian Server */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <select
          aria-label="Filter Kelas"
          value={selectedClassId}
          onChange={(e) => {
            setPage(1);
            setSelectedClassId(e.target.value);
          }}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
        >
          <option value="">Semua Kelas ({classes.length} Rombel)</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              Kelas {cls.name} ({cls.studentCount} siswa) — Wali: {cls.homeroomTeacherName ?? "Belum ditetapkan"}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter Status IMU-PD"
          value={imuStatusFilter}
          onChange={(e) =>
            setImuStatusFilter(e.target.value as "all" | "filled" | "unfilled")
          }
          className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
        >
          <option value="all">Semua Status IMU-PD</option>
          <option value="filled">Sudah Mengisi IMU-PD</option>
          <option value="unfilled">Belum Mengisi IMU-PD</option>
        </select>

        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Contoh: Ahmad atau 262707001"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
          />
        </div>
      </div>

      {selectedClassObj && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-sm text-blue-950">
          <span>
            <strong>Kelas {selectedClassObj.name}</strong> • Wali Kelas:{" "}
            <strong>{selectedClassObj.homeroomTeacherName ?? "Belum ditetapkan"}</strong>
            {!selectedClassObj.homeroomTeacherName && (
              <>
                {" "}
                —{" "}
                <Link href="/guru/sekolah" className="font-semibold underline">
                  Atur di Sekolah
                </Link>
              </>
            )}
          </span>
          <span className="font-semibold">{selectedClassObj.studentCount} Peserta Didik Aktif</span>
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadStudents()} />
      ) : displayedStudents.length === 0 ? (
        <EmptyState
          title="Tidak ada peserta didik yang cocok"
          description="Ubah pilihan kelas, filter IMU-PD, atau kata kunci pencarian nama/NIS."
        />
      ) : (
        <div className="space-y-3">
          {/* Tampilan Kartu Mobile (< md) */}
          <div className="space-y-3 md:hidden">
            {displayedStudents.map((s) => {
              const filled = respondedIds.has(s.id);
              const alert = alertsMap.get(s.id);
              return (
                <article
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-base font-bold text-slate-900">{s.fullName}</div>
                      <div className="text-xs text-slate-500">
                        Kelas {s.className} • NIS{" "}
                        <span className="font-mono font-semibold">{s.nis ?? s.nisn}</span> • {s.gender}
                      </div>
                    </div>
                    <Link
                      href={`/guru/rapor-bk?studentId=${encodeURIComponent(s.id)}`}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[var(--brand-primary)] hover:bg-blue-50"
                    >
                      <FileBadge2 className="h-4 w-4" />
                      Buka Profil
                    </Link>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {alert ? (
                      <span className="inline-flex flex-col whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs leading-snug font-semibold text-rose-700">
                        <span>{alert.alfaCount}x Alfa</span>
                        <span>{alert.lateCount}x Telat</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                        Kehadiran Baik
                      </span>
                    )}
                    {filled ? (
                      <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                        IMU-PD: Sudah
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                        IMU-PD: Belum
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Tampilan Tabel Desktop (md ke atas) */}
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">NIS</th>
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3 text-center">L/P</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Kehadiran Netri</th>
                  <th className="px-4 py-3">Asesmen IMU-PD</th>
                  <th className="px-4 py-3 text-right">Rapor BK</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedStudents.map((s, idx) => {
                  const filled = respondedIds.has(s.id);
                  const alert = alertsMap.get(s.id);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs tabular-nums text-slate-500">
                        {startRow + idx}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                        {s.nis ?? s.nisn}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {s.fullName}
                      </td>
                      <td className="px-4 py-3 text-center text-xs font-medium text-slate-600">
                        {s.gender}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        {s.className}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {alert ? (
                          <span className="inline-flex flex-col whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 leading-snug font-semibold text-rose-700">
                            <span>{alert.alfaCount}x Alfa</span>
                            <span>{alert.lateCount}x Telat</span>
                          </span>
                        ) : (
                          <span className="inline-flex whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                            Terpantau Baik
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {filled ? (
                          <span className="inline-flex whitespace-nowrap rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                            Sudah Mengisi
                          </span>
                        ) : (
                          <span className="inline-flex whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            Belum Mengisi
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/guru/rapor-bk?studentId=${encodeURIComponent(s.id)}`}
                          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-blue-50"
                        >
                          <FileBadge2 className="h-3.5 w-3.5 shrink-0" />
                          <span>Buka Profil</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Kontrol Paginasi */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            <span>
              Menampilkan <strong>{startRow}–{endRow}</strong> dari{" "}
              <strong>{totalStudents}</strong> siswa
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Sebelumnya
              </button>
              <span className="px-2 font-semibold text-slate-800 tabular-nums">
                Hal {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
