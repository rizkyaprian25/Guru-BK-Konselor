"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Compass,
  Gamepad2,
  LogOut,
  Network,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import type {
  ImuPdItem,
  LikertScore,
  NetriStudent,
  SupportAssessmentResult,
  SupportInstrumentType,
  SupportQuestionItem,
  VerifiedStudentSession,
} from "@/contracts";
import {
  enqueueOfflineMutation,
  loadOfflineDraft,
  saveOfflineDraft,
} from "@/core/offline/idb-queue";
import { OfflineStatusBanner } from "@/components/ui/screen-states";
import { StandalonePageGuide } from "@/components/ui/page-guide";

type PortalTab = "imupd" | "support" | "sosiometri" | "konseling" | "minigames";

const LIKERT_OPTIONS: Array<{ value: LikertScore; label: string }> = [
  { value: 1, label: "Sangat Tidak Setuju" },
  { value: 2, label: "Tidak Setuju" },
  { value: 3, label: "Setuju" },
  { value: 4, label: "Sangat Setuju" },
];

const SUPPORT_SCALE = [
  { value: 1, label: "Tidak Sesuai" },
  { value: 2, label: "Kurang Sesuai" },
  { value: 3, label: "Sesuai" },
  { value: 4, label: "Sangat Sesuai" },
];

interface MinigameWord {
  word: string;
  clue: string;
  level: "Mudah" | "Sedang" | "Sulit";
}

const SMP_BK_WORDS: MinigameWord[] = [
  { word: "EMPATI", clue: "Kemampuan memahami perasaan teman sekelas", level: "Mudah" },
  { word: "JUJUR", clue: "Berkata dan bertindak apa adanya tanpa berbohong", level: "Mudah" },
  { word: "DISIPLIN", clue: "Patuh pada tata tertib dan jadwal belajar", level: "Mudah" },
  { word: "ASERTIF", clue: "Berani menolak ajakan negatif dengan sopan", level: "Sedang" },
  { word: "TOLERANSI", clue: "Menghargai perbedaan latar belakang teman", level: "Sedang" },
  { word: "KONSELING", clue: "Layanan curhat dan pendampingan bersama Guru BK", level: "Sedang" },
  { word: "RESILIENSI", clue: "Kemampuan bangkit kembali dari kegagalan belajar", level: "Sulit" },
  { word: "INTEGRITAS", clue: "Keselarasan antara ucapan dan perbuatan baik", level: "Sulit" },
  { word: "KOLABORASI", clue: "Bekerja sama saling mendukung dalam kelompok", level: "Sulit" },
];

function scrambleWord(word: string): string {
  const arr = word.split("");
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (i * 7 + 3) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  const joined = arr.join("");
  return joined === word ? arr.reverse().join("") : joined;
}

// Portal Siswa SMP: IMU-PD, Tes RIASEC/VAK/MI/Kepribadian, Sosiometri, Konseling, & Minigames Offline
export default function AksesSiswaPage() {
  const [classes, setClasses] = useState<Array<{ id: string; name: string; gradeLevel: string }>>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [nisn, setNisn] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [session, setSession] = useState<VerifiedStudentSession | null>(null);
  const [dataMode, setDataMode] = useState<"mock" | "supabase" | null>(null);

  const [activeTab, setActiveTab] = useState<PortalTab>("imupd");
  const [items, setItems] = useState<ImuPdItem[]>([]);
  const [activeInstrumentId, setActiveInstrumentId] = useState<string>(
    "33333333-3333-4333-8333-333333333707"
  );
  const [answers, setAnswers] = useState<Record<string, LikertScore>>({});
  const [freeTextConcern, setFreeTextConcern] = useState("");
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // State Instrumen Pendukung SMP
  const [supportType, setSupportType] = useState<SupportInstrumentType>("riasec");
  const [supportBank, setSupportBank] = useState<Record<SupportInstrumentType, SupportQuestionItem[]>>({
    riasec: [],
    vak: [],
    multiple_intelligence: [],
    personality: [],
  });
  const [supportAnswers, setSupportAnswers] = useState<Record<string, number>>({});
  const [supportResult, setSupportResult] = useState<SupportAssessmentResult | null>(null);

  // State Sosiometri Kelas
  const [classmates, setClassmates] = useState<NetriStudent[]>([]);
  const [positivePeerId, setPositivePeerId] = useState("");
  const [negativePeerId, setNegativePeerId] = useState("");
  const [positiveReason, setPositiveReason] = useState("");

  // State Ajukan Jadwal Konseling
  const [reqDatetime, setReqDatetime] = useState("2026-08-28T09:00");
  const [serviceKind, setServiceKind] = useState<
    "konseling_individu" | "konseling_kelompok" | "konsultasi" | "lainnya"
  >("konseling_individu");
  const [location, setLocation] = useState("Ruang BK");
  const [studentNote, setStudentNote] = useState("");

  // State BK Minigames Offline
  const [gameLevel, setGameLevel] = useState<"Mudah" | "Sedang" | "Sulit">("Mudah");
  const [gameIndex, setGameIndex] = useState(0);
  const [guessInput, setGuessInput] = useState("");
  const [gameScore, setGameScore] = useState(0);
  const [gameFeedback, setGameFeedback] = useState<string | null>(null);
  const [completedServices, setCompletedServices] = useState<
    Partial<Record<"imupd" | "support" | "sosiometri" | "konseling", boolean>>
  >({});

  // Muat daftar 22 kelas SMPN 3 Cibungbulang dan pulihkan sesi siswa bila cookie masih aktif
  useEffect(() => {
    fetch("/api/v1/siswa/classes")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data?.classes)) {
          setClasses(json.data.classes);
          if (json.data.classes.length > 0) {
            setSelectedClassId(json.data.classes[0].id);
          }
        }
      })
      .catch(() => {});

    fetch("/api/v1/auth/me")
      .then((res) => res.json())
      .then((json) => {
        if (json.success) {
          setDataMode(json.data.dataMode);
          if (json.data?.siswaSession) {
            setSession(json.data.siswaSession);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!session) return;

    Promise.all([
      fetch("/api/v1/assessments/imupd").then((r) => r.json()),
      fetch("/api/v1/assessments/support").then((r) => r.json()),
      fetch(`/api/v1/netri/students?classId=${encodeURIComponent(session.classId)}&limit=50`).then(
        (r) => r.json()
      ),
    ])
      .then(([imuJson, suppJson, stuJson]) => {
        if (imuJson.success) {
          setItems(imuJson.data.items);
          if (imuJson.data.instrumentId) {
            setActiveInstrumentId(imuJson.data.instrumentId);
          }
        }
        if (suppJson.success) setSupportBank(suppJson.data.items);
        if (stuJson.success) {
          const peers = (stuJson.data.items as NetriStudent[]).filter(
            (s) => s.id !== session.studentId
          );
          setClassmates(peers);
          if (peers.length > 0) setPositivePeerId(peers[0].id);
        }
      })
      .catch(() => {});

    loadOfflineDraft<{ answers?: Record<string, LikertScore>; freeTextConcern?: string }>(
      `siswa_imupd_draft_${session.studentId}`
    )
      .then((draft) => {
        if (draft?.answers) setAnswers(draft.answers);
        if (draft?.freeTextConcern) setFreeTextConcern(draft.freeTextConcern);
      })
      .catch(() => {});
  }, [session]);

  useEffect(() => {
    if (!session) return;
    void saveOfflineDraft(`siswa_imupd_draft_${session.studentId}`, {
      answers,
      freeTextConcern,
    }).catch(() => {});
  }, [session, answers, freeTextConcern]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setVerifying(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/v1/siswa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId: selectedClassId, nisn }),
      });
      const json = await res.json();
      if (!json.success) {
        setAuthError(json.error?.message ?? "Verifikasi gagal.");
        return;
      }
      setSession(json.data.session);
    } catch {
      setAuthError("Tidak dapat terhubung ke server verifikasi.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleSubmitImuPd(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setSubmitMessage(null);

    const payload = {
      studentId: session.studentId,
      classId: session.classId,
      instrumentId: activeInstrumentId,
      academicYear: "2026/2027",
      answers,
      freeTextConcern: freeTextConcern.trim() || undefined,
      idempotencyKey: crypto.randomUUID(),
    };

    try {
      const res = await fetch("/api/v1/assessments/imupd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Gagal mengirim jawaban.");
      setCompletedServices((prev) => ({ ...prev, imupd: true }));
      setSubmitMessage("Terima kasih! Jawaban kuesioner IMU-PD berhasil dikirim ke Guru BK.");
      await saveOfflineDraft(`siswa_imupd_draft_${session.studentId}`, {}).catch(() => {});
    } catch {
      await enqueueOfflineMutation({
        idempotencyKey: payload.idempotencyKey,
        endpoint: "/api/v1/assessments/imupd",
        method: "POST",
        payload,
      });
      setCompletedServices((prev) => ({ ...prev, imupd: true }));
      setSubmitMessage(
        "Sedang offline: Jawaban tersimpan aman di perangkat dan akan terkirim otomatis saat tersambung."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitSupport(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setSubmitMessage(null);
    setSupportResult(null);

    const payload = {
      studentId: session.studentId,
      classId: session.classId,
      instrumentType: supportType,
      academicYear: "2026/2027",
      answers: supportAnswers,
      idempotencyKey: crypto.randomUUID(),
    };

    try {
      const res = await fetch("/api/v1/assessments/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error("Gagal mengirim tes.");
      setSupportResult(json.data.result);
      setCompletedServices((prev) => ({ ...prev, support: true }));
      setSubmitMessage("Hasil tes kamu sudah tersimpan dan langsung terlihat di dasbor Guru BK!");
    } catch {
      await enqueueOfflineMutation({
        idempotencyKey: payload.idempotencyKey,
        endpoint: "/api/v1/assessments/support",
        method: "POST",
        payload,
      });
      setCompletedServices((prev) => ({ ...prev, support: true }));
      setSubmitMessage("Sedang offline: Jawaban tes disimpan lokal dan akan dikirim otomatis saat online.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitSociometry(e: React.FormEvent) {
    e.preventDefault();
    if (!session || !positivePeerId) return;
    setSubmitting(true);
    setSubmitMessage(null);

    try {
      const res = await fetch("/api/v1/sociometry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: session.studentId,
          classId: session.classId,
          academicYear: "2026/2027",
          positivePeerIds: [positivePeerId],
          negativePeerIds: negativePeerId ? [negativePeerId] : [],
          positiveReason: positiveReason.trim() || undefined,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      if (!res.ok) throw new Error("Gagal mengirim sosiometri.");
      setPositiveReason("");
      setCompletedServices((prev) => ({ ...prev, sosiometri: true }));
      setSubmitMessage("Pilihan sosiometri kamu berhasil dikirim secara rahasia ke Guru BK.");
    } catch {
      setSubmitMessage("Gagal mengirim sosiometri. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitCounseling(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setSubmitMessage(null);

    const payload = {
      studentId: session.studentId,
      classId: session.classId,
      requestedDatetime: new Date(reqDatetime).toISOString(),
      serviceKind,
      location,
      studentNote,
      idempotencyKey: crypto.randomUUID(),
    };

    try {
      const res = await fetch("/api/v1/counseling/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Gagal mengajukan jadwal.");
      setStudentNote("");
      setCompletedServices((prev) => ({ ...prev, konseling: true }));
      setSubmitMessage("Ajuan jadwal konseling terkirim! Silakan tunggu konfirmasi Guru BK.");
    } catch {
      await enqueueOfflineMutation({
        idempotencyKey: payload.idempotencyKey,
        endpoint: "/api/v1/counseling/requests",
        method: "POST",
        payload,
      });
      setSubmitMessage("Sedang offline: Ajuan jadwal disimpan lokal dan akan dikirim saat online.");
    } finally {
      setSubmitting(false);
    }
  }

  const levelWords = SMP_BK_WORDS.filter((w) => w.level === gameLevel);
  const currentWord = levelWords[gameIndex % levelWords.length];
  const scrambledLetters = useMemo(
    () => scrambleWord(currentWord.word).split(""),
    [currentWord.word]
  );

  function handleSkipWord() {
    setGuessInput("");
    setGameFeedback(`Kata dilewati. Jawaban sebelumnya: ${currentWord.word}.`);
    setGameIndex((i) => i + 1);
  }

  function handleCheckWord(e: React.FormEvent) {
    e.preventDefault();
    if (guessInput.trim().toUpperCase() === currentWord.word) {
      setGameScore((s) => s + 10);
      setGameFeedback(`Benar! Kata tersebut adalah ${currentWord.word} (+10 poin).`);
      setGuessInput("");
      setGameIndex((i) => i + 1);
    } else {
      setGameFeedback("Belum tepat, coba periksa kembali huruf-hurufnya!");
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 py-6 text-slate-900">
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[var(--brand-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Beranda Sekolah
        </Link>
        <div className="flex items-center gap-2">
          <img
            src="/logos/logo-smpn3-cibungbulang.webp"
            alt="Logo SMPN 3 Cibungbulang"
            className="h-6 w-6 object-contain"
          />
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Kerahasiaan Terjaga
          </span>
        </div>
      </div>

      <div className="mb-4">
        <StandalonePageGuide
          label="Cara Pengisian"
          guide={{
            title: "Panduan Layanan Portal Siswa",
            steps: [
              "Pilih kelas Anda lalu masukkan Nomor Induk Siswa (NIS) untuk membuka menu layanan.",
              "Isi Kuesioner IMU-PD secara jujur — jawaban hanya dibaca oleh Guru BK untuk membantu kebutuhan belajar Anda.",
              "Gunakan tab Tes Minat & Gaya Belajar, Sosiometri, atau Ajukan Konseling kapan saja sesuai arahan Ibu Nika.",
            ],
            note: "Jika sinyal lemah, isian IMU-PD tersimpan sementara di perangkat sebelum dikirim.",
          }}
        />
      </div>

      <OfflineStatusBanner />

      {!session ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
            SMP Negeri 3 Cibungbulang
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Portal Layanan Siswa
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Pilih kelas Anda dan masukkan NIS untuk mengisi angket kebutuhan siswa, tes
            minat bakat SMA/SMK, sosiometri kelas, atau mengajukan konseling dengan Ibu Nika.
          </p>

          {dataMode === "mock" && (
            <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-600">
              <strong>Mode Uji Lokal:</strong> Kelas VII-A • NIS{" "}
              <span className="font-semibold text-[var(--brand-primary)]">26001</span> (Aulia Pratama)
            </div>
          )}

          {authError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
              {authError}
            </div>
          )}

          <form onSubmit={handleVerify} className="mt-5 space-y-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-800">Kelas / Rombongan Belajar</span>
              <select
                required
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="min-h-[46px] rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
              >
                {classes.length === 0 ? (
                  <option value="">Memuat daftar kelas...</option>
                ) : (
                  classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      Kelas {cls.name} (Tingkat {cls.gradeLevel})
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-800">Nomor Induk Siswa (NIS)</span>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="Contoh: 262707001"
                value={nisn}
                onChange={(e) => setNisn(e.target.value)}
                className="min-h-[46px] rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
              />
            </label>

            <button
              type="submit"
              disabled={verifying || !selectedClassId}
              className="min-h-[48px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              {verifying ? "Memverifikasi Data..." : "Masuk Portal Siswa"}
            </button>
          </form>
        </section>
      ) : (
        <div className="space-y-5">
          <header className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-base font-bold text-slate-900">{session.fullName}</div>
                <div className="text-sm text-[var(--text-secondary)]">
                  Kelas {session.className} • NIS {session.nisnMasked}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void fetch("/api/v1/auth/logout", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ scope: "siswa" }),
                  }).catch(() => {});
                  setSession(null);
                  setSubmitMessage(null);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
              {(
                [
                  { id: "imupd", label: "IMU-PD" },
                  { id: "support", label: "Tes Minat" },
                  { id: "sosiometri", label: "Sosiometri" },
                  { id: "konseling", label: "Konseling" },
                ] as const
              ).map((svc) => (
                <span
                  key={svc.id}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    completedServices[svc.id]
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {completedServices[svc.id] ? "✓" : "•"} {svc.label}:{" "}
                  {completedServices[svc.id] ? "Terkirim" : "Belum"}
                </span>
              ))}
            </div>
          </header>

          {/* Menu Tab Portal Siswa */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              { key: "imupd", label: "Kuisioner IMU-PD", icon: ClipboardList },
              { key: "support", label: "Minat & Gaya Belajar", icon: Compass },
              { key: "sosiometri", label: "Sosiometri Kelas", icon: Network },
              { key: "konseling", label: "Ajukan Konseling", icon: CalendarClock },
              { key: "minigames", label: "BK Minigames", icon: Gamepad2 },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.key as PortalTab);
                    setSubmitMessage(null);
                  }}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold ${
                    activeTab === tab.key
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--surface-card)] text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {submitMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-900">
              {submitMessage.includes("offline") ? (
                <WifiOff className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{submitMessage}</span>
            </div>
          )}

          {activeTab === "imupd" && (
            <form onSubmit={handleSubmitImuPd} className="space-y-4">
              {items.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-[var(--brand-primary)]">
                      Angket 10 Tugas Perkembangan • Kelas {session.gradeLevel}
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--brand-primary)]">
                      {Object.keys(answers).length} / {items.length} Pernyataan
                    </span>
                  </div>
                  <p className="mb-2.5 text-xs text-slate-600">
                    Pilih <strong>Ya</strong> jika kamu mengalami atau membutuhkan materi ini, atau{" "}
                    <strong>Tidak</strong> jika tidak. Jawabanmu dirahasiakan dan dipakai Guru BK menyusun layanan 1 tahun.
                  </p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((Object.keys(answers).length / items.length) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {items.map((it) => {
                const yesSelected = answers[String(it.itemNumber)] === 4 || answers[String(it.itemNumber)] === 3;
                const noSelected = answers[String(it.itemNumber)] === 1 || answers[String(it.itemNumber)] === 2;
                return (
                  <fieldset
                    key={it.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
                  >
                    <legend className="px-1 text-xs font-bold uppercase text-[var(--brand-primary)]">
                      No. {it.itemNumber} • Bidang {it.domain}
                      {it.aspekPerkembangan ? ` • ${it.aspekPerkembangan}` : ""}
                    </legend>
                    <p className="mt-1 text-sm font-medium text-slate-900">{it.statementText}</p>
                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <label
                        className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                          yesSelected
                            ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                            : "border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-slate-700 hover:border-blue-300"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${it.itemNumber}`}
                          required
                          className="sr-only"
                          checked={yesSelected}
                          onChange={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [String(it.itemNumber)]: 4,
                            }))
                          }
                        />
                        <span>Ya, Membutuhkan</span>
                      </label>
                      <label
                        className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                          noSelected
                            ? "border-slate-700 bg-slate-700 text-white"
                            : "border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-slate-700 hover:border-slate-400"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${it.itemNumber}`}
                          required
                          className="sr-only"
                          checked={noSelected}
                          onChange={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [String(it.itemNumber)]: 1,
                            }))
                          }
                        />
                        <span>Tidak</span>
                      </label>
                    </div>
                  </fieldset>
                );
              })}

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold">Ceritakan Masalah Lain (Rahasia untuk Guru BK)</span>
                  <textarea
                    rows={3}
                    placeholder="Tuliskan hal lain yang ingin disampaikan kepada Guru BK..."
                    value={freeTextConcern}
                    onChange={(e) => setFreeTextConcern(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3 text-sm"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                {submitting ? "Mengirim Jawaban..." : "Kirim Jawaban IMU-PD"}
              </button>
            </form>
          )}

          {activeTab === "support" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold">Jenis Tes Pemetaan SMP</span>
                  <select
                    value={supportType}
                    onChange={(e) => {
                      setSupportType(e.target.value as SupportInstrumentType);
                      setSupportAnswers({});
                      setSupportResult(null);
                    }}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
                  >
                    <option value="riasec">Minat &amp; Bakat (RIASEC — Arah SMA/SMK/MA)</option>
                    <option value="vak">Gaya Belajar (Visual / Auditori / Kinestetik)</option>
                    <option value="multiple_intelligence">Kecerdasan Majemuk (Rekomendasi Ekskul)</option>
                    <option value="personality">Tipe Kepribadian Remaja SMP</option>
                  </select>
                </label>
              </div>

              {supportResult && (
                <div className="rounded-2xl border border-[var(--brand-primary)] bg-[var(--brand-soft)]/50 p-4 text-sm">
                  <div className="text-xs font-bold uppercase text-[var(--brand-primary)]">
                    Hasil Pemetaan Kamu
                  </div>
                  <div className="mt-1 text-base font-bold">{supportResult.dominantLabel}</div>
                  <p className="mt-2 text-xs leading-relaxed">{supportResult.smpRecommendation}</p>
                </div>
              )}

              <form onSubmit={handleSubmitSupport} className="space-y-3">
                {supportBank[supportType].map((q) => (
                  <fieldset
                    key={q.itemNumber}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
                  >
                    <p className="text-sm font-medium">
                      {q.itemNumber}. {q.statementText}
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {SUPPORT_SCALE.map((opt) => {
                        const checked = supportAnswers[String(q.itemNumber)] === opt.value;
                        return (
                          <label
                            key={opt.value}
                            className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-2.5 text-center text-sm font-medium ${
                              checked
                                ? "border-[var(--brand-primary)] bg-[var(--brand-soft)] font-semibold text-[var(--brand-primary)]"
                                : "border-[var(--border-subtle)] bg-[var(--surface-canvas)]"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`supp-${q.itemNumber}`}
                              required
                              className="sr-only"
                              checked={checked}
                              onChange={() =>
                                setSupportAnswers((prev) => ({
                                  ...prev,
                                  [String(q.itemNumber)]: opt.value,
                                }))
                              }
                            />
                            {opt.label}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[48px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-3 text-sm font-semibold text-white"
                >
                  {submitting ? "Menghitung Hasil..." : "Kirim & Lihat Hasil Tes"}
                </button>
              </form>
            </div>
          )}

          {activeTab === "sosiometri" && (
            <form
              onSubmit={handleSubmitSociometry}
              className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
            >
              <div>
                <h2 className="text-base font-bold">Sosiometri Kelas {session.className}</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Pilihan kamu dijaga kerahasiaannya oleh Guru BK untuk membentuk kelompok belajar
                  yang nyaman.
                </p>
              </div>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">
                  Teman sekelas yang paling nyaman diajak belajar/bekerja sama:
                </span>
                <select
                  required
                  value={positivePeerId}
                  onChange={(e) => setPositivePeerId(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
                >
                  {classmates.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">Alasan memilih teman tersebut:</span>
                <input
                  type="text"
                  placeholder="Contoh: Kompak dan saling membantu saat diskusi"
                  value={positiveReason}
                  onChange={(e) => setPositiveReason(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">
                  Teman yang saat ini ingin dihindari (opsional):
                </span>
                <select
                  value={negativePeerId}
                  onChange={(e) => setNegativePeerId(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
                >
                  <option value="">-- Tidak Ada --</option>
                  {classmates
                    .filter((m) => m.id !== positivePeerId)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                      </option>
                    ))}
                </select>
              </label>

              <button
                type="submit"
                disabled={submitting || classmates.length === 0}
                className="min-h-[48px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Kirim Pilihan Sosiometri
              </button>
            </form>
          )}

          {activeTab === "konseling" && (
            <form
              onSubmit={handleSubmitCounseling}
              className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
            >
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">Tanggal &amp; Jam yang Diinginkan</span>
                <input
                  type="datetime-local"
                  required
                  value={reqDatetime}
                  onChange={(e) => setReqDatetime(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold">Jenis Layanan</span>
                  <select
                    value={serviceKind}
                    onChange={(e) =>
                      setServiceKind(
                        e.target.value as
                          | "konseling_individu"
                          | "konseling_kelompok"
                          | "konsultasi"
                          | "lainnya"
                      )
                    }
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
                  >
                    <option value="konseling_individu">Konseling Individu</option>
                    <option value="konseling_kelompok">Konseling Kelompok</option>
                    <option value="konsultasi">Konsultasi</option>
                    <option value="lainnya">Lainnya</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-semibold">Tempat Pertemuan</span>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">Hal yang Ingin Dibahas</span>
                <textarea
                  rows={4}
                  required
                  minLength={3}
                  placeholder="Tuliskan singkat keperluan konseling agar Guru BK dapat menyiapkan waktu..."
                  value={studentNote}
                  onChange={(e) => setStudentNote(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3 text-sm"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                {submitting ? "Mengirim Ajuan..." : "Ajukan Jadwal Konseling"}
              </button>
            </form>
          )}

          {activeTab === "minigames" && (
            <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">BK Minigames: Susun Kata Karakter SMP</h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Permainan edukasi ringan untuk mengenal nilai karakter positif siswa.
                  </p>
                </div>
                <span className="rounded-full bg-[var(--brand-soft)] px-3.5 py-1.5 text-xs font-bold text-[var(--brand-primary)] tabular-nums">
                  Skor: {gameScore}
                </span>
              </div>

              <div className="flex gap-2">
                {(["Mudah", "Sedang", "Sulit"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setGameLevel(lvl);
                      setGameIndex(0);
                      setGameFeedback(null);
                    }}
                    className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold ${
                      gameLevel === lvl
                        ? "bg-[var(--brand-primary)] text-white"
                        : "border border-[var(--border-subtle)] bg-[var(--surface-canvas)]"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-[var(--surface-canvas)] p-4 text-center">
                <div className="text-sm text-[var(--text-secondary)]">
                  Petunjuk: <strong>{currentWord.clue}</strong>
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {scrambledLetters.map((ch, idx) => (
                    <span
                      key={idx}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-base font-extrabold"
                    >
                      {ch}
                    </span>
                  ))}
                </div>
              </div>

              {gameFeedback && (
                <div className="rounded-xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm font-semibold">
                  {gameFeedback}
                </div>
              )}

              <form onSubmit={handleCheckWord} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  required
                  placeholder="Contoh: EMPATI"
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value)}
                  className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 text-sm uppercase"
                />
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-semibold text-white"
                >
                  Cek Jawaban
                </button>
                <button
                  type="button"
                  onClick={handleSkipWord}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Lewati Kata
                </button>
              </form>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
