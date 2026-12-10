"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  MessageSquareHeart,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import type { NetriAttendanceAlert, NetriClass, NetriSchool } from "@/contracts";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

interface DashboardOverview {
  school: NetriSchool;
  classes: NetriClass[];
  totalStudents: number;
  attendanceAlerts: NetriAttendanceAlert[];
}

interface CounselingReqRow {
  id: string;
  studentName: string;
  className: string;
  requestedDatetime: string;
  serviceKind: string;
  location: string;
  studentNote: string;
  status: string;
}

interface ImuSummaryItem {
  id: string;
  analysis: {
    domainScores: Array<{ domain: string; percentage: number }>;
  };
}

// Dasbor Guru BK: 4 kartu KPI, Ajuan Konseling Masuk, Radar Absensi Netri, & Ringkasan 4 Bidang IMU-PD
export default function GuruDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [requests, setRequests] = useState<CounselingReqRow[]>([]);
  const [responses, setResponses] = useState<ImuSummaryItem[]>([]);
  const [casesCount, setCasesCount] = useState(0);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, reqRes, imuRes, caseRes] = await Promise.all([
        fetch("/api/v1/netri/overview"),
        fetch("/api/v1/counseling/requests"),
        fetch("/api/v1/assessments/imupd"),
        fetch("/api/v1/cases"),
      ]);

      const [ovJson, reqJson, imuJson, caseJson] = await Promise.all([
        ovRes.json(),
        reqRes.json(),
        imuRes.json(),
        caseRes.json(),
      ]);

      if (!ovJson.success) throw new Error(ovJson.error?.message ?? "Gagal memuat Netri.");
      setOverview(ovJson.data);
      setRequests(reqJson.success ? reqJson.data : []);
      setResponses(imuJson.success ? imuJson.data.responses : []);
      setCasesCount(caseJson.success ? caseJson.data.cases.length : 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data dasbor.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleQuickStatus(id: string, status: "diterima" | "selesai") {
    setUpdatingId(id);
    try {
      const res = await fetch("/api/v1/counseling/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        setRequests((prev) =>
          prev.map((item) => (item.id === id ? { ...item, status } : item))
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error || !overview) {
    return (
      <ErrorState
        message={error ?? "Data dasbor tidak tersedia."}
        onRetry={() => void loadDashboard()}
      />
    );
  }

  const pendingRequests = requests.filter((r) => r.status === "menunggu").length;
  const domains = ["pribadi", "sosial", "belajar", "karir"] as const;
  const avgDomain = domains.map((d) => {
    if (responses.length === 0) return { domain: d, avg: 0 };
    const total = responses.reduce((acc, item) => {
      const found = item.analysis.domainScores.find((x) => x.domain === d);
      return acc + (found?.percentage ?? 0);
    }, 0);
    return { domain: d, avg: Math.round(total / responses.length) };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dasbor Guru BK</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {overview.school.name} • Tahun Ajar {overview.school.activeAcademicYear} (Semester{" "}
            {overview.school.activeSemester})
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]"
        >
          <RefreshCw className="h-4 w-4" />
          Segarkan Data Netri
        </button>
      </div>

      {/* 4 Kartu KPI */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Siswa Aktif (Netri)</span>
            <Users className="h-4 w-4 text-[var(--brand-primary)]" />
          </div>
          <div className="mt-2 text-3xl font-bold tabular-nums">{overview.totalStudents}</div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            Tersebar di {overview.classes.length} kelas (VII–IX)
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Ajuan Konseling</span>
            <MessageSquareHeart className="h-4 w-4 text-[var(--brand-primary)]" />
          </div>
          <div className="mt-2 text-3xl font-bold tabular-nums">{requests.length}</div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            {pendingRequests} menunggu konfirmasi jadwal
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Responden IMU-PD</span>
            <ClipboardCheck className="h-4 w-4 text-[var(--brand-primary)]" />
          </div>
          <div className="mt-2 text-3xl font-bold tabular-nums">{responses.length}</div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            Profil kebutuhan individu &amp; kelas aktif
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Kasus &amp; Radar Alfa</span>
            <ShieldAlert className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-bold tabular-nums">
            {casesCount} / {overview.attendanceAlerts.length}
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            Kasus pembinaan aktif / sinyal alfa Netri
          </div>
        </div>
      </section>

      {/* Tabel Ajuan Konseling Masuk */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Ajuan Konseling Masuk</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Catatan siswa terenkripsi AES-256-GCM dan hanya terlihat oleh Guru BK.
            </p>
          </div>
          <Link
            href="/guru/konseling"
            className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
          >
            Kelola Semua
          </Link>
        </div>

        {requests.length === 0 ? (
          <EmptyState
            title="Belum ada ajuan konseling masuk"
            description="Bagikan tautan Portal Siswa kepada kelas VII–IX agar siswa dapat mengajukan jadwal konseling mandiri."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                  <th className="py-2.5 pr-4">Siswa</th>
                  <th className="py-2.5 pr-4">Kelas</th>
                  <th className="py-2.5 pr-4">Jenis &amp; Tempat</th>
                  <th className="py-2.5 pr-4">Keluhan Singkat</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {requests.slice(0, 5).map((req) => (
                  <tr key={req.id}>
                    <td className="py-3 pr-4 font-semibold">{req.studentName}</td>
                    <td className="py-3 pr-4">{req.className}</td>
                    <td className="py-3 pr-4 text-xs">
                      <div className="font-medium capitalize">
                        {req.serviceKind.replace("_", " ")}
                      </div>
                      <div className="text-[var(--text-secondary)]">{req.location}</div>
                    </td>
                    <td className="max-w-xs truncate py-3 pr-4 text-xs text-[var(--text-secondary)]">
                      {req.studentNote}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold capitalize">
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {req.status === "menunggu" ? (
                        <button
                          type="button"
                          disabled={updatingId === req.id}
                          onClick={() => void handleQuickStatus(req.id, "diterima")}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-3 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Terima
                        </button>
                      ) : (
                        <span className="text-xs text-[var(--text-secondary)]">Tercatat</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Radar Absensi Netri + Ringkasan 4 Bidang IMU-PD */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Radar Deteksi Dini Absensi Netri
            </h2>
            <Link
              href="/guru/kasus"
              className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Catat Pembinaan / SP
            </Link>
          </div>
          <ul className="mt-4 space-y-2.5">
            {overview.attendanceAlerts.map((alert) => (
              <li
                key={alert.studentId}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-3 text-sm"
              >
                <div>
                  <div className="font-semibold">{alert.fullName}</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Kelas {alert.className} • Terlambat {alert.lateCount}x
                  </div>
                </div>
                <span className="rounded-lg bg-red-500/15 px-2.5 py-1 text-xs font-bold text-red-700 dark:text-red-300 tabular-nums">
                  {alert.alfaCount}x Alfa
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Rata-rata Masalah 4 Bidang IMU-PD</h2>
            <Link
              href="/guru/profil-kelas"
              className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Detail Profil Kelas
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {avgDomain.map((item) => (
              <div key={item.domain}>
                <div className="mb-1 flex justify-between text-xs font-semibold capitalize">
                  <span>Bidang {item.domain}</span>
                  <span className="tabular-nums">{item.avg}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                    style={{ width: `${item.avg}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
