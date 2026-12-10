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
    <div className="mx-auto min-h-screen max-w-2xl px-4 py-8">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Beranda
      </Link>

      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">Angket Penilaian Layanan BK SMP</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Umpan balik dari peserta didik, orang tua/wali, serta kepala sekolah dan guru sangat
          membantu peningkatan kualitas layanan BK.
        </p>

        {submitted ? (
          <div className="mt-6 rounded-2xl border border-teal-300 bg-teal-50 p-6 text-center text-teal-900">
            <CheckCircle2 className="mx-auto h-10 w-10 text-teal-700" />
            <h2 className="mt-3 text-lg font-bold">Penilaian Berhasil Dikirim</h2>
            <p className="mt-1 text-sm">
              Terima kasih atas partisipasi Anda. Hasil langsung masuk ke rekap evaluasi Guru BK.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold">Peran Penilai</span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as EvaluationRole)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
                >
                  <option value="siswa">Peserta Didik SMP</option>
                  <option value="orang_tua">Orang Tua / Wali Murid</option>
                  <option value="kepala_guru">Kepala Sekolah / Guru Mapel</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold">Identitas / Kelas (Boleh Inisial)</span>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Wali Murid VIII-A / Guru IPA"
                  value={respondentLabel}
                  onChange={(e) => setRespondentLabel(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-sm"
                />
              </label>
            </div>

            {QUESTIONS.map((q, idx) => (
              <fieldset
                key={q.key}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-4"
              >
                <legend className="px-1 text-xs font-bold text-[var(--brand-primary)]">
                  Pernyataan {idx + 1}
                </legend>
                <p className="text-sm font-medium">{q.label}</p>
                <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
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
                          ? "border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--surface-card)]"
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
              <span className="font-semibold">Saran &amp; Harapan untuk Layanan BK</span>
              <textarea
                rows={3}
                placeholder="Tuliskan masukan Anda..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3 text-sm"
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
    <Suspense fallback={<div className="p-8 text-center text-sm">Memuat formulir...</div>}>
      <EvaluationFormContent />
    </Suspense>
  );
}
