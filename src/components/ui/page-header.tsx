"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import {
  PageGuidePanel,
  PageGuideToggleButton,
  type PageGuideConfig,
} from "@/components/ui/page-guide";

// Header halaman konsisten untuk seluruh modul Panel Guru BK (termasuk tombol Panduan opsional)
export function PageHeader({
  title,
  description,
  backHref,
  backLabel,
  badge,
  actions,
  guide,
}: {
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  badge?: string;
  actions?: React.ReactNode;
  guide?: PageGuideConfig;
}) {
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <header className="space-y-4 border-b border-[var(--border-subtle)] pb-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          {backHref && backLabel && (
            <Link
              href={backHref}
              className="mb-1 inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] transition-colors hover:text-[var(--brand-primary-hover)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              {backLabel}
            </Link>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              {title}
            </h1>
            {badge && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {description}
            </p>
          )}
        </div>

        {(actions || guide) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
            {guide && (
              <PageGuideToggleButton
                open={guideOpen}
                onToggle={() => setGuideOpen((v) => !v)}
              />
            )}
          </div>
        )}
      </div>

      {guide && guideOpen && (
        <PageGuidePanel guide={guide} onClose={() => setGuideOpen(false)} />
      )}
    </header>
  );
}
