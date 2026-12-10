"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, CloudOff } from "lucide-react";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import {
  enqueueOfflineMutation,
  loadOfflineDraft,
  saveOfflineDraft,
} from "@/core/offline/idb-queue";
import { PaperPreview } from "@/components/documents/paper-preview";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

interface JournalRow {
  id: string;
  activityDate: string;
  targetSubject: string;
  serviceActivity: string;
  descriptionText: string;
  achievedOutcome: string;
}

const DRAFT_KEY = "guru_bk_jurnal_draft_v1";

// Jurnal Bulanan / Harian BK dengan Auto-Save Offline IndexedDB + Split-Screen PDF & DOCX
export default function GuruJurnalPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [journals, setJournals] = useState<JournalRow[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);

  const [activityDate, setActivityDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [targetSubject, setTargetSubject] = useState("");
  const [serviceActivity, setServiceActivity] = useState("Konseling Individu");
  const [descriptionText, setDescriptionText] = useState("");
  const [achievedOutcome, setAchievedOutcome] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [jRes, schRes] = await Promise.all([
        fetch("/api/v1/journals"),
        fetch("/api/v1/school"),
      ]);
      const [jJson, schJson] = await Promise.all([jRes.json(), schRes.json()]);
      if (!jJson.success || !schJson.success) {
        throw new Error("Gagal memuat jurnal BK.");
      }
      setJournals(jJson.data);
      setSchoolBundle(schJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
    loadOfflineDraft<{
      targetSubject?: string;
      serviceActivity?: string;
      descriptionText?: string;
      achievedOutcome?: string;
    }>(DRAFT_KEY)
      .then((draft) => {
        if (!draft) return;
        if (draft.targetSubject) setTargetSubject(draft.targetSubject);
        if (draft.serviceActivity) setServiceActivity(draft.serviceActivity);
        if (draft.descriptionText) setDescriptionText(draft.descriptionText);
        if (draft.achievedOutcome) setAchievedOutcome(draft.achievedOutcome);
      })
      .catch(() => {});
  }, [loadData]);

  // Auto-save draft lokal saat Guru BK mengetik (aman jika sinyal putus)
  useEffect(() => {
    void saveOfflineDraft(DRAFT_KEY, {
      targetSubject,
      serviceActivity,
      descriptionText,
      achievedOutcome,
    }).catch(() => {});
  }, [targetSubject, serviceActivity, descriptionText, achievedOutcome]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!schoolBundle) return;
    setOfflineNotice(null);

    const payload = {
      academicYear: schoolBundle.netriSchool.activeAcademicYear,
      semester: schoolBundle.netriSchool.activeSemester,
      activityDate,
      targetSubject,
      serviceActivity,
      descriptionText,
      achievedOutcome,
      idempotencyKey: crypto.randomUUID(),
    };

    try {
      const res = await fetch("/api/v1/journals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Gagal menyimpan jurnal ke server.");
      await loadData();
    } catch {
      await enqueueOfflineMutation({
        idempotencyKey: payload.idempotencyKey,
        endpoint: "/api/v1/journals",
        method: "POST",
        payload,
      });
      setJournals((prev) => [
        {
          id: payload.idempotencyKey,
          activityDate,
          targetSubject,
          serviceActivity,
          descriptionText,
          achievedOutcome,
        },
        ...prev,
      ]);
      setOfflineNotice("Sedang offline: Jurnal disimpan ke antrean lokal HP & otomatis terkirim saat online.");
    }

    setTargetSubject("");
    setDescriptionText("");
    setAchievedOutcome("");
    await saveOfflineDraft(DRAFT_KEY, {}).catch(() => {});
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Jurnal BK tidak tersedia."}
        onRetry={() => void loadData()}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Jurnal Harian &amp; Bulanan BK</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Draft tersimpan otomatis di perangkat (*IndexedDB*), siap dipakai saat Home Visit maupun
          sinyal tidak stabil.
        </p>
      </div>

      {offlineNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
          <CloudOff className="h-4 w-4" />
          {offlineNotice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 xl:col-span-5"
        >
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Plus className="h-4 w-4 text-[var(--brand-primary)]" />
            Input Kegiatan Jurnal
          </h2>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Tanggal Kegiatan</span>
            <input
              type="date"
              required
              value={activityDate}
              onChange={(e) => setActivityDate(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Sasaran Kegiatan (Siswa / Kelas)</span>
            <input
              type="text"
              required
              placeholder="Contoh: Kelas VIII-A atau Dimas Saputra"
              value={targetSubject}
              onChange={(e) => setTargetSubject(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Jenis Kegiatan Layanan</span>
            <input
              type="text"
              required
              value={serviceActivity}
              onChange={(e) => setServiceActivity(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Uraian Kegiatan Layanan</span>
            <textarea
              rows={3}
              required
              value={descriptionText}
              onChange={(e) => setDescriptionText(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Hasil yang Dicapai</span>
            <textarea
              rows={2}
              required
              value={achievedOutcome}
              onChange={(e) => setAchievedOutcome(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-sm"
            />
          </label>
          <button
            type="submit"
            className="min-h-[44px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
          >
            Simpan ke Jurnal BK
          </button>
        </form>

        <section className="xl:col-span-7">
          <PaperPreview
            title="JURNAL HARIAN KEGIATAN BIMBINGAN DAN KONSELING"
            subtitle={`SEMESTER ${schoolBundle.netriSchool.activeSemester} TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`}
            kop={docMeta.kop}
            signature={docMeta.signature}
            initialPaperSize={docMeta.printSettings.paperSize}
            onExportDocx={async (paperSize, cityAndDate) => {
              await exportDocumentToDocx({
                filename: "Jurnal_Harian_BK",
                paperSize,
                kop: {
                  agencyLine1: docMeta.kop.agencyLine1,
                  agencyLine2: docMeta.kop.agencyLine2,
                  schoolName: docMeta.kop.schoolName,
                  schoolAddress: docMeta.kop.addressLine,
                  schoolContact: docMeta.kop.contactLine,
                },
                documentTitle: "JURNAL HARIAN KEGIATAN BIMBINGAN DAN KONSELING",
                documentSubtitle: `SEMESTER ${schoolBundle.netriSchool.activeSemester} TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`,
                paragraphs: [],
                table: {
                  headers: ["No", "Tanggal", "Sasaran", "Layanan", "Uraian", "Hasil Dicapai"],
                  rows: journals.map((j, idx) => [
                    String(idx + 1),
                    j.activityDate,
                    j.targetSubject,
                    j.serviceActivity,
                    j.descriptionText,
                    j.achievedOutcome,
                  ]),
                },
                signature: {
                  ...docMeta.signature,
                  cityAndDate,
                },
              });
            }}
          >
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Tanggal</th>
                  <th>Sasaran</th>
                  <th>Kegiatan Layanan</th>
                  <th>Uraian</th>
                  <th>Hasil Dicapai</th>
                </tr>
              </thead>
              <tbody>
                {journals.map((j, idx) => (
                  <tr key={j.id}>
                    <td>{idx + 1}</td>
                    <td>{j.activityDate}</td>
                    <td>{j.targetSubject}</td>
                    <td>{j.serviceActivity}</td>
                    <td>{j.descriptionText}</td>
                    <td>{j.achievedOutcome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </PaperPreview>
        </section>
      </div>
    </div>
  );
}
