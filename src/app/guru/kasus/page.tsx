"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, FileWarning, Plus } from "lucide-react";
import type { EscalationLevel, NetriStudent, WarningLetterType } from "@/contracts";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, formatIndonesianDate, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { getEscalationLabel } from "@/core/domain/escalation-sp";
import { PaperPreview } from "@/components/documents/paper-preview";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

interface CaseRow {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  incidentDate: string;
  caseCategory: string;
  chronology: string;
  escalationLevel: EscalationLevel;
  followUpStatus: string;
}

interface LetterRow {
  id: string;
  caseRecordId: string;
  studentId: string;
  studentName: string;
  className: string;
  parentName: string | null;
  letterType: WarningLetterType;
  letterNumber: string;
  issuedDate: string;
  appointmentDatetime: string | null;
  reasonSummary: string;
}

const LETTER_TITLE_MAP: Record<WarningLetterType, string> = {
  surat_perjanjian: "SURAT PERJANJIAN PEMBINAAN PESERTA DIDIK",
  sp1: "SURAT PERINGATAN PERTAMA (SP 1)",
  sp2: "SURAT PERINGATAN KEDUA (SP 2)",
  sp3: "SURAT PERINGATAN KETIGA (SP 3)",
  panggilan_ortu: "SURAT PANGGILAN ORANG TUA / WALI MURID",
};

// Modul Catatan Kasus Non-Poin & Generator Surat Peringatan (SP1/2/3) + Panggilan Orang Tua
export default function GuruKasusPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [letters, setLetters] = useState<LetterRow[]>([]);
  const [students, setStudents] = useState<NetriStudent[]>([]);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);
  const [selectedLetterId, setSelectedLetterId] = useState<string>("");

  const [studentId, setStudentId] = useState("");
  const [incidentDate, setIncidentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [caseCategory, setCaseCategory] = useState("Ketidakhadiran / Tata Tertib");
  const [chronology, setChronology] = useState("");
  const [escalationLevel, setEscalationLevel] = useState<EscalationLevel>("pembinaan_lisan");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [caseRes, stRes, schRes] = await Promise.all([
        fetch("/api/v1/cases"),
        fetch("/api/v1/netri/students?limit=50"),
        fetch("/api/v1/school"),
      ]);
      const [caseJson, stJson, schJson] = await Promise.all([
        caseRes.json(),
        stRes.json(),
        schRes.json(),
      ]);
      if (!caseJson.success || !stJson.success || !schJson.success) {
        throw new Error("Gagal memuat data kasus dan surat peringatan.");
      }

      setCases(caseJson.data.cases);
      setLetters(caseJson.data.letters);
      setStudents(stJson.data.items);
      if (stJson.data.items.length > 0 && !studentId) {
        setStudentId(stJson.data.items[0].id);
      }
      if (caseJson.data.letters.length > 0 && !selectedLetterId) {
        setSelectedLetterId(caseJson.data.letters[0].id);
      }
      setSchoolBundle(schJson.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, [studentId, selectedLetterId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateCase(e: React.FormEvent) {
    e.preventDefault();
    const student = students.find((s) => s.id === studentId);
    if (!student) return;

    const res = await fetch("/api/v1/cases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: student.id,
        classId: student.classId,
        incidentDate,
        caseCategory,
        chronology,
        escalationLevel,
        idempotencyKey: crypto.randomUUID(),
      }),
    });

    if (res.ok) {
      setChronology("");
      await loadAll();
    }
  }

  async function handleEscalate(caseId: string) {
    const res = await fetch("/api/v1/cases", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: caseId }),
    });
    if (res.ok) await loadAll();
  }

  async function handleGenerateLetter(c: CaseRow, letterType: WarningLetterType) {
    const res = await fetch("/api/v1/letters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        caseRecordId: c.id,
        studentId: c.studentId,
        letterType,
        issuedDate: new Date().toISOString().slice(0, 10),
        appointmentDatetime:
          letterType === "panggilan_ortu"
            ? new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString()
            : undefined,
        reasonSummary: `${c.caseCategory} — ${c.chronology}`,
        idempotencyKey: crypto.randomUUID(),
      }),
    });

    const json = await res.json();
    if (res.ok && json.success) {
      setSelectedLetterId(json.data.id);
      await loadAll();
    }
  }

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Data kasus tidak tersedia."}
        onRetry={() => void loadAll()}
      />
    );
  }

  const docMeta = buildDocumentMeta(schoolBundle);
  const activeLetter = letters.find((l) => l.id === selectedLetterId) ?? letters[0] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Catatan Kasus Non-Poin &amp; Surat Peringatan (SP)
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Pendekatan pembinaan tanpa poin: kronologi rahasia terenkripsi → eskalasi
          bertahap → terbitkan SP 1/2/3 &amp; Surat Panggilan Orang Tua siap cetak.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Kolom Kiri: Form Kasus Baru & Daftar Kasus Aktif */}
        <div className="space-y-6 xl:col-span-5">
          <form
            onSubmit={handleCreateCase}
            className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
          >
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Plus className="h-4 w-4 text-[var(--brand-primary)]" />
              Catat Kasus / Pembinaan Baru
            </h2>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium">Siswa (dari Netri SMS)</span>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.className})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium">Tanggal Kejadian</span>
                <input
                  type="date"
                  required
                  value={incidentDate}
                  onChange={(e) => setIncidentDate(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-xs"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium">Tahap Awal</span>
                <select
                  value={escalationLevel}
                  onChange={(e) => setEscalationLevel(e.target.value as EscalationLevel)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-xs"
                >
                  <option value="pembinaan_lisan">Pembinaan Lisan</option>
                  <option value="surat_perjanjian">Surat Perjanjian</option>
                  <option value="sp1">SP 1</option>
                  <option value="sp2">SP 2</option>
                  <option value="sp3">SP 3</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium">Kategori Kasus</span>
              <input
                type="text"
                required
                value={caseCategory}
                onChange={(e) => setCaseCategory(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium">Kronologi &amp; Pembinaan (Terenkripsi)</span>
              <textarea
                rows={3}
                required
                placeholder="Catat kronologi kejadian dan kesepakatan pembinaan..."
                value={chronology}
                onChange={(e) => setChronology(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-sm"
              />
            </label>

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
            >
              Simpan Catatan Kasus
            </button>
          </form>

          {/* Daftar Kasus & Tombol Eskalasi / Terbitkan Surat */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold">Riwayat Kasus &amp; Eskalasi</h3>
            {cases.map((c) => (
              <article
                key={c.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">
                      {c.studentName} ({c.className})
                    </div>
                    <div className="text-[var(--text-secondary)]">
                      {c.incidentDate} • {c.caseCategory}
                    </div>
                  </div>
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-1 font-bold text-amber-800 dark:text-amber-300">
                    {getEscalationLabel(c.escalationLevel)}
                  </span>
                </div>
                <p className="mt-2 leading-relaxed text-[var(--text-secondary)]">{c.chronology}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleEscalate(c.id)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 font-semibold hover:bg-[var(--surface-muted)]"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Naikkan Tahap
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGenerateLetter(c, "sp1")}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-amber-600 px-2.5 font-semibold text-white"
                  >
                    <FileWarning className="h-3.5 w-3.5" />
                    Terbitkan SP 1
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGenerateLetter(c, "panggilan_ortu")}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-2.5 font-semibold text-white"
                  >
                    Panggilan Ortu
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Kolom Kanan: Preview Surat Peringatan / Panggilan Orang Tua */}
        <div className="space-y-3 xl:col-span-7">
          {letters.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
              <span className="text-xs font-semibold">Pilih Arsip Surat:</span>
              <select
                value={activeLetter?.id ?? ""}
                onChange={(e) => setSelectedLetterId(e.target.value)}
                className="min-h-[36px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 text-xs"
              >
                {letters.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.letterNumber} — {l.studentName} ({LETTER_TITLE_MAP[l.letterType]})
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeLetter && (
            <PaperPreview
              title={LETTER_TITLE_MAP[activeLetter.letterType]}
              subtitle={`Nomor: ${activeLetter.letterNumber}`}
              kop={docMeta.kop}
              signature={docMeta.signature}
              initialPaperSize={docMeta.printSettings.paperSize}
              onExportDocx={async (paperSize, cityAndDate) => {
                await exportDocumentToDocx({
                  filename: `${activeLetter.letterType}_${activeLetter.studentName.replace(/\s+/g, "_")}`,
                  paperSize,
                  kop: {
                    agencyLine1: docMeta.kop.agencyLine1,
                    agencyLine2: docMeta.kop.agencyLine2,
                    schoolName: docMeta.kop.schoolName,
                    schoolAddress: docMeta.kop.addressLine,
                    schoolContact: docMeta.kop.contactLine,
                  },
                  documentTitle: LETTER_TITLE_MAP[activeLetter.letterType],
                  documentSubtitle: `Nomor: ${activeLetter.letterNumber}`,
                  paragraphs: [
                    {
                      body: `Yth. Bapak/Ibu ${activeLetter.parentName ?? "Orang Tua/Wali Murid"}\nOrang Tua/Wali dari ${activeLetter.studentName} (Kelas ${activeLetter.className})\ndi Tempat`,
                    },
                    {
                      heading: "Uraian Dasar Pembinaan",
                      body: activeLetter.reasonSummary,
                    },
                    {
                      body: "Demikian surat ini disampaikan agar terjalin kerja sama yang baik antara pihak sekolah dan orang tua dalam mendampingi perkembangan kedisiplinan serta belajar peserta didik.",
                    },
                  ],
                  signature: {
                    ...docMeta.signature,
                    cityAndDate,
                  },
                });
              }}
            >
              <p>
                Kepada Yth.
                <br />
                <strong>Bapak/Ibu {activeLetter.parentName ?? "Orang Tua/Wali Murid"}</strong>
                <br />
                Orang Tua/Wali dari Ananda <strong>{activeLetter.studentName}</strong> (Kelas{" "}
                <strong>{activeLetter.className}</strong>)
              </p>

              <p>Dengan hormat,</p>
              <p>
                Berdasarkan catatan pembinaan Bimbingan dan Konseling serta pantauan kehadiran di{" "}
                {schoolBundle.netriSchool.name} per tanggal{" "}
                <strong>{formatIndonesianDate(activeLetter.issuedDate)}</strong>, bersama surat ini
                kami sampaikan tindak lanjut pembinaan terhadap peserta didik tersebut terkait:
              </p>
              <p
                style={{
                  borderLeft: "3px solid #0f766e",
                  paddingLeft: "10px",
                  fontStyle: "italic",
                }}
              >
                {activeLetter.reasonSummary}
              </p>

              {activeLetter.appointmentDatetime && (
                <p>
                  Sehubungan dengan hal tersebut, kami mengharap kehadiran Bapak/Ibu Orang Tua/Wali
                  pada{" "}
                  <strong>
                    {new Date(activeLetter.appointmentDatetime).toLocaleString("id-ID")}
                  </strong>{" "}
                  bertempat di Ruang Bimbingan dan Konseling untuk berdiskusi mencari solusi terbaik
                  bagi Ananda.
                </p>
              )}

              <p>
                Atas perhatian dan kerja sama Bapak/Ibu dalam mendukung pendidikan Ananda, kami
                ucapkan terima kasih.
              </p>
            </PaperPreview>
          )}
        </div>
      </div>
    </div>
  );
}
