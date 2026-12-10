"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, Upload, CheckCircle2 } from "lucide-react";
import type { CounselorProfile, NetriSchool, SchoolBkProfile } from "@/contracts";
import { compressLogoToWebpDataUri } from "@/core/documents/image-compressor";
import { buildDocumentMeta } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

type TabKey = "guru" | "sekolah" | "kepsek" | "kop";

// Halaman pengaturan Data Guru BK, Info Sekolah (dari Netri), Kepala Sekolah, & Kop Surat A4/F4
export default function GuruSekolahPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>("guru");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [netriSchool, setNetriSchool] = useState<NetriSchool | null>(null);
  const [schoolProfile, setSchoolProfile] = useState<SchoolBkProfile | null>(null);
  const [counselorProfile, setCounselorProfile] = useState<CounselorProfile | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/school");
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "Gagal memuat profil sekolah.");
      setNetriSchool(json.data.netriSchool);
      setSchoolProfile(json.data.schoolProfile);
      setCounselorProfile(json.data.counselorProfile);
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
    setNotice(null);
    try {
      const compressed = await compressLogoToWebpDataUri(file);
      setSchoolProfile({ ...schoolProfile, [field]: compressed });
      setNotice("Logo berhasil dikompresi WebP (<= 80 KB) dan siap disimpan.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Gagal memproses logo.");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!schoolProfile || !counselorProfile) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/school", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolProfile, counselorProfile }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "Gagal menyimpan.");
      setNotice("Pengaturan kop surat, guru BK, dan format cetak berhasil disimpan.");
      toast.success("Pengaturan sekolah dan profil Guru BK tersimpan.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Gagal menyimpan data.");
    } finally {
      setSaving(false);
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
        description="Identitas sekolah ditarik otomatis dari Netri SMS; pengaturan kop dua logo dan tanda tangan otomatis diterapkan ke seluruh dokumen PDF & Word."
      />

      {/* Navigasi 4 Tab */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2">
        {[
          { key: "guru", label: "Data Guru BK" },
          { key: "sekolah", label: "Data Sekolah (Netri)" },
          { key: "kepsek", label: "Kepala Sekolah" },
          { key: "kop", label: "Header Kop, Logo & Kertas" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as TabKey)}
            className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.key
                ? "bg-[var(--brand-primary)] text-white"
                : "bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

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
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2.5"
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
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2.5"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Jenis ID Kepegawaian</span>
              <select
                value={counselorProfile.idType}
                onChange={(e) =>
                  setCounselorProfile({ ...counselorProfile, idType: e.target.value })
                }
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2.5"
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
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2.5"
              />
            </label>
          </div>
        )}

        {activeTab === "sekolah" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 rounded-xl bg-slate-100 p-3 text-xs text-slate-600">
              Data pokok sekolah berikut dibaca secara otomatis dari Netri SMS (read-only).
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
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2.5"
              />
            </label>
            <div className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm">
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
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2.5"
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
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2.5"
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
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2.5"
                >
                  <option value="A4">A4 (210 × 297 mm)</option>
                  <option value="F4">F4 (215 × 330 mm)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Logo Dinas (Otomatis WebP &le; 80KB)</span>
                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]">
                  <Upload className="h-4 w-4" />
                  Pilih Logo Dinas
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleLogoUpload("agencyLogoDataUri", e.target.files?.[0])}
                  />
                </label>
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Logo Sekolah (Otomatis WebP &le; 80KB)</span>
                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]">
                  <Upload className="h-4 w-4" />
                  Pilih Logo Sekolah
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleLogoUpload("schoolLogoDataUri", e.target.files?.[0])}
                  />
                </label>
              </label>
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

      {/* Pratinjau Kop Surat Langsung */}
      <PaperPreview
        title="CONTOH PRATINJAU KOP SURAT & TANDA TANGAN"
        subtitle={`Tahun Ajaran ${netriSchool.activeAcademicYear}`}
        kop={docMeta.kop}
        signature={docMeta.signature}
        initialPaperSize={docMeta.printSettings.paperSize}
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
