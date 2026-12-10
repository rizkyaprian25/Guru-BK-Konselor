"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, Users } from "lucide-react";
import type { NetriStudent, SupportAssessmentResult } from "@/contracts";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

interface RaporProfilePayload {
  student: NetriStudent;
  attendanceAlert: { alfaCount: number; lateCount: number } | null;
  imuResponse: {
    analysis: {
      overallPercentage: number;
      urgencyLabel: string;
      recommendedService: string;
    };
    freeTextConcern: string;
  } | null;
  supportAssessments: {
    riasec: SupportAssessmentResult | null;
    vak: SupportAssessmentResult | null;
    multipleIntelligence: SupportAssessmentResult | null;
    personality: SupportAssessmentResult | null;
  };
  sociometryNode: {
    chosenCount: number;
    statusCategory: string;
  } | null;
  counselingHistory: Array<{
    id: string;
    requestedDatetime: string;
    serviceKind: string;
    status: string;
  }>;
  caseHistory: Array<{
    id: string;
    incidentDate: string;
    caseCategory: string;
    escalationLevel: string;
  }>;
}

type RaporMode = "rapor_ortu" | "buku_pribadi";

// Halaman Rapor BK (Untuk Orang Tua/Wali) & Buku Pribadi Siswa (Cumulative Record Rahasia Guru BK)
export default function GuruRaporBkPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [students, setStudents] = useState<NetriStudent[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [mode, setMode] = useState<RaporMode>("rapor_ortu");
  const [profile, setProfile] = useState<RaporProfilePayload | null>(null);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);

  const loadStudentRapor = useCallback(async (studentId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
      const [stRes, rapRes, schRes] = await Promise.all([
        fetch("/api/v1/netri/students?limit=50"),
        fetch(`/api/v1/rapor-bk${qs}`),
        fetch("/api/v1/school"),
      ]);
      const [stJson, rapJson, schJson] = await Promise.all([
        stRes.json(),
        rapRes.json(),
        schRes.json(),
      ]);
      if (!stJson.success || !rapJson.success || !schJson.success) {
        throw new Error("Gagal memuat Rapor BK siswa.");
      }
      setStudents(stJson.data.items);
      setProfile(rapJson.data);
      setSelectedStudentId(rapJson.data.student.id);
      setSchoolBundle(schJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudentRapor();
  }, [loadStudentRapor]);

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !profile || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Data Rapor BK tidak tersedia."}
        onRetry={() => void loadStudentRapor(selectedStudentId || undefined)}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);
  const docTitle =
    mode === "rapor_ortu"
      ? "RAPOR BIMBINGAN DAN KONSELING PESERTA DIDIK SMP"
      : "BUKU PRIBADI SISWA (CUMULATIVE RECORD — RAHASIA BK)";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rapor BK &amp; Buku Pribadi Siswa</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Gabungan otomatis data Netri, absensi, asesmen SMP, sosiometri, dan riwayat layanan BK.
          </p>
        </div>

        <select
          value={selectedStudentId}
          onChange={(e) => void loadStudentRapor(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-sm font-semibold"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.fullName} ({s.className})
            </option>
          ))}
        </select>
      </div>

      {/* Mode Switcher: Rapor Ortu (Non-Rahasia) vs Buku Pribadi (Rahasia Guru BK) */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode("rapor_ortu")}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-bold ${
            mode === "rapor_ortu"
              ? "bg-[var(--brand-primary)] text-white"
              : "border border-[var(--border-subtle)] bg-[var(--surface-card)]"
          }`}
        >
          <Users className="h-4 w-4" />
          Rapor BK (Untuk Orang Tua/Wali)
        </button>
        <button
          type="button"
          onClick={() => setMode("buku_pribadi")}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-bold ${
            mode === "buku_pribadi"
              ? "bg-amber-700 text-white"
              : "border border-[var(--border-subtle)] bg-[var(--surface-card)]"
          }`}
        >
          <Lock className="h-4 w-4" />
          Buku Pribadi Siswa (Arsip Rahasia BK)
        </button>
      </div>

      <PaperPreview
        title={docTitle}
        subtitle={`TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear} — SEMESTER ${schoolBundle.netriSchool.activeSemester}`}
        kop={docMeta.kop}
        signature={docMeta.signature}
        initialPaperSize={docMeta.printSettings.paperSize}
        onExportDocx={async (paperSize, cityAndDate) => {
          await exportDocumentToDocx({
            filename: `${mode}_${profile.student.fullName.replace(/\s+/g, "_")}`,
            paperSize,
            kop: {
              agencyLine1: docMeta.kop.agencyLine1,
              agencyLine2: docMeta.kop.agencyLine2,
              schoolName: docMeta.kop.schoolName,
              schoolAddress: docMeta.kop.addressLine,
              schoolContact: docMeta.kop.contactLine,
            },
            documentTitle: docTitle,
            documentSubtitle: `${profile.student.fullName} (Kelas ${profile.student.className})`,
            paragraphs: [
              {
                heading: "Identitas Siswa (Netri SMS)",
                body: `Nama: ${profile.student.fullName} | NISN: ${profile.student.nisn} | Kelas: ${profile.student.className} | Orang Tua: ${profile.student.parentName ?? "-"}`,
              },
              {
                heading: "Pemetaan Potensi & Rekomendasi SMP",
                body: [
                  `Minat Bakat RIASEC: ${profile.supportAssessments.riasec ? `${profile.supportAssessments.riasec.dominantLabel} — ${profile.supportAssessments.riasec.smpRecommendation}` : "Belum mengisi"}`,
                  `Gaya Belajar VAK: ${profile.supportAssessments.vak?.dominantLabel ?? "Belum mengisi"}`,
                  `Kecerdasan Majemuk: ${profile.supportAssessments.multipleIntelligence?.dominantCode ?? "Belum mengisi"}`,
                ].join("\n"),
              },
            ],
            signature: {
              ...docMeta.signature,
              cityAndDate,
            },
          });
        }}
      >
        <h3>1. Identitas Peserta Didik (Data Netri SMS)</h3>
        <table>
          <tbody>
            <tr>
              <th style={{ width: "28%" }}>Nama Lengkap</th>
              <td>{profile.student.fullName}</td>
              <th style={{ width: "22%" }}>Kelas / NISN</th>
              <td>
                {profile.student.className} / {profile.student.nisn}
              </td>
            </tr>
            <tr>
              <th>Orang Tua / Wali</th>
              <td>{profile.student.parentName ?? "-"}</td>
              <th>Catatan Kehadiran Netri</th>
              <td>
                {profile.attendanceAlert
                  ? `${profile.attendanceAlert.alfaCount}x Alfa, ${profile.attendanceAlert.lateCount}x Terlambat`
                  : "Kehadiran Baik (Tidak ada sinyal alfa)"}
              </td>
            </tr>
          </tbody>
        </table>

        <h3>2. Profil Potensi, Minat Bakat &amp; Gaya Belajar SMP</h3>
        <table>
          <thead>
            <tr>
              <th>Aspek Pemetaan</th>
              <th>Hasil Utama</th>
              <th>Rekomendasi Pengembangan SMP</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Minat Bakat (RIASEC)</td>
              <td>{profile.supportAssessments.riasec?.dominantLabel ?? "Belum mengisi"}</td>
              <td>{profile.supportAssessments.riasec?.smpRecommendation ?? "-"}</td>
            </tr>
            <tr>
              <td>Gaya Belajar (VAK)</td>
              <td>{profile.supportAssessments.vak?.dominantLabel ?? "Belum mengisi"}</td>
              <td>{profile.supportAssessments.vak?.smpRecommendation ?? "-"}</td>
            </tr>
            <tr>
              <td>Kecerdasan Majemuk</td>
              <td>
                {profile.supportAssessments.multipleIntelligence?.dominantCode ?? "Belum mengisi"}
              </td>
              <td>
                {profile.supportAssessments.multipleIntelligence?.smpRecommendation ?? "-"}
              </td>
            </tr>
            <tr>
              <td>Tipe Kepribadian</td>
              <td>{profile.supportAssessments.personality?.dominantLabel ?? "Belum mengisi"}</td>
              <td>{profile.supportAssessments.personality?.smpRecommendation ?? "-"}</td>
            </tr>
            <tr>
              <td>Dinamika Sosial (Sosiometri)</td>
              <td>{profile.sociometryNode?.statusCategory ?? "Belum dipetakan"}</td>
              <td>
                {profile.sociometryNode
                  ? `Dipilih oleh ${profile.sociometryNode.chosenCount} teman sekelas.`
                  : "-"}
              </td>
            </tr>
          </tbody>
        </table>

        {mode === "buku_pribadi" && (
          <>
            <h3>3. Catatan Rahasia BK (IMU-PD, Konseling &amp; Pembinaan Non-Poin)</h3>
            <p>
              <strong>Status IMU-PD:</strong>{" "}
              {profile.imuResponse
                ? `${profile.imuResponse.analysis.overallPercentage}% (${profile.imuResponse.analysis.urgencyLabel} → ${profile.imuResponse.analysis.recommendedService})`
                : "Belum mengisi IMU-PD"}
            </p>
            {profile.imuResponse?.freeTextConcern && (
              <p>
                <strong>Curhatan Siswa:</strong> {profile.imuResponse.freeTextConcern}
              </p>
            )}
            <p>
              <strong>Riwayat Sesi/Ajuan Konseling:</strong> {profile.counselingHistory.length}{" "}
              catatan | <strong>Riwayat Kasus Pembinaan:</strong> {profile.caseHistory.length}{" "}
              catatan
            </p>
          </>
        )}
      </PaperPreview>
    </div>
  );
}
