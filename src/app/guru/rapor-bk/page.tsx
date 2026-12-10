"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FileCheck2, Lock } from "lucide-react";
import type {
  ImuPdAnalysisResult,
  NetriAttendanceAlert,
  NetriClass,
  NetriStudent,
  PaperSize,
  SupportAssessmentResult,
} from "@/contracts";
import type { SociogramNode } from "@/core/domain/sociometry-engine";
import type { DecryptedCaseRecord, StoredWarningLetter } from "@/core/data/bk-store";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { exportDocumentToDocx, type PaperOrientation } from "@/core/documents/docx-exporter";
import { cachedFetchJson } from "@/core/offline/client-cache";
import { PageHeader } from "@/components/ui/page-header";
import { StudentPicker } from "@/components/ui/student-picker";
import { useToast } from "@/components/ui/toast-provider";
import {
  ErrorState,
  LoadingSkeleton,
  OfflineStatusBanner,
} from "@/components/ui/screen-states";

interface RaporProfileData {
  student: NetriStudent;
  attendanceAlert: NetriAttendanceAlert | null;
  imuResponse: {
    analysis: ImuPdAnalysisResult;
    submittedAt: string;
  } | null;
  supportAssessments: {
    riasec: SupportAssessmentResult | null;
    vak: SupportAssessmentResult | null;
    multipleIntelligence: SupportAssessmentResult | null;
    personality: SupportAssessmentResult | null;
  };
  sociometryNode: SociogramNode | null;
  counselingHistory: Array<{
    id: string;
    serviceKind: string;
    status: string;
    requestedDatetime: string;
  }>;
  caseHistory: DecryptedCaseRecord[];
  warningLetters: StoredWarningLetter[];
}

function RaporBkContent() {
  const toast = useToast();
  const searchParams = useSearchParams();
  const queryStudentId = searchParams.get("studentId") || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<NetriStudent | null>(null);
  const [mode, setMode] = useState<"rapor_ortu" | "buku_pribadi">("rapor_ortu");
  const [profile, setProfile] = useState<RaporProfileData | null>(null);
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );

  async function loadProfileByStudent(studentId?: string) {
    const query = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
    const res = await fetch(`/api/v1/rapor-bk${query}`);
    const json = await res.json();
    if (!json.success) {
      throw new Error(json.error?.message || "Gagal memuat Rapor BK siswa.");
    }
    const data = json.data as RaporProfileData;
    setProfile(data);
    setSelectedStudent(data.student);
  }

  async function initPage() {
    setLoading(true);
    setError(null);
    try {
      const [ovJson, schoolJson] = await Promise.all([
        cachedFetchJson<{ success: boolean; data: { classes?: NetriClass[] } }>(
          "/api/v1/netri/overview"
        ),
        cachedFetchJson<{ success: boolean; data: SchoolSettingsBundle }>("/api/v1/school"),
      ]);

      if (ovJson.success) {
        setClasses(ovJson.data.classes ?? []);
      }
      if (schoolJson.success) {
        setSchoolMeta(buildDocumentMeta(schoolJson.data as SchoolSettingsBundle));
      }

      await loadProfileByStudent(queryStudentId || undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat halaman Rapor BK.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    initPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryStudentId]);

  async function handleSelectStudent(student: NetriStudent) {
    setSelectedStudent(student);
    try {
      await loadProfileByStudent(student.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengganti profil siswa.");
    }
  }

  async function handleExportDocx(
    paperSize?: PaperSize,
    cityAndDate?: string,
    orientation: PaperOrientation = "portrait"
  ) {
    if (!profile || !schoolMeta) return;

    const isBukuPribadi = mode === "buku_pribadi";
    const rows: string[][] = [
      ["Nama Peserta Didik", profile.student.fullName],
      ["Nomor Induk Siswa (NIS)", profile.student.nis ?? profile.student.nisn],
      ["Kelas / Jenis Kelamin", `${profile.student.className} (${profile.student.gender})`],
      [
        "Rekap Kehadiran (Netri SMS)",
        profile.attendanceAlert
          ? `Alpha: ${profile.attendanceAlert.alfaCount} kali | Terlambat: ${profile.attendanceAlert.lateCount} kali`
          : "Kehadiran baik (tidak ada alpha berulang tercatat)",
      ],
      [
        "Gaya Belajar (VAK)",
        profile.supportAssessments.vak
          ? `${profile.supportAssessments.vak.dominantLabel} — ${profile.supportAssessments.vak.smpRecommendation}`
          : "Belum mengisi asesmen gaya belajar",
      ],
      [
        "Minat Bakat (RIASEC)",
        profile.supportAssessments.riasec
          ? `${profile.supportAssessments.riasec.dominantLabel} — ${profile.supportAssessments.riasec.smpRecommendation}`
          : "Belum mengisi asesmen RIASEC",
      ],
      [
        "Kecerdasan Majemuk",
        profile.supportAssessments.multipleIntelligence
          ? `${profile.supportAssessments.multipleIntelligence.dominantLabel} (${profile.supportAssessments.multipleIntelligence.smpRecommendation})`
          : "Belum mengisi instrumen MI",
      ],
      [
        "Keterhubungan Sosial (Sosiometri)",
        profile.sociometryNode
          ? `Status: ${profile.sociometryNode.statusCategory} (${profile.sociometryNode.chosenCount} pilihan teman)`
          : "Belum tersedia data sosiometri kelas",
      ],
    ];

    if (isBukuPribadi) {
      const topImuDomain = profile.imuResponse
        ? [...profile.imuResponse.analysis.domainScores].sort(
            (a, b) => b.percentage - a.percentage
          )[0]
        : null;
      rows.push(
        [
          "Domain Prioritas IMU-PD",
          profile.imuResponse
            ? `${topImuDomain ? topImuDomain.domain.toUpperCase() : "UMUM"} (${profile.imuResponse.analysis.overallPercentage}% • ${profile.imuResponse.analysis.urgencyLabel} • ${profile.imuResponse.analysis.recommendedService})`
            : "Belum mengisi IMU-PD",
        ],
        [
          "Riwayat Layanan & Pembinaan",
          `Konseling: ${profile.counselingHistory.length} sesi | Kasus: ${profile.caseHistory.length} | Surat: ${profile.warningLetters.length}`,
        ]
      );
    }

    const introParagraph = isBukuPribadi
      ? "Dokumen rahasia internal Guru Bimbingan dan Konseling sesuai Kode Etik ABKIN. Dilarang menyebarluaskan catatan konseling maupun kronologi kasus di luar kepentingan pembinaan profesional."
      : "Laporan ini disusun untuk memberikan gambaran menyeluruh perkembangan pribadi, sosial, belajar, dan potensi karier putra/putri Bapak/Ibu agar terjalin pendampingan sinergis antara sekolah dan keluarga.";

    await exportDocumentToDocx({
      filename: `${isBukuPribadi ? "Buku_Pribadi" : "Rapor_BK"}_${profile.student.fullName.replace(/\s+/g, "_")}`,
      paperSize: paperSize ?? schoolMeta.printSettings.paperSize,
      orientation,
      kop: {
        agencyLine1: schoolMeta.kop.agencyLine1,
        agencyLine2: schoolMeta.kop.agencyLine2,
        schoolName: schoolMeta.kop.schoolName,
        schoolAddress: schoolMeta.kop.addressLine,
        schoolContact: schoolMeta.kop.contactLine,
        agencyLogoDataUri: schoolMeta.kop.agencyLogoDataUri,
        schoolLogoDataUri: schoolMeta.kop.schoolLogoDataUri,
      },
      confidentialStamp: isBukuPribadi
        ? "RAHASIA — ARSIP INTERNAL BIMBINGAN DAN KONSELING"
        : undefined,
      documentTitle: isBukuPribadi
        ? "BUKU PRIBADI & REKAM KONSELING PESERTA DIDIK"
        : "LAPORAN PERKEMBANGAN PESERTA DIDIK (RAPOR BK)",
      documentSubtitle: `${profile.student.fullName} • NIS ${profile.student.nis} • Kelas ${profile.student.className}`,
      blocks: [
        { type: "paragraph", body: introParagraph },
        {
          type: "table",
          headers: ["Aspek Perkembangan & Layanan BK", "Deskripsi & Hasil Pemetaan"],
          rows,
          keepTogether: true,
        },
      ],
      signature: {
        principalTitle: schoolMeta.signature.principalTitle,
        principalName: schoolMeta.signature.principalName,
        principalNip: schoolMeta.signature.principalNip,
        cityAndDate:
          cityAndDate ??
          `${schoolMeta.signature.cityName}, ${formatIndonesianDate(
            new Date().toISOString()
          )}`,
        counselorTitle: schoolMeta.signature.counselorTitle,
        counselorName: schoolMeta.signature.counselorName,
        counselorIdLabel: schoolMeta.signature.counselorIdLabel,
        counselorNip: schoolMeta.signature.counselorNip,
      },
      signatureLayout: isBukuPribadi ? "standard" : "with_parent",
      extraSigners: isBukuPribadi
        ? undefined
        : { parentName: `Orang Tua / Wali ${profile.student.fullName}` },
    });
    toast.success("Berkas Rapor / Buku Pribadi .docx berhasil diunduh.");
  }

  return (
    <div className="space-y-6">
      <OfflineStatusBanner />

      <PageHeader
        title="Rapor BK & Buku Pribadi Siswa"
        description="Cetak Rapor Perkembangan BK ramah orang tua maupun Buku Pribadi Rahasia untuk arsip internal konselor dari seluruh peserta didik sekolah."
        badge="2 Mode Cetak"
        guide={{
          title: "Perbedaan Rapor BK & Buku Pribadi",
          steps: [
            "Pilih nama siswa di kolom pencarian atau klik langsung dari halaman Daftar Siswa atau Dasbor.",
            "Pilih Rapor Orang Tua untuk laporan komunikatif yang ditandatangani orang tua dan kepala sekolah.",
            "Pilih Buku Pribadi (Rahasia) untuk arsip internal Guru BK lengkap dengan riwayat konseling dan kasus.",
          ],
        }}
      />

      {loading && <LoadingSkeleton rows={4} />}
      {!loading && error && <ErrorState message={error} onRetry={initPage} />}

      {!loading && !error && (
        <div className="space-y-5">
          {/* Panel Pilih Siswa & Mode Dokumen */}
          <div className="grid gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs lg:grid-cols-12">
            <div className="lg:col-span-7">
              <StudentPicker
                classes={classes}
                value={selectedStudent?.id ?? ""}
                selectedStudent={selectedStudent}
                onSelect={handleSelectStudent}
                label="Cari & Pilih Peserta Didik (Kelas 7A–9G)"
              />
            </div>

            <div className="flex flex-col justify-between gap-2 lg:col-span-5">
              <span className="text-sm font-semibold text-slate-700">
                Mode Dokumen Cetak
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode("rapor_ortu")}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold transition-all ${
                    mode === "rapor_ortu"
                      ? "border-[var(--brand-primary)] bg-blue-50 text-blue-900 shadow-xs"
                      : "border-[var(--border-subtle)] bg-slate-50 text-slate-700 hover:bg-white"
                  }`}
                >
                  <FileCheck2 className="h-4 w-4" />
                  Rapor Orang Tua
                </button>
                <button
                  type="button"
                  onClick={() => setMode("buku_pribadi")}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold transition-all ${
                    mode === "buku_pribadi"
                      ? "border-rose-500 bg-rose-50 text-rose-900 shadow-xs"
                      : "border-[var(--border-subtle)] bg-slate-50 text-slate-700 hover:bg-white"
                  }`}
                >
                  <Lock className="h-4 w-4" />
                  Buku Pribadi
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {mode === "rapor_ortu"
                  ? "Menyertakan kolom tanda tangan Orang Tua / Wali & bahasa suportif."
                  : "Menyertakan cap RAHASIA internal, skor IMU-PD, riwayat konseling & kasus."}
              </p>
            </div>
          </div>

          {profile && schoolMeta && (
            <PaperPreview
              title={
                mode === "buku_pribadi"
                  ? "BUKU PRIBADI & REKAM KONSELING PESERTA DIDIK"
                  : "LAPORAN PERKEMBANGAN PESERTA DIDIK (RAPOR BK)"
              }
              subtitle={`${profile.student.fullName} • NIS ${profile.student.nis} • Kelas ${profile.student.className}`}
              confidentialStamp={
                mode === "buku_pribadi"
                  ? "RAHASIA — ARSIP INTERNAL BIMBINGAN DAN KONSELING"
                  : undefined
              }
              signatureLayout={mode === "buku_pribadi" ? "standard" : "with_parent"}
              extraSigners={
                mode === "buku_pribadi"
                  ? undefined
                  : { parentName: `Orang Tua / Wali ${profile.student.fullName}` }
              }
              kop={schoolMeta.kop}
              signature={schoolMeta.signature}
              initialPaperSize={schoolMeta.printSettings.paperSize}
              onExportDocx={handleExportDocx}
            >
              <div className="space-y-4 text-[11.5px] leading-relaxed">
                <p className="text-justify">
                  {mode === "buku_pribadi"
                    ? "Dokumen ini merupakan arsip rahasia layanan Bimbingan dan Konseling SMP Negeri 3 Cibungbulang sesuai Kode Etik Profesi Bimbingan dan Konseling. Digunakan secara terbatas oleh Guru BK untuk keperluan pendampingan profesional."
                    : "Laporan perkembangan ini disusun sebagai bahan komunikasi konstruktif antara sekolah dan orang tua/wali dalam mendukung pertumbuhan pribadi, sosial, kebiasaan belajar, serta kesiapan karier peserta didik."}
                </p>

                <table className="compact-table w-full border-collapse border border-black text-left">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="w-[36%] border border-black px-2.5 py-1.5 font-bold">
                        Aspek Perkembangan &amp; Layanan
                      </th>
                      <th className="border border-black px-2.5 py-1.5 font-bold">
                        Catatan &amp; Hasil Pemetaan
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-black px-2.5 py-1.5 font-semibold">
                        Identitas Peserta Didik
                      </td>
                      <td className="border border-black px-2.5 py-1.5">
                        {profile.student.fullName} (NIS: {profile.student.nis}) — Kelas{" "}
                        {profile.student.className} ({profile.student.gender})
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-2.5 py-1.5 font-semibold">
                        Rekap Kehadiran (Netri SMS)
                      </td>
                      <td className="border border-black px-2.5 py-1.5">
                        {profile.attendanceAlert
                          ? `Alpha: ${profile.attendanceAlert.alfaCount} kali | Terlambat: ${profile.attendanceAlert.lateCount} kali`
                          : "Baik (tidak ada ketidakhadiran tanpa keterangan yang menonjol)"}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-2.5 py-1.5 font-semibold">
                        Gaya Belajar (VAK)
                      </td>
                      <td className="border border-black px-2.5 py-1.5">
                        {profile.supportAssessments.vak
                          ? `${profile.supportAssessments.vak.dominantLabel} — ${profile.supportAssessments.vak.smpRecommendation}`
                          : "Belum mengisi asesmen gaya belajar"}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-2.5 py-1.5 font-semibold">
                        Minat &amp; Bakat (RIASEC)
                      </td>
                      <td className="border border-black px-2.5 py-1.5">
                        {profile.supportAssessments.riasec
                          ? `${profile.supportAssessments.riasec.dominantLabel} — ${profile.supportAssessments.riasec.smpRecommendation}`
                          : "Belum mengisi asesmen minat bakat"}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-2.5 py-1.5 font-semibold">
                        Kecerdasan Majemuk &amp; Kepribadian
                      </td>
                      <td className="border border-black px-2.5 py-1.5">
                        {profile.supportAssessments.multipleIntelligence?.dominantLabel ||
                          "MI belum diisi"}{" "}
                        •{" "}
                        {profile.supportAssessments.personality?.dominantLabel ||
                          "Profil kepribadian belum diisi"}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-2.5 py-1.5 font-semibold">
                        Dinamika Sosial Kelas (Sosiometri)
                      </td>
                      <td className="border border-black px-2.5 py-1.5">
                        {profile.sociometryNode
                          ? `Kategori: ${profile.sociometryNode.statusCategory} (${profile.sociometryNode.chosenCount} pilihan teman)`
                          : "Belum tersedia data sosiometri kelas"}
                      </td>
                    </tr>

                    {mode === "buku_pribadi" && (
                      <>
                        <tr>
                          <td className="border border-black bg-rose-50/50 px-2.5 py-1.5 font-semibold">
                            Prioritas Kebutuhan (IMU-PD)
                          </td>
                          <td className="border border-black px-2.5 py-1.5">
                            {profile.imuResponse
                              ? (() => {
                                  const topDomain = [
                                    ...profile.imuResponse.analysis.domainScores,
                                  ].sort((a, b) => b.percentage - a.percentage)[0];
                                  return `Domain ${topDomain ? topDomain.domain.toUpperCase() : "UMUM"} (${profile.imuResponse.analysis.overallPercentage}%) — ${profile.imuResponse.analysis.urgencyLabel} (${profile.imuResponse.analysis.recommendedService})`;
                                })()
                              : "Belum mengisi angket IMU-PD"}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-black bg-rose-50/50 px-2.5 py-1.5 font-semibold">
                            Riwayat Konseling &amp; Pembinaan
                          </td>
                          <td className="border border-black px-2.5 py-1.5">
                            {profile.counselingHistory.length} pengajuan konseling •{" "}
                            {profile.caseHistory.length} catatan pembinaan •{" "}
                            {profile.warningLetters.length} surat diterbitkan
                          </td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </PaperPreview>
          )}
        </div>
      )}
    </div>
  );
}

export default function RaporBkPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={4} />}>
      <RaporBkContent />
    </Suspense>
  );
}
