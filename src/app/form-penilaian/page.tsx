"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import type { EvaluationRole } from "@/contracts";

const QUESTIONS = [
  { key: "q1", label: "Guru BK bersikap ramah, terbuka, dan menjaga kerahasiaan peserta didik." },
  { key: "q2", label: "Layanan bimbingan dan konseling mudah diakses saat dibutuhkan." },
  { key: "q3", label: "Materi layanan BK bermanfaat untuk perkembangan belajar, sosial, dan karir SMP." },
  { key: "q4", label: "Respons dan tindak lanjut Guru BK terhadap permasalahan siswa berjalan cepat dan tepat." },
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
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
      if (res.ok) setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 py-8 text-slate-900">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[var(--brand-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Beranda Sekolah
        </Link>
        <div className="flex items-center gap-2">
          <img
            src="/logos/logo-kab-bogor.webp"
            alt="Logo Pemkab Bogor"
            className="h-7 w-7 object-contain"
          />
          <img
            src="/logos/logo-smpn3-cibungbulang.webp"
            alt="Logo SMPN 3 Cibungbulang"
            className="h-7 w-7 object-contain"
          />
        </div>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
          SMP Negeri 3 Cibungbulang
        </div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Angket Penilaian Layanan Bimbingan &amp; Konseling
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Umpan balik dari peserta didik, orang tua/wali, serta kepala sekolah dan guru sangat
          membantu peningkatan mutu pelayanan BK di sekolah.
        </p>

        {submitted ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center text-emerald-900">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="mt-3 text-lg font-bold">Penilaian Berhasil Dikirim</h2>
            <p className="mt-1 text-sm text-emerald-800">
              Terima kasih atas partisipasi Anda. Hasil langsung masuk ke rekap evaluasi Guru BK.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold text-slate-700">Peran Penilai</span>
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

              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Identitas / Kelas (Boleh Inisial)
                </span>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Wali Murid 8A / Guru IPA"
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
                <legend className="px-1.5 text-xs font-bold text-[var(--brand-primary)]">
                  Pernyataan {idx + 1}
                </legend>
                <p className="text-sm font-medium text-slate-900">{q.label}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  {[
                    { val: 1, text: "1 - Kurang" },
                    { val: 2, text: "2 - Cukup" },
                    { val: 3, text: "3 - Baik" },
                    { val: 4, text: "4 - Sangat Baik" },
                  ].map((opt) => (
                    <label
                      key={opt.val}
                      className={`flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border px-2 text-center font-semibold ${
                        scores[q.key] === opt.val
                          ? "border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)]"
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

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold text-slate-700">
                Saran &amp; Harapan untuk Layanan BK
              </span>
              <textarea
                rows={3}
                placeholder="Tuliskan masukan Anda..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              {submitting ? "Mengirim Penilaian..." : "Kirim Penilaian Pelayanan BK"}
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
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-600">Memuat formulir...</div>}>
      <EvaluationFormContent />
    </Suspense>
  );
}
