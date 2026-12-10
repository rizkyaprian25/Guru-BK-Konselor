"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Award, FileSpreadsheet, FolderHeart, Search } from "lucide-react";
import type { ServiceDocumentCategory, SmpDocumentModuleDefinition } from "@/contracts";
import { SMP_DOCUMENT_CATALOG } from "@/core/domain/smp-document-catalog";
import { PageHeader } from "@/components/ui/page-header";

const CATEGORY_LABEL: Record<ServiceDocumentCategory, string> = {
  rpl: "Rencana Layanan (RPL)",
  responsif: "Layanan Responsif & Administrasi",
  kinerja: "Supervisi & Penilaian Kinerja",
};

const CATEGORY_BADGE_STYLE: Record<ServiceDocumentCategory, string> = {
  rpl: "border-blue-200 bg-blue-50 text-blue-800",
  responsif: "border-slate-200 bg-slate-100 text-slate-700",
  kinerja: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

function CategoryIcon({ category }: { category: ServiceDocumentCategory }) {
  if (category === "rpl") return <FileSpreadsheet className="h-4 w-4 text-[var(--brand-primary)]" />;
  if (category === "kinerja") return <Award className="h-4 w-4 text-emerald-700" />;
  return <FolderHeart className="h-4 w-4 text-slate-600" />;
}

// Halaman Pusat Dokumen RPL — 28 Modul Resmi BK SMP dengan Filter & Pencarian Cepat
export default function GuruPusatDokumenPage() {
  const [activeCategory, setActiveCategory] = useState<"all" | ServiceDocumentCategory>("all");
  const [query, setQuery] = useState("");

  const filtered = SMP_DOCUMENT_CATALOG.filter((item) => {
    if (activeCategory !== "all" && item.category !== activeCategory) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q)
    );
  });

  const renderGroup = (cat: ServiceDocumentCategory, list: SmpDocumentModuleDefinition[]) => {
    if (list.length === 0) return null;
    return (
      <section key={cat} className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {CATEGORY_LABEL[cat]} ({list.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((item) => {
            const href = item.dedicatedRoute ?? `/guru/dokumen/${item.slug}`;
            return (
              <Link
                key={item.slug}
                href={href}
                className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 hover:border-[var(--brand-primary)] hover:shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50">
                      <CategoryIcon category={item.category} />
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${CATEGORY_BADGE_STYLE[item.category]}`}
                    >
                      {item.category}
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-base font-bold text-slate-900 group-hover:text-[var(--brand-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {item.subtitle}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-end border-t border-slate-100 pt-3 text-sm font-semibold text-[var(--brand-primary)]">
                  Buka Dokumen
                  <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    );
  };

  const categories: ServiceDocumentCategory[] = ["rpl", "responsif", "kinerja"];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pusat Dokumen & Administrasi BK (28 Modul)"
        description="Template rencana layanan, laporan konseling/kunjungan rumah, pembinaan non-poin, hingga bukti kinerja dan akreditasi SMP ber-kop resmi."
        badge="28 Modul Aktif"
        guide={{
          title: "Cara Memakai Pusat Dokumen",
          steps: [
            "Filter berdasarkan kategori RPL, Layanan Responsif, atau Kinerja, lalu ketik nama dokumen yang dicari.",
            "Klik Buka Dokumen pada salah satu kartu untuk mengisi berita acara atau menyusun laporan baru.",
            "Setiap formulir otomatis tersusun ke pratinjau kop surat dua logo yang siap cetak PDF atau Word.",
          ],
        }}
      />

      {/* Filter Tab & Pencarian */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          {[
            { key: "all", label: `Semua (${SMP_DOCUMENT_CATALOG.length})` },
            { key: "rpl", label: "RPL (6)" },
            { key: "responsif", label: "Layanan Responsif (16)" },
            { key: "kinerja", label: "Kinerja & Akreditasi (6)" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveCategory(tab.key as "all" | ServiceDocumentCategory)}
              className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold ${
                activeCategory === tab.key
                  ? "bg-[var(--brand-primary)] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Contoh: Kunjungan Rumah atau RPL"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[var(--brand-primary)] focus:bg-white"
          />
        </div>
      </div>

      <div className="space-y-8">
        {categories.map((cat) =>
          renderGroup(
            cat,
            filtered.filter((m) => m.category === cat)
          )
        )}
      </div>
    </div>
  );
}
