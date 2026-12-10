"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, Upload, Users } from "lucide-react";
import type {
  CounselorProfile,
  NetriClass,
  NetriSchool,
  NetriTeacher,
  PaperSize,
  SchoolBkProfile,
} from "@/contracts";
import { cachedFetchJson, invalidateClientCache } from "@/core/offline/client-cache";
import { compressLogoToWebpDataUri } from "@/core/documents/image-compressor";
import { exportDocumentToDocx, type PaperOrientation } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

type TabKey = "guru" | "wali" | "sekolah" | "kepsek" | "kop";

// Halaman pengaturan Data Guru BK, Wali Kelas 7A-9G, Info Sekolah Netri, Kepala Sekolah, & Kop Surat
export default function GuruSekolahPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>("guru");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingHomeroom, setSavingHomeroom] = useState(false);

  const [netriSchool, setNetriSchool] = useState<NetriSchool | null>(null);
  const [schoolProfile, setSchoolProfile] = useState<SchoolBkProfile | null>(null);
  const [counselorProfile, setCounselorProfile] = useState<CounselorProfile | null>(null);
  const [homeroomClasses, setHomeroomClasses] = useState<NetriClass[]>([]);
  const [teachers, setTeachers] = useState<NetriTeacher[]>([]);
  const [homeroomDraft, setHomeroomDraft] = useState<Record<string, string>>({});

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [json, homeroomJson] = await Promise.all([
        cachedFetchJson<{ success: boolean; error?: { message?: string }; data?: SchoolSettingsBundle }>(
          "/api/v1/school"
        ),
        cachedFetchJson<{
          success: boolean;
          data?: { classes: NetriClass[]; teachers: NetriTeacher[] };
        }>("/api/v1/school/homerooms"),
      ]);
      if (!json.success || !json.data) {
        throw new Error(json.error?.message ?? "Gagal memuat profil sekolah.");
      }
      setNetriSchool(json.data.netriSchool);
      setSchoolProfile(json.data.schoolProfile);
      setCounselorProfile(json.data.counselorProfile);

      if (homeroomJson.success && homeroomJson.data) {
        const clsList = homeroomJson.data.classes;
        setHomeroomClasses(clsList);
        setTeachers(homeroomJson.data.teachers);
        const draftMap: Record<string, string> = {};
        for (const c of clsList) {
          draftMap[c.id] = c.homeroomTeacherId ?? "";
        }
        setHomeroomDraft(draftMap);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pengaturan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleLogoUpload(
    field: "agencyLogoDataUri" | "schoolLogoDataUri",
    file: File | undefined
  ) {
    if (!file || !schoolProfile) return;
    try {
      const compressed = await compressLogoToWebpDataUri(file);
      setSchoolProfile({ ...schoolProfile, [field]: compressed });
      toast.success("Logo diperbarui. Klik Simpan Pengaturan untuk menerapkan ke semua surat.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memproses gambar logo.");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!schoolProfile || !counselorProfile) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/school", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolProfile, counselorProfile }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "Gagal menyimpan.");
      invalidateClientCache("/api/v1/school");
      invalidateClientCache("/api/v1/netri/overview");
      toast.success("Pengaturan sekolah dan profil Guru BK tersimpan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan data.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveHomerooms() {
    setSavingHomeroom(true);
    try {
      const assignments = homeroomClasses.map((c) => ({
        classId: c.id,
        teacherUserId: homeroomDraft[c.id] ? homeroomDraft[c.id] : null,
      }));
      const res = await fetch("/api/v1/school/homerooms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignments }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? "Gagal menyimpan penetapan wali kelas.");
      }
      setHomeroomClasses(json.data.classes);
      setTeachers(json.data.teachers);
      invalidateClientCache("/api/v1/school");
      invalidateClientCache("/api/v1/netri/overview");
      invalidateClientCache("/api/v1/netri/students");
      invalidateClientCache("/api/v1/siswa/classes");
      toast.success("Daftar Wali Kelas 7A–9G berhasil disimpan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan wali kelas.");
    } finally {
      setSavingHomeroom(false);
    }
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !netriSchool || !schoolProfile || !counselorProfile) {
    return (
      <ErrorState
        message={error ?? "Data sekolah tidak ditemukan."}
        onRetry={() => void loadSettings()}
      />
    );
  }

  const docMeta = buildDocumentMeta({ netriSchool, schoolProfile, counselorProfile });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sekolah, Guru BK & Kop Surat"
        description="Atur identitas Guru BK, pemetaan Wali Kelas 7A–9G, Kepala Sekolah, dan kop surat dua logo yang dipakai pada seluruh cetakan PDF dan Word."
        guide={{
          title: "Urutan Pengaturan Sekolah",
          steps: [
            "Periksa nama dan NIP Guru BK serta Kepala Sekolah untuk blok tanda tangan dokumen.",
            "Buka tab Wali Kelas (7A–9G) untuk memasangkan setiap rombel dengan nama guru resmi dari akun sekolah.",
            "Gunakan tab Kop Surat & Logo untuk mengganti ukuran kertas A4/F4 atau unggah logo baru.",
          ],
        }}
      />

      {/* Navigasi 5 Tab */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2.5">
        {[
          { key: "guru", label: "Data Guru BK" },
          { key: "wali", label: `Wali Kelas (${homeroomClasses.length || 22})` },
          { key: "sekolah", label: "Data Sekolah" },
          { key: "kepsek", label: "Kepala Sekolah" },
          { key: "kop", label: "Kop Surat & Logo" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as TabKey)}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === tab.key
                ? "bg-[var(--brand-primary)] text-white"
                : "bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "wali" ? (
        <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Users className="h-4 w-4 text-[var(--brand-primary)]" />
                Penetapan Wali Kelas (7A–9G)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Daftar guru ditarik langsung dari akun pengajar Netri sekolah dan dipakai otomatis di daftar siswa serta tembusan surat panggilan.
              </p>
            </div>
            <button
              type="button"
              disabled={savingHomeroom}
              onClick={() => void handleSaveHomerooms()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingHomeroom ? "Menyimpan..." : "Simpan Wali Kelas"}
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {homeroomClasses.map((cls) => (
              <div
                key={cls.id}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900">
                    Kelas {cls.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    Tingkat {cls.gradeLevel} • {cls.studentCount} siswa aktif
                  </div>
                </div>
                <select
                  aria-label={`Wali Kelas ${cls.name}`}
                  value={homeroomDraft[cls.id] ?? ""}
                  onChange={(e) =>
                    setHomeroomDraft((prev) => ({
                      ...prev,
                      [cls.id]: e.target.value,
                    }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 sm:w-64"
                >
                  <option value="">Belum ditetapkan</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6"
        >
        {activeTab === "guru" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Nama Lengkap + Gelar</span>
              <input
                type="text"
                value={counselorProfile.fullNameWithTitle}
                onChange={(e) =>
                  setCounselorProfile({ ...counselorProfile, fullNameWithTitle: e.target.value })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Panggilan di Tanda Tangan</span>
              <input
                type="text"
                value={counselorProfile.signatureRoleLabel}
                onChange={(e) =>
                  setCounselorProfile({ ...counselorProfile, signatureRoleLabel: e.target.value })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Jenis ID Kepegawaian</span>
              <select
                value={counselorProfile.idType}
                onChange={(e) =>
                  setCounselorProfile({ ...counselorProfile, idType: e.target.value })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              >
                <option value="NIP">NIP</option>
                <option value="NIPPPK">NIPPPK</option>
                <option value="NUPTK">NUPTK</option>
                <option value="NIY">NIY</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Nomor ID</span>
              <input
                type="text"
                value={counselorProfile.idNumber ?? ""}
                onChange={(e) =>
                  setCounselorProfile({ ...counselorProfile, idNumber: e.target.value })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}

        {activeTab === "sekolah" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 rounded-xl bg-slate-100 p-3.5 text-sm text-slate-700">
              Data pokok sekolah disinkronkan otomatis dari data induk Netri sekolah.
            </div>
            <div>
              <div className="text-xs text-[var(--text-secondary)]">Nama Sekolah</div>
              <div className="mt-1 font-semibold">{netriSchool.name}</div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-secondary)]">NPSN &amp; Jenjang</div>
              <div className="mt-1 font-semibold">
                {netriSchool.npsn} ({netriSchool.level})
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-secondary)]">Kabupaten / Kota</div>
              <div className="mt-1 font-semibold">{netriSchool.districtCity}</div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-secondary)]">Tahun Ajar &amp; Semester</div>
              <div className="mt-1 font-semibold">
                {netriSchool.activeAcademicYear} — {netriSchool.activeSemester}
              </div>
            </div>
          </div>
        )}

        {activeTab === "kepsek" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Sebutan Jabatan Pimpinan (untuk Kop/TTD)</span>
              <input
                type="text"
                value={schoolProfile.principalTitleLabel}
                onChange={(e) =>
                  setSchoolProfile({ ...schoolProfile, principalTitleLabel: e.target.value })
                }
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>
            <div className="rounded-xl bg-[var(--surface-muted)] p-3.5 text-sm">
              <div className="text-xs text-[var(--text-secondary)]">Nama Kepala Sekolah (Netri)</div>
              <div className="mt-1 font-semibold">{netriSchool.principalName ?? "-"}</div>
              <div className="text-xs text-[var(--text-secondary)]">
                NIP: {netriSchool.principalNip ?? "-"}
              </div>
            </div>
          </div>
        )}

        {activeTab === "kop" && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Baris Instansi 1</span>
                <input
                  type="text"
                  value={schoolProfile.agencyHeaderLine1}
                  onChange={(e) =>
                    setSchoolProfile({ ...schoolProfile, agencyHeaderLine1: e.target.value })
                  }
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Baris Instansi 2</span>
                <input
                  type="text"
                  value={schoolProfile.agencyHeaderLine2}
                  onChange={(e) =>
                    setSchoolProfile({ ...schoolProfile, agencyHeaderLine2: e.target.value })
                  }
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Kertas Default</span>
                <select
                  value={schoolProfile.printSettings.paperSize}
                  onChange={(e) =>
                    setSchoolProfile({
                      ...schoolProfile,
                      printSettings: {
                        ...schoolProfile.printSettings,
                        paperSize: e.target.value as "A4" | "F4",
                      },
                    })
                  }
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
                >
                  <option value="A4">A4 (210 × 297 mm)</option>
                  <option value="F4">F4 (215 × 330 mm)</option>
                </select>
              </label>

              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Logo Dinas (Kab. Bogor)</span>
                <div className="flex items-center gap-2.5">
                  <img
                    src={schoolProfile.agencyLogoDataUri || "/logos/logo-kab-bogor.webp"}
                    alt="Pratinjau Logo Dinas"
                    className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1"
                  />
                  <label className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm font-semibold hover:bg-[var(--surface-muted)]">
                    <Upload className="h-4 w-4" />
                    Ganti Logo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleLogoUpload("agencyLogoDataUri", e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Logo Sekolah (SMPN 3)</span>
                <div className="flex items-center gap-2.5">
                  <img
                    src={schoolProfile.schoolLogoDataUri || "/logos/logo-smpn3-cibungbulang.webp"}
                    alt="Pratinjau Logo Sekolah"
                    className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1"
                  />
                  <label className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm font-semibold hover:bg-[var(--surface-muted)]">
                    <Upload className="h-4 w-4" />
                    Ganti Logo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleLogoUpload("schoolLogoDataUri", e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </button>
        </div>
      </form>
      )}

      {/* Pratinjau Kop Surat Langsung */}
      <PaperPreview
        title="CONTOH PRATINJAU KOP SURAT & TANDA TANGAN"
        subtitle={`Tahun Ajaran ${netriSchool.activeAcademicYear}`}
        kop={docMeta.kop}
        signature={docMeta.signature}
        initialPaperSize={docMeta.printSettings.paperSize}
        onExportDocx={async (
          paperSize: PaperSize,
          cityAndDate: string,
          orientation: PaperOrientation
        ) => {
          await exportDocumentToDocx({
            filename: "Contoh_Kop_Surat_SMPN3_Cibungbulang",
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
            documentTitle: "CONTOH FORMAT KOP SURAT & TANDA TANGAN RESMI",
            documentSubtitle: `Tahun Ajaran ${netriSchool.activeAcademicYear}`,
            blocks: [
              {
                type: "paragraph",
                body: `Dokumen contoh ini menampilkan tampilan resmi kop surat 2 logo, ukuran kertas ${paperSize}, serta blok tanda tangan Kepala Sekolah dan Guru BK yang diterapkan otomatis pada seluruh laporan PDF dan Word.`,
              },
            ],
            signature: {
              ...docMeta.signature,
              cityAndDate,
            },
          });
          toast.success("Contoh format surat (.docx) berhasil diunduh.");
        }}
      >
        <p>
          Dokumen contoh ini menampilkan tampilan resmi kop surat 2 logo, ukuran kertas{" "}
          <strong>{schoolProfile.printSettings.paperSize}</strong>, serta blok tanda tangan Kepala
          Sekolah dan Guru BK yang digunakan pada seluruh laporan.
        </p>
      </PaperPreview>
    </div>
  );
}
