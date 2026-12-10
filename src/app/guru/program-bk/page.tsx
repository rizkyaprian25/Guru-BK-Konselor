"use client";

import { useEffect, useState } from "react";
import { BookMarked, Save } from "lucide-react";
import type { NetriClass, NetriSchool, ProgramBkDocument } from "@/contracts";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast-provider";
import {
  ErrorState,
  LoadingSkeleton,
  OfflineStatusBanner,
} from "@/components/ui/screen-states";

function htmlToEditableText(raw: string): string {
  return raw
    .replace(/<\/(p|li|h\d|div)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function editableTextToHtml(raw: string): string {
  return raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const escaped = line
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
      return `<p>${escaped}</p>`;
    })
    .join("\n");
}

export default function ProgramBkPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<ProgramBkDocument | null>(null);
  const [visionText, setVisionText] = useState("");
  const [needText, setNeedText] = useState("");
  const [netriSchool, setNetriSchool] = useState<NetriSchool | null>(null);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [totalStudents, setTotalStudents] = useState<number>(0);
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [mobilePane, setMobilePane] = useState<"form" | "preview">("form");

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [progRes, schoolRes, ovRes] = await Promise.all([
        fetch("/api/v1/program"),
        fetch("/api/v1/school"),
        fetch("/api/v1/netri/overview"),
      ]);
      const [progJson, schoolJson, ovJson] = await Promise.all([
        progRes.json(),
        schoolRes.json(),
        ovRes.json(),
      ]);

      if (!progJson.success) {
        throw new Error(progJson.error?.message || "Gagal memuat Program BK.");
      }

      const loadedDoc: ProgramBkDocument = progJson.data.programBk;
      setDoc(loadedDoc);
      setVisionText(htmlToEditableText(loadedDoc.visionMissionHtml));
      setNeedText(htmlToEditableText(loadedDoc.needDescriptionHtml));

      if (schoolJson.success) {
        const bundle = schoolJson.data as SchoolSettingsBundle;
        setNetriSchool(bundle.netriSchool);
        setSchoolMeta(buildDocumentMeta(bundle));
      }

      if (ovJson.success) {
        setClasses(ovJson.data.classes ?? []);
        setTotalStudents(ovJson.data.totalActiveStudents ?? 0);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat Program BK.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!doc) return;
    setSaving(true);
    const nextVisionHtml = editableTextToHtml(visionText);
    const nextNeedHtml = editableTextToHtml(needText);
    try {
      const res = await fetch("/api/v1/program", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programBk: {
            visionMissionHtml: nextVisionHtml,
            needDescriptionHtml: nextNeedHtml,
          },
        }),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message || "Gagal menyimpan Program BK.");
      }
      setDoc(json.data.programBk);
      toast.success("Dokumen Program Tahunan BK berhasil disimpan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleExportDocx() {
    if (!doc || !schoolMeta) return;
    const identityRows = [
      ["Nama Satuan Pendidikan", netriSchool?.name || "SMP Negeri 3 Cibungbulang"],
      ["NPSN", netriSchool?.npsn || "20200602"],
      [
        "Alamat Sekolah",
        netriSchool?.address ||
          "Jalan Raya Cemplang - Cibatok KM. 04, Cibungbulang, Kab. Bogor",
      ],
      ["Tahun Pelajaran / Semester", `${doc.academicYear} (${doc.semester})`],
      ["Kepala Sekolah", schoolMeta.signature.principalName],
      ["Guru Bimbingan dan Konseling", schoolMeta.signature.counselorName],
      [
        "Sasaran Layanan",
        `${totalStudents || 884} Peserta Didik (${classes.length || 22} Rombel Kelas VII–IX)`,
      ],
    ];

    await exportDocumentToDocx({
      filename: `Program_Tahunan_BK_${doc.academicYear.replace("/", "-")}`,
      paperSize: schoolMeta.printSettings.paperSize,
      kop: {
        agencyLine1: schoolMeta.kop.agencyLine1,
        agencyLine2: schoolMeta.kop.agencyLine2,
        schoolName: schoolMeta.kop.schoolName,
        schoolAddress: schoolMeta.kop.addressLine,
        schoolContact: schoolMeta.kop.contactLine,
        agencyLogoDataUri: schoolMeta.kop.agencyLogoDataUri,
        schoolLogoDataUri: schoolMeta.kop.schoolLogoDataUri,
      },
      documentTitle: `PROGRAM TAHUNAN BIMBINGAN DAN KONSELING`,
      documentSubtitle: `Tahun Pelajaran ${doc.academicYear} • Semester ${doc.semester} (Standar Permendikbud No. 111 Tahun 2014)`,
      table: {
        headers: ["BAB I. Identitas Satuan Pendidikan", "Keterangan Resmi"],
        rows: identityRows,
      },
      paragraphs: [
        {
          heading: "BAB II. Rasional dan Dasar Hukum",
          body: "Penyelenggaraan layanan Bimbingan dan Konseling di SMP Negeri 3 Cibungbulang berpedoman pada Permendikbud Nomor 111 Tahun 2014 tentang Bimbingan dan Konseling pada Pendidikan Dasar dan Menengah serta Panduan Operasional Penyelenggaraan BK SMP. Layanan difokuskan pada pengembangan kemandirian peserta didik usia remaja awal secara preventif, kuratif, dan edukatif tanpa sistem poin pelanggaran.",
        },
        {
          heading: "BAB III. Visi dan Misi Bimbingan dan Konseling",
          body: visionText,
        },
        {
          heading: "BAB IV. Deskripsi Kebutuhan Peserta Didik",
          body: `${needText}\n\nBerdasarkan sinkronisasi data Netri SMS, layanan mencakup ${totalStudents || 884} peserta didik aktif pada ${classes.length || 22} rombongan belajar jenjang VII, VIII, dan IX.`,
        },
        {
          heading: "BAB V. Komponen Program Layanan BK",
          body: "1. Layanan Dasar: Bimbingan klasikal dan kelompok sesuai kebutuhan perkembangan SMP.\n2. Layanan Peminatan dan Perencanaan Individual: Pendampingan gaya belajar, bakat minat (RIASEC), serta orientasi studi lanjut SMA/SMK.\n3. Layanan Responsif: Konseling individual, konseling kelompok, konferensi kasus, dan kunjungan rumah berbasis pembinaan edukatif.\n4. Dukungan Sistem: Koordinasi wali kelas, guru mata pelajaran, kepala sekolah, dan komite sekolah.",
        },
        {
          heading: "BAB VI. Evaluasi, Pelaporan, dan Tindak Lanjut",
          body: "Evaluasi proses dan evaluasi hasil dilaksanakan setiap akhir layanan menggunakan instrumen kepuasan peserta didik, wali kelas, dan kepala sekolah serta direkapitulasi dalam Rapor BK dan Buku Pribadi Siswa setiap semester.",
        },
      ],
      signature: {
        principalTitle: schoolMeta.signature.principalTitle,
        principalName: schoolMeta.signature.principalName,
        principalNip: schoolMeta.signature.principalNip,
        cityAndDate: `${schoolMeta.signature.cityName}, ${formatIndonesianDate(
          doc.updatedAt
        )}`,
        counselorTitle: schoolMeta.signature.counselorTitle,
        counselorName: schoolMeta.signature.counselorName,
        counselorIdLabel: schoolMeta.signature.counselorIdLabel,
        counselorNip: schoolMeta.signature.counselorNip,
      },
    });
    toast.success("Berkas Program BK .docx berhasil diunduh.");
  }

  return (
    <div className="space-y-6">
      <OfflineStatusBanner />

      <PageHeader
        title="Program Tahunan Bimbingan dan Konseling"
        description="Dokumen induk Program Layanan BK berstandar Permendikbud No. 111 Tahun 2014 untuk SMP Negeri 3 Cibungbulang."
        badge="Permendikbud 111/2014"
        guide={{
          title: "Cara Menyusun Program Tahunan BK",
          steps: [
            "Sunting Bab III (Visi & Misi) dan Bab IV (Deskripsi Kebutuhan Siswa) pada kolom formulir.",
            "Identitas sekolah, NPSN, dan jumlah peserta didik ditarik otomatis dari data Netri.",
            "Klik Simpan Program BK lalu unduh dokumen lengkap dalam format PDF atau Word ber-kop resmi.",
          ],
        }}
      />

      {loading && <LoadingSkeleton rows={3} />}
      {!loading && error && <ErrorState message={error} onRetry={loadData} />}

      {!loading && !error && doc && (
        <div className="space-y-4">
          <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 xl:hidden">
            <button
              type="button"
              onClick={() => setMobilePane("form")}
              className={`min-h-[44px] flex-1 rounded-xl text-sm font-semibold ${
                mobilePane === "form" ? "bg-[var(--brand-primary)] text-white" : "text-slate-600"
              }`}
            >
              1. Isi Formulir
            </button>
            <button
              type="button"
              onClick={() => setMobilePane("preview")}
              className={`min-h-[44px] flex-1 rounded-xl text-sm font-semibold ${
                mobilePane === "preview" ? "bg-[var(--brand-primary)] text-white" : "text-slate-600"
              }`}
            >
              2. Pratinjau &amp; Cetak
            </button>
          </div>

          <div className="grid gap-6 xl:grid-cols-12">
            {/* Form Penyuntingan */}
            <form
              onSubmit={handleSave}
              className={`min-w-0 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-xs xl:col-span-5 ${
                mobilePane === "form" ? "block" : "hidden xl:block"
              }`}
            >
              <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                <BookMarked className="h-4 w-4 text-[var(--brand-primary)]" />
                <h2 className="text-base font-bold text-slate-900">
                  Penyuntingan Bab III &amp; IV Program BK
                </h2>
              </div>

              <div className="space-y-1 rounded-xl border border-blue-200/80 bg-blue-50/60 p-3.5 text-sm text-slate-700">
                <p className="font-bold text-blue-950">
                  {netriSchool?.name || "SMP Negeri 3 Cibungbulang"} (NPSN:{" "}
                  {netriSchool?.npsn || "20200602"})
                </p>
                <p>
                  Tahun Ajaran {doc.academicYear} • Semester {doc.semester} •{" "}
                  {totalStudents || 884} Peserta Didik ({classes.length || 22} Kelas)
                </p>
              </div>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">
                  BAB III. Visi dan Misi Bimbingan dan Konseling
                </span>
                <textarea
                  rows={7}
                  value={visionText}
                  onChange={(e) => setVisionText(e.target.value)}
                  required
                  placeholder="Contoh: Terwujudnya kemandirian peserta didik..."
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">
                  BAB IV. Deskripsi Kebutuhan Peserta Didik (Berdasarkan IMU-PD)
                </span>
                <textarea
                  rows={8}
                  value={needText}
                  onChange={(e) => setNeedText(e.target.value)}
                  required
                  placeholder="Contoh: Berdasarkan angket IMU-PD semester ini..."
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={saving}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan Program BK"}
              </button>
            </form>

            {/* Pratinjau Cetak */}
            <div
              className={`min-w-0 xl:col-span-7 ${
                mobilePane === "preview" ? "block" : "hidden xl:block"
              }`}
            >
            {schoolMeta && (
              <PaperPreview
                title="PROGRAM TAHUNAN BIMBINGAN DAN KONSELING"
                subtitle={`Tahun Pelajaran ${doc.academicYear} • Semester ${doc.semester} (Permendikbud No. 111 Tahun 2014)`}
                kop={schoolMeta.kop}
                signature={schoolMeta.signature}
                initialPaperSize={schoolMeta.printSettings.paperSize}
                onExportDocx={handleExportDocx}
              >
                <div className="space-y-4 text-justify text-[11.5px] leading-relaxed">
                  <section className="space-y-1.5">
                    <h4 className="font-bold uppercase text-slate-900">
                      BAB I. Identitas Satuan Pendidikan
                    </h4>
                    <table className="w-full border-collapse border border-black text-left">
                      <tbody>
                        <tr>
                          <td className="w-[38%] border border-black bg-slate-50 px-2.5 py-1 font-semibold">
                            Satuan Pendidikan
                          </td>
                          <td className="border border-black px-2.5 py-1">
                            {netriSchool?.name || "SMP Negeri 3 Cibungbulang"}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-black bg-slate-50 px-2.5 py-1 font-semibold">
                            NPSN
                          </td>
                          <td className="border border-black px-2.5 py-1">
                            {netriSchool?.npsn || "20200602"}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-black bg-slate-50 px-2.5 py-1 font-semibold">
                            Kepala Sekolah
                          </td>
                          <td className="border border-black px-2.5 py-1">
                            {schoolMeta.signature.principalName}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-black bg-slate-50 px-2.5 py-1 font-semibold">
                            Guru Bimbingan dan Konseling
                          </td>
                          <td className="border border-black px-2.5 py-1">
                            {schoolMeta.signature.counselorName}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-black bg-slate-50 px-2.5 py-1 font-semibold">
                            Jumlah Sasaran Layanan
                          </td>
                          <td className="border border-black px-2.5 py-1">
                            {totalStudents || 884} Peserta Didik ({classes.length || 22}{" "}
                            Rombel Kelas VII–IX)
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </section>

                  <section className="space-y-1">
                    <h4 className="font-bold uppercase text-slate-900">
                      BAB II. Rasional dan Dasar Hukum
                    </h4>
                    <p>
                      Penyelenggaraan layanan Bimbingan dan Konseling di SMP Negeri 3
                      Cibungbulang berpedoman pada Permendikbud Nomor 111 Tahun 2014 serta
                      Panduan Operasional Penyelenggaraan BK SMP. Seluruh intervensi
                      mengedepankan pendekatan edukatif, empatik, dan pemulihan karakter
                      tanpa menggunakan sistem poin pelanggaran.
                    </p>
                  </section>

                  <section className="space-y-1">
                    <h4 className="font-bold uppercase text-slate-900">
                      BAB III. Visi dan Misi Bimbingan dan Konseling
                    </h4>
                    {visionText
                      .split("\n")
                      .filter(Boolean)
                      .map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                  </section>

                  <section className="space-y-1">
                    <h4 className="font-bold uppercase text-slate-900">
                      BAB IV. Deskripsi Kebutuhan Peserta Didik
                    </h4>
                    {needText
                      .split("\n")
                      .filter(Boolean)
                      .map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                  </section>

                  <section className="space-y-1">
                    <h4 className="font-bold uppercase text-slate-900">
                      BAB V. Komponen Layanan &amp; BAB VI. Evaluasi
                    </h4>
                    <p>
                      Meliputi Layanan Dasar (bimbingan klasikal), Layanan Peminatan dan
                      Perencanaan Individual (gaya belajar, bakat minat RIASEC, orientasi
                      SMA/SMK), Layanan Responsif (konseling individu/kelompok, kunjungan
                      rumah), serta Dukungan Sistem bersama wali kelas dan orang tua.
                      Evaluasi proses dan hasil dilakukan secara berkala pada setiap
                      akhir semester.
                    </p>
                  </section>
                </div>
              </PaperPreview>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
