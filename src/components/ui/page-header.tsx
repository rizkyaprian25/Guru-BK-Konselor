import Link from "next/link";
import { ChevronLeft } from "lucide-react";

// Header halaman konsisten untuk seluruh modul Panel Guru BK
export function PageHeader({
  title,
  description,
  backHref,
  backLabel,
  badge,
  actions,
}: {
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  badge?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        {backHref && backLabel && (
          <Link
            href={backHref}
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] transition-colors hover:text-[var(--brand-primary-hover)]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {backLabel}
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {title}
          </h1>
          {badge && (
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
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

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
