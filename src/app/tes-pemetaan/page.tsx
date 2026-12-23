"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  GraduationCap,
} from "lucide-react";
import type {
  PlacementCategory,
  PlacementOptionKey,
  PlacementPublicQuestion,
  PlacementScreening,
} from "@/contracts";
import { shuffleQuestionsBySection } from "@/core/domain/placement-engine";

type StepKey = "intro" | "test" | "done";
type SectionKey = PlacementCategory | "skrining";

const SECTION_META: Array<{
  key: SectionKey;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "literasi_baca",
    label: "1. Literasi Baca",
    desc: "Baca paragraf singkat dengan teliti, lalu pilih jawaban paling tepat.",
    icon: BookOpen,
  },
  {
    key: "numerik",
    label: "2. Numerik",
    desc: "Hitung operasi dasar, pecahan, persen, pola bilangan, dan perbandingan.",
    icon: Calculator,
  },
  {
    key: "soal_cerita",
    label: "3. Soal Cerita",
    desc: "Pecahkan soal cerita sehari-hari dan pembacaan data sederhana.",
    icon: FileText,
  },
  {
    key: "skrining",
    label: "4. Skrining Belajar",
    desc: "Pertanyaan singkat kebiasaan belajar (tidak memengaruhi nilai).",
    icon: ClipboardCheck,
  },
];

// Portal Tes Diagnostik Pemetaan Kelas Siswa Baru (Publik, Tanpa Login Netri)
export default function TesPemetaanPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(true);
  const [requiresAccessCode, setRequiresAccessCode] = useState(true);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [academicYear, setAcademicYear] = useState("2026/2027");
  const [rawQuestions, setRawQuestions] = useState<PlacementPublicQuestion[]>([]);

  const [step, setStep] = useState<StepKey>("intro");
  const [activeSection, setActiveSection] = useState<SectionKey>("literasi_baca");

  const [accessCode, setAccessCode] = useState("");
  const [registrationNo, setRegistrationNo] = useState("");
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<"L" | "P">("L");
  const [originSchool, setOriginSchool] = useState("");

  const [answers, setAnswers] = useState<Record<string, PlacementOptionKey>>({});
  const [screening, setScreening] = useState<PlacementScreening>({
    readingFluency: "lancar",
    studyHabit: "kadang_kadang",
    homeSupport: "didampingi_ortu",
    interestNote: "",
  });

  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    fullName: string;
    registrationNo: string;
    totalQuestions: number;
    submittedAt: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/v1/placement/public")
      .then((res) => res.json())
      .then((json) => {
        if (!json.success) {
          throw new Error(json.error?.message ?? "Gagal memuat tes pemetaan.");
        }
        setIsOpen(Boolean(json.data.settings.isOpen));
        setRequiresAccessCode(Boolean(json.data.settings.requiresAccessCode));
        setDurationMinutes(Number(json.data.settings.durationMinutes || 30));
        setAcademicYear(json.data.settings.academicYear || "2026/2027");
        setRawQuestions(json.data.questions ?? []);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : "Gagal memuat halaman.");
      })
      .finally(() => setLoading(false));
  }, []);

  // Acak urutan soal di tiap bagian berdasarkan No. Pendaftaran (anti-contek)
  const shuffledQuestions = useMemo(() => {
    return shuffleQuestionsBySection(rawQuestions, `${registrationNo}-${fullName}`);
  }, [rawQuestions, registrationNo, fullName]);

  const sectionQuestions = useMemo(() => {
    if (activeSection === "skrining") return [];
    return shuffledQuestions.filter((q) => q.category === activeSection);
  }, [shuffledQuestions, activeSection]);

  const answeredCount = useMemo(
    () => shuffledQuestions.filter((q) => Boolean(answers[q.id])).length,
    [shuffledQuestions, answers]
  );

  useEffect(() => {
    if (step !== "test" || secondsLeft === null || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  function formatTimer(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function handleStart(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !registrationNo.trim() || !originSchool.trim()) return;
    setSubmitError(null);
    setSecondsLeft(durationMinutes * 60);
    setActiveSection("literasi_baca");
    setStep("test");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/v1/placement/public", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessCode: accessCode.trim() || undefined,
          academicYear,
          registrationNo: registrationNo.trim(),
          fullName: fullName.trim(),
          gender,
          originSchool: originSchool.trim(),
          answers,
          screening,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? "Gagal mengirim jawaban tes pemetaan.");
      }
      setReceipt(json.data);
      setStep("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Gagal mengirim jawaban.");
    } finally {
      setSubmitting(false);
    }
  }

  const currentSectionMeta =
    SECTION_META.find((s) => s.key === activeSection) ?? SECTION_META[0];

  return (
    <main className="min-h-screen bg-[var(--surface-canvas)] px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 text-center shadow-xs">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Tes Diagnostik Pemetaan Kelas VII
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            SMP Negeri 3 Cibungbulang • Tahun Ajaran {academicYear} • Literasi Baca, Numerik &amp; Soal Cerita
          </p>
        </header>

        {loading && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            Memuat soal tes pemetaan...
          </div>
        )}

        {!loading && loadError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            {loadError}
          </div>
        )}

        {!loading && !loadError && !isOpen && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
            <p className="font-bold">Sesi Tes Pemetaan Sedang Ditutup</p>
            <p className="mt-1 text-xs">
              Silakan tunggu informasi jadwal pembukaan dari Panitia PPDB atau Guru BK SMP Negeri 3 Cibungbulang.
            </p>
          </div>
        )}

        {!loading && !loadError && isOpen && step === "intro" && (
          <form
            onSubmit={handleStart}
            className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs sm:p-6"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">Data Calon Peserta Didik Baru</h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Tes terdiri dari <strong>{rawQuestions.length} soal</strong> (Literasi Baca, Numerik, Soal Cerita) + 4 pertanyaan singkat kesiapan belajar. Estimasi waktu: <strong>{durationMinutes} menit</strong>.
              </p>
            </div>

            {requiresAccessCode && (
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">Kode Akses PPDB*</span>
                <input
                  type="text"
                  required
                  placeholder="Contoh: PPDB2026"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm uppercase tracking-wider"
                />
              </label>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">No. Pendaftaran / NISN*</span>
                <input
                  type="text"
                  required
                  placeholder="Contoh: PPDB-2026-001"
                  value={registrationNo}
                  onChange={(e) => setRegistrationNo(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-700">Jenis Kelamin*</span>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as "L" | "P")}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Nama Lengkap*</span>
              <input
                type="text"
                required
                placeholder="Sesuai ijazah / surat keterangan lulus SD"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Asal SD / MI*</span>
              <input
                type="text"
                required
                placeholder="Contoh: SDN Cemplang 01"
                value={originSchool}
                onChange={(e) => setOriginSchool(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </label>

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--brand-primary-hover)]"
            >
              Mulai Kerjakan Tes Pemetaan
            </button>
          </form>
        )}

        {!loading && !loadError && isOpen && step === "test" && (
          <div className="space-y-4">
            {/* Bar Progres & Timer */}
            <div className="sticky top-2 z-10 rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-sm backdrop-blur">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span className="truncate text-slate-700">
                  {fullName} ({registrationNo})
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="tabular-nums text-[var(--brand-primary)]">
                    Terjawab: {answeredCount}/{shuffledQuestions.length}
                  </span>
                  {secondsLeft !== null && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 tabular-nums ${
                        secondsLeft < 300
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {formatTimer(secondsLeft)}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                  style={{
                    width: `${
                      shuffledQuestions.length > 0
                        ? Math.round((answeredCount / shuffledQuestions.length) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            {/* Tab Bagian */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SECTION_META.map((sec) => {
                const Icon = sec.icon;
                return (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() => setActiveSection(sec.key)}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold ${
                      activeSection === sec.key
                        ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{sec.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-xs text-blue-900">
              <strong>{currentSectionMeta.label}:</strong> {currentSectionMeta.desc}
            </div>

            {activeSection !== "skrining" && (
              <div className="space-y-4">
                {sectionQuestions.map((q, idx) => (
                  <fieldset
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <legend className="px-1 text-xs font-bold uppercase text-[var(--brand-primary)]">
                      Soal {idx + 1} • {q.difficulty}
                    </legend>

                    {q.passageText && (
                      <div className="mt-1 mb-3 whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800">
                        {q.passageText}
                      </div>
                    )}

                    <p className="text-sm font-semibold text-slate-900">{q.questionText}</p>

                    <div className="mt-3 space-y-2">
                      {q.options.map((opt) => {
                        const checked = answers[q.id] === opt.key;
                        return (
                          <label
                            key={opt.key}
                            className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors ${
                              checked
                                ? "border-[var(--brand-primary)] bg-blue-50 font-semibold text-blue-950"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`pq-${q.id}`}
                              checked={checked}
                              onChange={() =>
                                setAnswers((prev) => ({ ...prev, [q.id]: opt.key }))
                              }
                            />
                            <span className="font-bold text-[var(--brand-primary)]">{opt.key}.</span>
                            <span>{opt.text}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            )}

            {activeSection === "skrining" && (
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-800">
                    1. Bagaimana kelancaran membaca buku pelajaranmu saat ini?
                  </span>
                  <select
                    value={screening.readingFluency}
                    onChange={(e) =>
                      setScreening((s) => ({
                        ...s,
                        readingFluency: e.target.value as PlacementScreening["readingFluency"],
                      }))
                    }
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
                  >
                    <option value="lancar">Lancar &amp; mudah memahami bacaan</option>
                    <option value="cukup_lancar">Cukup lancar (kadang perlu diulang)</option>
                    <option value="perlu_bantuan">Masih butuh bimbingan membaca</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-800">
                    2. Bagaimana kebiasaan belajarmu di rumah?
                  </span>
                  <select
                    value={screening.studyHabit}
                    onChange={(e) =>
                      setScreening((s) => ({
                        ...s,
                        studyHabit: e.target.value as PlacementScreening["studyHabit"],
                      }))
                    }
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
                  >
                    <option value="rutin_harian">Rutin belajar setiap hari</option>
                    <option value="kadang_kadang">Kadang-kadang / kalau ada PR</option>
                    <option value="belum_teratur">Belum punya jadwal belajar teratur</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-800">
                    3. Siapa yang biasanya mendampingimu belajar di rumah?
                  </span>
                  <select
                    value={screening.homeSupport}
                    onChange={(e) =>
                      setScreening((s) => ({
                        ...s,
                        homeSupport: e.target.value as PlacementScreening["homeSupport"],
                      }))
                    }
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
                  >
                    <option value="didampingi_ortu">Didampingi orang tua / kakak</option>
                    <option value="mandiri">Belajar mandiri sendiri</option>
                    <option value="terbatas">Jarang ada yang mendampingi</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold text-slate-800">
                    4. Pelajaran favorit / hobi / ekstrakurikuler yang diminati:
                  </span>
                  <input
                    type="text"
                    placeholder="Contoh: Futsal, Menggambar, IPA, Pramuka..."
                    value={screening.interestNote}
                    onChange={(e) =>
                      setScreening((s) => ({ ...s, interestNote: e.target.value }))
                    }
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
                  />
                </label>
              </div>
            )}

            {submitError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                {submitError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {activeSection !== "skrining" ? (
                <button
                  type="button"
                  onClick={() => {
                    const order: SectionKey[] = [
                      "literasi_baca",
                      "numerik",
                      "soal_cerita",
                      "skrining",
                    ];
                    const nextIdx = order.indexOf(activeSection) + 1;
                    if (nextIdx < order.length) setActiveSection(order[nextIdx]);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="min-h-[46px] flex-1 rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--brand-primary-hover)]"
                >
                  Lanjut Bagian Berikutnya →
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                  className="min-h-[48px] flex-1 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting
                    ? "Mengirim Jawaban..."
                    : `Kirim Jawaban Tes (${answeredCount}/${shuffledQuestions.length} terjawab)`}
                </button>
              )}
            </div>
          </div>
        )}

        {step === "done" && receipt && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-2">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="text-lg font-extrabold text-emerald-950">
              Terima Kasih, {receipt.fullName}!
            </h2>
            <p className="text-sm text-emerald-900">
              Jawaban Tes Diagnostik Pemetaan Kelas VII (<strong>{receipt.registrationNo}</strong>) telah berhasil dikirim ke Guru BK SMP Negeri 3 Cibungbulang.
            </p>
            <p className="text-xs text-emerald-800">
              Hasil pemetaan rombel kelas akan diumumkan secara resmi oleh panitia sekolah. Kamu dapat menutup halaman ini.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
