"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowLeft, CheckCircle2, RotateCcw } from "lucide-react";
import type { EvaluationRole } from "@/contracts";
import { StandalonePageGuide } from "@/components/ui/page-guide";
import { LoadingSkeleton } from "@/components/ui/screen-states";

const QUESTIONS = [
  {
    key: "q1",
    label: "Guru BK bersikap ramah, terbuka, dan menjaga kerahasiaan peserta didik.",
  },
  {
    key: "q2",
    label: "Layanan bimbingan dan konseling mudah diakses saat dibutuhkan.",
  },
  {
    key: "q3",
    label:
      "Materi layanan BK bermanfaat untuk perkembangan belajar, sosial, dan rencana masa depan siswa.",
  },
  {
    key: "q4",
    label:
      "Respons dan tindak lanjut Guru BK terhadap permasalahan siswa berjalan cepat dan tepat.",
  },
];

function EvaluationFormContent() {
  const params = useSearchParams();
  const initialRole = params.get("peran");
  const validRole: EvaluationRole =
    initialRole === "orang_tua" || initialRole === "kepala_guru"
      ? initialRole
      : "siswa";

  const [role, setRole] = useState<EvaluationRole>(validRole);
  const [respondentLabel, setRespondentLabel] = useState("");
  const [scores, setScores] = useState<Record<string, number>>({
    q1: 4,
    q2: 4,
    q3: 4,
    q4: 4,
  });
  const [commentText, setCommentText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/v1/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          academicYear: "2026/2027",
          respondentLabel,
          scores,
          commentText: commentText.trim() || undefined,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      if (!res.ok) {
        setSubmitError(
          "Penilaian belum berhasil dikirim. Periksa identitas Anda lalu coba kembali."
        );
        return;
      }
      setSubmitted(true);
    } catch {
      setSubmitError(
        "Koneksi terputus saat mengirim penilaian. Periksa jaringan internet lalu ulangi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setRespondentLabel("");
    setCommentText("");
    setScores({ q1: 4, q2: 4, q3: 4, q4: 4 });
    setSubmitted(false);
  }

  return (
    <div className="mx-auto min-h-screen max-w-2xl space-y-4 px-4 py-8 text-slate-900">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[var(--brand-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Beranda Sekolah
        </Link>
        <div className="flex items-center gap-2">
          <img
            src="/logos/logo-kab-bogor.webp"
            alt="Logo Pemerintah Kabupaten Bogor"
            className="h-8 w-8 object-contain"
          />
          <img
            src="/logos/logo-smpn3-cibungbulang.webp"
            alt="Logo SMP Negeri 3 Cibungbulang"
            className="h-8 w-8 object-contain"
          />
        </div>
      </div>

      <StandalonePageGuide
        label="Cara Pengisian"
        guide={{
          title: "Langkah Mengisi Angket Kepuasan Layanan BK",
          steps: [
            "Pilih peran Anda sebagai Siswa, Orang Tua/Wali, atau Kepala Sekolah/Guru.",
            "Isi nama atau identitas singkat kelas/jabatan pada kolom responden.",
            "Pilih nilai 1 (Kurang) sampai 4 (Sangat Baik) pada tiap pernyataan, lalu kirim.",
          ],
          note: "Masukan Anda langsung direkap oleh Guru BK untuk peningkatan mutu pendampingan siswa.",
        }}
      />

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
          SMP Negeri 3 Cibungbulang
        </div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
          Angket Penilaian Layanan Bimbingan &amp; Konseling
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Umpan balik dari peserta didik, orang tua/wali, serta kepala sekolah dan guru sangat
          membantu peningkatan mutu pelayanan BK di sekolah.
        </p>

        {submitted ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center text-emerald-950">
            <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold">Penilaian Berhasil Dikirim</h2>
            <p className="mt-1 text-sm text-emerald-800">
              Terima kasih atas partisipasi Anda. Hasil langsung masuk ke rekap evaluasi Ibu Nika
              Musrifah, S.Pd.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Isi Angket Lain
              </button>
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
              >
                {submitError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-800">Peran Penilai</span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as EvaluationRole)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
                >
                  <option value="siswa">Peserta Didik SMP</option>
                  <option value="orang_tua">Orang Tua / Wali Murid</option>
                  <option value="kepala_guru">Kepala Sekolah / Guru Mapel</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold text-slate-800">Identitas / Kelas</span>
                <input
                  type="text"
                  required
                  placeholder="Wali Murid 8A / Guru IPA"
                  value={respondentLabel}
                  onChange={(e) => setRespondentLabel(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
                />
              </label>
            </div>

            {QUESTIONS.map((q, idx) => (
              <fieldset
                key={q.key}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <legend className="px-2 text-xs font-bold text-[var(--brand-primary)]">
                  Pernyataan {idx + 1}
                </legend>
                <p className="text-sm font-medium leading-relaxed text-slate-900">
                  {q.label}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2.5 text-sm sm:grid-cols-4">
                  {[
                    { val: 1, text: "1 • Kurang" },
                    { val: 2, text: "2 • Cukup" },
                    { val: 3, text: "3 • Baik" },
                    { val: 4, text: "4 • Sangat Baik" },
                  ].map((opt) => (
                    <label
                      key={opt.val}
                      className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-2.5 text-center text-xs font-semibold sm:text-sm ${
                        scores[q.key] === opt.val
                          ? "border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)] shadow-2xs"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.key}
                        className="sr-only"
                        checked={scores[q.key] === opt.val}
                        onChange={() => setScores((p) => ({ ...p, [q.key]: opt.val }))}
                      />
                      {opt.text}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-800">
                Saran &amp; Harapan (Opsional)
              </span>
              <textarea
                rows={3}
                placeholder="Layanan konseling sudah responsif dan sangat membantu"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              {submitting ? "Mengirim Penilaian..." : "Kirim Penilaian"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

// Halaman publik multi-peran dengan Suspense boundary untuk useSearchParams
export default function FormPenilaianPublicPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-10">
          <LoadingSkeleton rows={3} />
        </div>
      }
    >
      <EvaluationFormContent />
    </Suspense>
  );
}
