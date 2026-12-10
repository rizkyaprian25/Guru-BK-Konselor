"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  MessageSquareHeart,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import type { NetriAttendanceAlert, NetriClass, NetriSchool } from "@/contracts";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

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

// Dasbor Guru BK SMP Negeri 3 Cibungbulang (Tema Terang Bersih)
export default function GuruDashboardPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [requests, setRequests] = useState<CounselingReqRow[]>([]);
  const [responses, setResponses] = useState<ImuSummaryItem[]>([]);
  const [casesCount, setCasesCount] = useState(0);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [counselorName, setCounselorName] = useState("Ibu Nika Musrifah, S.Pd");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, reqRes, imuRes, caseRes, meRes] = await Promise.all([
        fetch("/api/v1/netri/overview"),
        fetch("/api/v1/counseling/requests"),
        fetch("/api/v1/assessments/imupd"),
        fetch("/api/v1/cases"),
        fetch("/api/v1/auth/me"),
      ]);

      const [ovJson, reqJson, imuJson, caseJson, meJson] = await Promise.all([
        ovRes.json(),
        reqRes.json(),
        imuRes.json(),
        caseRes.json(),
        meRes.json(),
      ]);

      if (!ovJson.success) throw new Error(ovJson.error?.message ?? "Gagal memuat data Netri.");
      setOverview(ovJson.data);
      setRequests(reqJson.success ? reqJson.data : []);
      setResponses(imuJson.success ? imuJson.data.responses : []);
      setCasesCount(caseJson.success ? caseJson.data.cases.length : 0);
      if (meJson.success && meJson.data?.user?.fullName) {
        setCounselorName(meJson.data.user.fullName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data dasbor.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleQuickStatus(id: string, status: "diterima") {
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
        toast.success("Jadwal ajuan konseling dikonfirmasi.");
      } else {
        toast.error("Gagal memperbarui status ajuan.");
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
      <PageHeader
        title={`Selamat bertugas, ${counselorName}`}
        description={`${overview.school.name} • Tahun Ajaran ${overview.school.activeAcademicYear} (${overview.school.activeSemester})`}
        badge={`NPSN ${overview.school.npsn}`}
        actions={
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
            Segarkan Data Netri
          </button>
        }
      />

      {/* 4 Kartu KPI */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/guru/siswa"
          className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-300"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Peserta Didik Aktif</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[var(--brand-primary)]">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
            {overview.totalStudents}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
            <span>{overview.classes.length} kelas (VII–IX)</span>
            <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100 text-[var(--brand-primary)]" />
          </div>
        </Link>

        <Link
          href="/guru/konseling"
          className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-300"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Ajuan Konseling</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[var(--brand-primary)]">
              <MessageSquareHeart className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
            {requests.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {pendingRequests} menunggu konfirmasi jadwal
          </div>
        </Link>

        <Link
          href="/guru/profil-individu"
          className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-300"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Responden IMU-PD</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <ClipboardCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
            {responses.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Profil kebutuhan individu &amp; kelas aktif
          </div>
        </Link>

        <Link
          href="/guru/kasus"
          className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-amber-300"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Kasus &amp; Radar Alfa</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <ShieldAlert className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
            {casesCount} / {overview.attendanceAlerts.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Pembinaan aktif / sinyal absensi Netri
          </div>
        </Link>
      </section>

      {/* Tabel Ajuan Konseling Masuk */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Ajuan Konseling Masuk
            </h2>
            <p className="text-xs text-slate-500">
              Daftar permintaan konseling dari Portal Siswa (terenkripsi di server).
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
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Siswa</th>
                  <th className="py-2.5 pr-4">Kelas</th>
                  <th className="py-2.5 pr-4">Jenis &amp; Tempat</th>
                  <th className="py-2.5 pr-4">Keluhan Singkat</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.slice(0, 5).map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-semibold text-slate-900">
                      {req.studentName}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{req.className}</td>
                    <td className="py-3 pr-4 text-xs">
                      <div className="font-semibold capitalize text-slate-800">
                        {req.serviceKind.replace("_", " ")}
                      </div>
                      <div className="text-slate-500">{req.location}</div>
                    </td>
                    <td className="max-w-xs truncate py-3 pr-4 text-xs text-slate-600">
                      {req.studentNote}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                          req.status === "menunggu"
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {req.status === "menunggu" ? (
                        <button
                          type="button"
                          disabled={updatingId === req.id}
                          onClick={() => void handleQuickStatus(req.id, "diterima")}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-3 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Terima
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Tercatat</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Radar Absensi Netri (Top 8) + Ringkasan 4 Bidang IMU-PD */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Radar Deteksi Dini Absensi Netri
            </h2>
            <Link
              href="/guru/kasus"
              className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Tindak Lanjuti ({overview.attendanceAlerts.length})
            </Link>
          </div>
          {overview.attendanceAlerts.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              Belum ada siswa yang melampaui ambang batas alfa/terlambat.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {overview.attendanceAlerts.slice(0, 8).map((alert) => (
                <li
                  key={alert.studentId}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {alert.fullName}
                    </div>
                    <div className="text-xs text-slate-500">
                      Kelas {alert.className} • Terlambat {alert.lateCount}x
                    </div>
                  </div>
                  <span className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold tabular-nums text-rose-700">
                    {alert.alfaCount}x Alfa
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Rata-rata Kebutuhan 4 Bidang IMU-PD
            </h2>
            <Link
              href="/guru/profil-kelas"
              className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Profil Per Kelas
            </Link>
          </div>
          <div className="mt-5 space-y-4">
            {avgDomain.map((item) => (
              <div key={item.domain}>
                <div className="mb-1.5 flex justify-between text-xs font-semibold capitalize text-slate-700">
                  <span>Bidang {item.domain}</span>
                  <span className="tabular-nums text-slate-900">{item.avg}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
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
