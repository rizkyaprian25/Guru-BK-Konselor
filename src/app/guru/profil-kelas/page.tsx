"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Save } from "lucide-react";
import type { BkDomain, ClassNeedProfile, ImuPdItem } from "@/contracts";
import { cachedFetchJson } from "@/core/offline/client-cache";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

// Halaman Agregasi Profil Kebutuhan Kelas, Pratinjau Cetak PDF/Word, & Editor Bank Soal IMU-PD
export default function GuruProfilKelasPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classProfiles, setClassProfiles] = useState<ClassNeedProfile[]>([]);
  const [items, setItems] = useState<ImuPdItem[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);
  const [gradeFilter, setGradeFilter] = useState<"ALL" | "VII" | "VIII" | "IX">("ALL");
  const [savingItem, setSavingItem] = useState(false);

  const [newNumber, setNewNumber] = useState(9);
  const [newDomain, setNewDomain] = useState<BkDomain>("pribadi");
  const [newStatement, setNewStatement] = useState("");
  const [newAlur, setNewAlur] = useState("");
  const [newMateri, setNewMateri] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [imuRes, schJson] = await Promise.all([
        fetch("/api/v1/assessments/imupd"),
        cachedFetchJson<{ success: boolean; data?: SchoolSettingsBundle }>(
          "/api/v1/school"
        ),
      ]);
      const json = await imuRes.json();
      if (!json.success || !schJson.success || !schJson.data) {
        throw new Error("Gagal memuat profil kelas & bank soal.");
      }
      setClassProfiles(json.data.classProfiles);
      setItems(json.data.items);
      setSchoolBundle(schJson.data);
      setNewNumber(json.data.items.length + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newStatement.trim() || !newMateri.trim()) return;
    setSavingItem(true);
    try {
      const res = await fetch("/api/v1/assessments/imupd", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemNumber: newNumber,
          domain: newDomain,
          statementText: newStatement.trim(),
          alurCapaian: newAlur.trim() || "Capaian layanan sesuai kebutuhan peserta didik",
          materiLayanan: newMateri.trim(),
          isActive: true,
        }),
      });
      if (res.ok) {
        setNewStatement("");
        setNewAlur("");
        setNewMateri("");
        toast.success("Butir soal baru ditambahkan ke bank soal IMU-PD.");
        await loadData();
      }
    } finally {
      setSavingItem(false);
    }
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Data profil kelas tidak tersedia."}
        onRetry={() => void loadData()}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);
  const filteredClasses = classProfiles.filter((cp) => {
    if (gradeFilter === "ALL") return true;
    const n = cp.className.toUpperCase();
    if (gradeFilter === "VII") return n.startsWith("7") || n.startsWith("VII");
    if (gradeFilter === "VIII") return n.startsWith("8") || n.startsWith("VIII");
    return n.startsWith("9") || n.startsWith("IX");
  });

  return (
    <div className="space-y-8">
      <PageHeader
        title="Profil Kelas & Bank Soal IMU-PD"
        description="Agregasi otomatis kebutuhan per rombongan belajar kelas VII–IX, cetak laporan profil kelas, dan atur butir angket."
        badge={`${classProfiles.length} Kelas`}
        guide={{
          title: "Panduan Profil Kelas & Bank Soal",
          steps: [
            "Filter jenjang VII, VIII, atau IX untuk melihat persentase masalah dan topik layanan prioritas tiap rombel.",
            "Gunakan Pratinjau Cetak di bagian bawah untuk mengunduh Laporan Profil Kelas dalam format PDF atau Word.",
            "Tambahkan butir pernyataan baru sesuai kondisi sekolah melalui formulir Bank Soal IMU-PD.",
          ],
        }}
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "ALL", label: `Semua Jenjang (${classProfiles.length})` },
            { key: "VII", label: "Kelas VII" },
            { key: "VIII", label: "Kelas VIII" },
            { key: "IX", label: "Kelas IX" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setGradeFilter(tab.key)}
            className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold ${
              gradeFilter === tab.key
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-subtle)] bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Ringkasan Per Kelas */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filteredClasses.map((cp) => (
          <article
            key={cp.classId}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Kelas {cp.className}</h2>
              <span className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold tabular-nums">
                {cp.respondentCount}/{cp.totalStudents} Siswa
              </span>
            </div>
            <div className="mt-4 space-y-2.5 text-sm">
              {(["pribadi", "sosial", "belajar", "karir"] as const).map((d) => (
                <div key={d}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="capitalize font-medium text-[var(--text-secondary)]">
                      Bidang {d}
                    </span>
                    <span className="font-bold tabular-nums">
                      {cp.averagePercentageByDomain[d]}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[var(--brand-primary)]"
                      style={{ width: `${cp.averagePercentageByDomain[d]}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
              <div className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                Topik Prioritas
              </div>
              <ul className="mt-2 space-y-1.5 text-sm">
                {cp.topPriorityTopics.slice(0, 3).map((t) => (
                  <li key={t.itemNumber} className="flex justify-between gap-2">
                    <span className="truncate">{t.materiLayanan}</span>
                    <span className="font-semibold tabular-nums">{t.affectedPercentage}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>

      {/* Pratinjau Cetak Laporan Profil Kebutuhan Kelas */}
      <PaperPreview
        title="LAPORAN PROFIL KEBUTUHAN PESERTA DIDIK PER KELAS (IMU-PD)"
        subtitle={`TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear} — SEMESTER ${schoolBundle.netriSchool.activeSemester}`}
        kop={docMeta.kop}
        signature={docMeta.signature}
        initialPaperSize={docMeta.printSettings.paperSize}
        onExportDocx={async (paperSize, cityAndDate, orientation) => {
          await exportDocumentToDocx({
            filename: `Profil_Kebutuhan_Kelas_${gradeFilter}`,
            paperSize,
            orientation,
            kop: {
              agencyLine1: docMeta.kop.agencyLine1,
              agencyLine2: docMeta.kop.agencyLine2,
              schoolName: docMeta.kop.schoolName,
              schoolAddress: docMeta.kop.addressLine,
              schoolContact: docMeta.kop.contactLine,
              agencyLogoDataUri: docMeta.kop.agencyLogoDataUri,
              schoolLogoDataUri: docMeta.kop.schoolLogoDataUri,
            },
            documentTitle: "LAPORAN PROFIL KEBUTUHAN KELAS (IMU-PD)",
            documentSubtitle: `TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`,
            blocks: [
              {
                type: "paragraph",
                heading: "Ringkasan Pemetaan Kelas",
                body: `Rekap kebutuhan kelas mencakup ${filteredClasses.length} rombongan belajar hasil pengolahan Instrumen Masalah Umum Peserta Didik (IMU-PD).`,
              },
              {
                type: "table",
                headers: [
                  "Kelas",
                  "Responden",
                  "Pribadi (%)",
                  "Sosial (%)",
                  "Belajar (%)",
                  "Karir (%)",
                  "Topik Prioritas Utama",
                ],
                rows: filteredClasses.map((cp) => [
                  cp.className,
                  `${cp.respondentCount}/${cp.totalStudents}`,
                  `${cp.averagePercentageByDomain.pribadi}%`,
                  `${cp.averagePercentageByDomain.sosial}%`,
                  `${cp.averagePercentageByDomain.belajar}%`,
                  `${cp.averagePercentageByDomain.karir}%`,
                  cp.topPriorityTopics[0]?.materiLayanan ?? "-",
                ]),
                keepTogether: false,
              },
            ],
            signature: {
              ...docMeta.signature,
              cityAndDate,
            },
          });
          toast.success("Laporan Profil Kelas (.docx) berhasil diunduh.");
        }}
      >
        <table>
          <thead>
            <tr>
              <th>Kelas</th>
              <th>Responden</th>
              <th>Pribadi</th>
              <th>Sosial</th>
              <th>Belajar</th>
              <th>Karir</th>
              <th>Topik Prioritas Utama</th>
            </tr>
          </thead>
          <tbody>
            {filteredClasses.map((cp) => (
              <tr key={cp.classId}>
                <td>{cp.className}</td>
                <td>
                  {cp.respondentCount}/{cp.totalStudents}
                </td>
                <td>{cp.averagePercentageByDomain.pribadi}%</td>
                <td>{cp.averagePercentageByDomain.sosial}%</td>
                <td>{cp.averagePercentageByDomain.belajar}%</td>
                <td>{cp.averagePercentageByDomain.karir}%</td>
                <td>{cp.topPriorityTopics[0]?.materiLayanan ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>

      {/* Form Tambah Butir Soal IMU-PD */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Plus className="h-4 w-4 text-[var(--brand-primary)]" />
          Tambah Butir Soal IMU-PD SMP
        </h2>

        <form onSubmit={handleAddItem} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Nomor Item</span>
            <input
              type="number"
              min={1}
              value={newNumber}
              onChange={(e) => setNewNumber(Number(e.target.value))}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Bidang Layanan</span>
            <select
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value as BkDomain)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            >
              <option value="pribadi">Pribadi</option>
              <option value="sosial">Sosial</option>
              <option value="belajar">Belajar</option>
              <option value="karir">Karir</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Pernyataan Angket Siswa*</span>
            <input
              type="text"
              required
              placeholder="Contoh: Saya merasa kesulitan menjaga fokus belajar di rumah."
              value={newStatement}
              onChange={(e) => setNewStatement(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Materi Layanan RPL*</span>
            <input
              type="text"
              required
              placeholder="Contoh: Manajemen Waktu Bermain Gawai"
              value={newMateri}
              onChange={(e) => setNewMateri(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Alur Capaian Layanan (ACL)</span>
            <input
              type="text"
              placeholder="Contoh: Peserta didik mampu mengatur jadwal belajar"
              value={newAlur}
              onChange={(e) => setNewAlur(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <div className="flex justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={savingItem}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
            >
              <Save className="h-4 w-4" />
              {savingItem ? "Menyimpan..." : "Simpan Butir Soal"}
            </button>
          </div>
        </form>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                <th className="py-2.5 pr-3">No</th>
                <th className="py-2.5 pr-3">Bidang</th>
                <th className="py-2.5 pr-3">Pernyataan</th>
                <th className="py-2.5">Materi Layanan (RPL)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="py-3 pr-3 font-semibold tabular-nums">{it.itemNumber}</td>
                  <td className="py-3 pr-3 capitalize">{it.domain}</td>
                  <td className="py-3 pr-3">{it.statementText}</td>
                  <td className="py-3 font-medium text-[var(--brand-primary)]">
                    {it.materiLayanan}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
