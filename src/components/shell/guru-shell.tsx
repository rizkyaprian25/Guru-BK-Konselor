"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  FolderKanban,
  Building2,
  Users,
  ShieldAlert,
  UserCheck,
  BarChart3,
  BookOpen,
  FileSpreadsheet,
  CalendarRange,
  MessageSquareHeart,
  NotebookPen,
  Menu,
  X,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  Compass,
  Network,
  Award,
  FileBadge2,
  LogOut,
} from "lucide-react";
import { OfflineStatusBanner } from "@/components/ui/screen-states";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  groupLabel: string;
  items: NavItem[];
}

const GURU_NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: "UTAMA",
    items: [
      { label: "Dasbor", href: "/guru", icon: LayoutDashboard },
      { label: "Pusat Dokumen RPL", href: "/guru/pusat-dokumen", icon: FolderKanban },
    ],
  },
  {
    groupLabel: "DATABASE & NETRI",
    items: [
      { label: "Sekolah & Kop", href: "/guru/sekolah", icon: Building2 },
      { label: "Kelas & Siswa Netri", href: "/guru/siswa", icon: Users },
      { label: "Kasus Non-Poin & SP", href: "/guru/kasus", icon: ShieldAlert },
    ],
  },
  {
    groupLabel: "PROGRAM BK",
    items: [
      { label: "Profil Individu", href: "/guru/profil-individu", icon: UserCheck },
      { label: "Profil Kelas & Soal", href: "/guru/profil-kelas", icon: BarChart3 },
      { label: "Program BK", href: "/guru/program-bk", icon: BookOpen },
      { label: "RPL BK (3 Format)", href: "/guru/rpl-bk", icon: FileSpreadsheet },
      { label: "Prota & Prosem", href: "/guru/prota-prosem", icon: CalendarRange },
    ],
  },
  {
    groupLabel: "LAYANAN KONSELING",
    items: [
      { label: "Ajuan Konseling", href: "/guru/konseling", icon: MessageSquareHeart },
      { label: "Jurnal Bulanan BK", href: "/guru/jurnal", icon: NotebookPen },
    ],
  },
  {
    groupLabel: "INSTRUMEN & SOSIOMETRI",
    items: [
      { label: "Instrumen SMP (RIASEC/VAK)", href: "/guru/instrumen", icon: Compass },
      { label: "Sosiometri & Sosiogram", href: "/guru/sosiometri", icon: Network },
    ],
  },
  {
    groupLabel: "EVALUASI & RAPOR BK",
    items: [
      { label: "Penilaian Multi-Peran", href: "/guru/penilaian", icon: Award },
      { label: "Rapor BK & Buku Pribadi", href: "/guru/rapor-bk", icon: FileBadge2 },
    ],
  },
];

const MOBILE_BOTTOM_TABS: NavItem[] = [
  { label: "Dasbor", href: "/guru", icon: LayoutDashboard },
  { label: "Siswa", href: "/guru/siswa", icon: Users },
  { label: "Konseling", href: "/guru/konseling", icon: MessageSquareHeart },
  { label: "Kasus/SP", href: "/guru/kasus", icon: ShieldAlert },
];

// App Shell responsif: Sidebar desktop dapat diciutkan + Bottom Tab Bar mobile (touch >= 44px)
export function GuruShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Halaman login dirender bersih tanpa sidebar maupun bottom navigation
  if (pathname === "/guru/login") {
    return <>{children}</>;
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } finally {
      setLoggingOut(false);
      router.replace("/guru/login");
      router.refresh();
    }
  }

  function isActive(href: string): boolean {
    if (href === "/guru") return pathname === "/guru";
    return pathname.startsWith(href);
  }

  return (
    <div className="flex min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      {/* Sidebar Desktop (lg ke atas) */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-card)] transition-all lg:flex ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          {!collapsed && (
            <Link href="/guru" className="font-bold tracking-tight text-[var(--brand-primary)]">
              Guru BK Konselor
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Perluas menu samping" : "Ciutkan menu samping"}
            className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[var(--surface-muted)]"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-5 w-5" />
            ) : (
              <PanelLeftClose className="h-5 w-5" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3" aria-label="Navigasi Guru BK">
          {GURU_NAV_GROUPS.map((group) => (
            <div key={group.groupLabel}>
              {!collapsed && (
                <div className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-secondary)]">
                  {group.groupLabel}
                </div>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-[var(--border-subtle)] p-3">
          <Link
            href="/akses-siswa"
            className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Buka Portal Siswa</span>}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title={collapsed ? "Keluar Sesi Guru BK" : undefined}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{loggingOut ? "Keluar..." : "Keluar"}</span>}
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header Mobile (< lg) */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/95 px-4 backdrop-blur lg:hidden">
          <Link href="/guru" className="text-base font-bold text-[var(--brand-primary)]">
            Guru BK Konselor
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/akses-siswa"
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-semibold"
            >
              Portal Siswa
            </Link>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka semua menu"
              className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-[var(--surface-muted)]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
          <OfflineStatusBanner />
          {children}
        </main>
      </div>

      {/* Bottom Tab Bar Mobile (Touch target >= 48px) */}
      <nav
        aria-label="Navigasi Cepat Mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--surface-card)]/95 px-2 py-1 backdrop-blur lg:hidden"
      >
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = isActive(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-h-[48px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-medium ${
                active ? "text-[var(--brand-primary)] font-semibold" : "text-[var(--text-secondary)]"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex min-h-[48px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-medium text-[var(--text-secondary)]"
        >
          <Menu className="h-5 w-5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Drawer Menu Lengkap Mobile */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[var(--surface-card)] p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <span className="font-bold text-[var(--brand-primary)]">Semua Modul Guru BK</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[var(--surface-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto">
              {GURU_NAV_GROUPS.map((group) => (
                <div key={group.groupLabel}>
                  <div className="mb-1 px-2 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {group.groupLabel}
                  </div>
                  <ul className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item.href);
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={() => setMobileDrawerOpen(false)}
                            className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium ${
                              active
                                ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-primary)]"
                                : "text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                            <span>{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                <span>{loggingOut ? "Keluar..." : "Keluar Sesi"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
