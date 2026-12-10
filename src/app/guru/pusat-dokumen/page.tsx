import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { SmpDocumentModuleDefinition } from "@/contracts";
import { SMP_DOCUMENT_CATALOG } from "@/core/domain/smp-document-catalog";

function ModuleGrid({
  heading,
  items,
}: {
  heading: string;
  items: readonly SmpDocumentModuleDefinition[];
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
        {heading}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const href = item.dedicatedRoute ?? `/guru/dokumen/${item.slug}`;
          return (
            <Link
              key={item.slug}
              href={href}
              className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 transition-colors hover:border-[var(--brand-primary)]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold">{item.title}</span>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{item.subtitle}</p>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 font-semibold text-[var(--brand-primary)]">
                  Aktif SMP
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)]">
                  Buka Modul <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

// Halaman Pusat Dokumen RPL — 100% Aktif (28 Modul SMP)
export default function GuruPusatDokumenPage() {
  const rplItems = SMP_DOCUMENT_CATALOG.filter((m) => m.category === "rpl");
  const responsifItems = SMP_DOCUMENT_CATALOG.filter((m) => m.category === "responsif");
  const kinerjaItems = SMP_DOCUMENT_CATALOG.filter((m) => m.category === "kinerja");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Pusat Dokumen RPL &amp; Layanan SMP (28 Modul Aktif)
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Seluruh 28 modul layanan dasar, responsif (termasuk Home Visit, Konferensi Kasus, Alih
          Kasus), dan bukti kinerja PKG/Akreditasi SMP siap dipakai serta dicetak ke PDF A4/F4 &amp;
          Word (.docx).
        </p>
      </div>

      <ModuleGrid heading={`1. Rencana Pelaksanaan Layanan (${rplItems.length} Modul)`} items={rplItems} />
      <ModuleGrid heading={`2. Layanan Responsif (${responsifItems.length} Modul)`} items={responsifItems} />
      <ModuleGrid heading={`3. Instrumen Penilaian Kinerja (${kinerjaItems.length} Modul)`} items={kinerjaItems} />
    </div>
  );
}
