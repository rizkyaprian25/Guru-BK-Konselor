"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, HelpCircle, Lightbulb, X } from "lucide-react";

export interface PageGuideConfig {
  title?: string;
  steps: string[];
  note?: string;
}

// Tombol bantu konsisten (WCAG 2.2 Consistent Help) — tertutup secara bawaan agar ruang kerja tetap bersih
export function PageGuideToggleButton({
  open,
  onToggle,
  label = "Panduan",
}: {
  open: boolean;
  onToggle: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
        open
          ? "border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)]"
          : "border-[var(--border-subtle)] bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
      }`}
    >
      <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      {open ? (
        <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}

// Panel langkah penggunaan singkat yang tampil halus di bawah header saat dibuka
export function PageGuidePanel({
  guide,
  onClose,
}: {
  guide: PageGuideConfig;
  onClose: () => void;
}) {
  return (
    <section
      aria-label={guide.title || "Panduan penggunaan halaman"}
      className="animate-fade-slide rounded-2xl border border-blue-200 bg-blue-50/75 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-white">
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-bold text-slate-900">
            {guide.title || "Langkah Penggunaan Fitur"}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panduan"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-blue-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <ol className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {guide.steps.map((step, idx) => (
          <li
            key={idx}
            className="flex items-start gap-2.5 rounded-xl border border-blue-100 bg-white/90 p-3 text-sm leading-relaxed text-slate-700"
          >
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-[var(--brand-primary)] tabular-nums">
              {idx + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      {guide.note && (
        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          <strong className="font-semibold text-slate-800">Tips:</strong> {guide.note}
        </p>
      )}
    </section>
  );
}

// Komponen mandiri untuk halaman publik tanpa PageHeader (misalnya Portal Siswa & Angket Penilaian)
export function StandalonePageGuide({
  guide,
  label = "Cara Pengisian",
}: {
  guide: PageGuideConfig;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <PageGuideToggleButton
          open={open}
          onToggle={() => setOpen((v) => !v)}
          label={label}
        />
      </div>
      {open && <PageGuidePanel guide={guide} onClose={() => setOpen(false)} />}
    </div>
  );
}
