"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarRange,
  ChevronDown,
  Compass,
  Copy,
  ExternalLink,
  FileBadge2,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareHeart,
  Network,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { OfflineStatusBanner } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";
import { invalidateClientCache } from "@/core/offline/client-cache";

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
    groupLabel: "Utama",
    items: [
      { label: "Dasbor", href: "/guru", icon: LayoutDashboard },
      { label: "Pusat Dokumen RPL", href: "/guru/pusat-dokumen", icon: FolderKanban },
    ],
  },
  {
    groupLabel: "Data Sekolah & Pembinaan",
    items: [
      { label: "Sekolah, Guru BK & Kop", href: "/guru/sekolah", icon: Building2 },
      { label: "Kelas & Siswa Netri", href: "/guru/siswa", icon: Users },
      { label: "Kasus Non-Poin & Surat SP", href: "/guru/kasus", icon: ShieldAlert },
    ],
  },
  {
    groupLabel: "Program & RPL BK",
    items: [
      { label: "Profil Individu IMU-PD", href: "/guru/profil-individu", icon: UserCheck },
      { label: "Profil Kelas & Bank Soal", href: "/guru/profil-kelas", icon: BarChart3 },
      { label: "Program BK Tahunan", href: "/guru/program-bk", icon: BookOpen },
      { label: "RPL BK (3 Kurikulum)", href: "/guru/rpl-bk", icon: FileSpreadsheet },
      { label: "Prota & Prosem", href: "/guru/prota-prosem", icon: CalendarRange },
    ],
  },
  {
    groupLabel: "Layanan Harian",
    items: [
      { label: "Ajuan Konseling", href: "/guru/konseling", icon: MessageSquareHeart },
      { label: "Jurnal Harian & Bulanan", href: "/guru/jurnal", icon: NotebookPen },
    ],
  },
  {
    groupLabel: "Instrumen & Evaluasi",
    items: [
      { label: "Minat Bakat & VAK", href: "/guru/instrumen", icon: Compass },
      { label: "Pemetaan Kelas Baru", href: "/guru/pemetaan-kelas", icon: GraduationCap },
      { label: "Sosiometri & Sosiogram", href: "/guru/sosiometri", icon: Network },
      { label: "Penilaian Multi-Peran", href: "/guru/penilaian", icon: Award },
      { label: "Rapor BK & Buku Pribadi", href: "/guru/rapor-bk", icon: FileBadge2 },
    ],
  },
];

const MOBILE_BOTTOM_TABS: NavItem[] = [
  { label: "Dasbor", href: "/guru", icon: LayoutDashboard },
  { label: "Siswa", href: "/guru/siswa", icon: Users },
  { label: "Konseling", href: "/guru/konseling", icon: MessageSquareHeart },
  { label: "Dokumen", href: "/guru/pusat-dokumen", icon: FolderKanban },
];

// App Shell Editorial Terang untuk Panel Guru BK SMP Negeri 3 Cibungbulang
export function GuruShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [userName, setUserName] = useState("Memuat akun...");
  const [userRoleLabel, setUserRoleLabel] = useState("Panel Guru BK");
  const hasFetchedMeRef = useRef(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = { Utama: true };
    for (const g of GURU_NAV_GROUPS) {
      if (
        g.items.some((item) =>
          item.href === "/guru" ? pathname === "/guru" : pathname.startsWith(item.href)
        )
      ) {
        initial[g.groupLabel] = true;
      }
    }
    return initial;
  });

  // Pastikan grup yang memiliki menu aktif otomatis terbuka tanpa menutup grup lain yang sudah dibuka guru
  useEffect(() => {
    for (const g of GURU_NAV_GROUPS) {
      const hasActive = g.items.some((item) =>
        item.href === "/guru" ? pathname === "/guru" : pathname.startsWith(item.href)
      );
      if (hasActive) {
        setOpenGroups((prev) =>
          prev[g.groupLabel] ? prev : { ...prev, [g.groupLabel]: true }
        );
      }
    }
  }, [pathname]);

  function toggleGroup(label: string) {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  }

  const syncCurrentUser = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data?.user) {
        setUserName(json.data.user.fullName);
        setUserRoleLabel(
          json.data.user.role === "koordinator_bk"
            ? "Koordinator / Admin"
            : "Guru Bimbingan & Konseling"
        );
      } else if (json.success && json.data?.authenticated === false) {
        setUserName("Memuat akun...");
        setUserRoleLabel("Panel Guru BK");
        hasFetchedMeRef.current = false;
        router.replace("/guru/login");
      }
    } catch {
      // Abaikan gangguan jaringan sementara
    }
  }, [router]);

  // Ambil identitas user aktif saat masuk panel guru atau setelah login/ganti akun (tidak berulang saat pindah menu)
  useEffect(() => {
    if (pathname === "/guru/login") {
      hasFetchedMeRef.current = false;
      return;
    }
    if (hasFetchedMeRef.current) return;
    hasFetchedMeRef.current = true;
    void syncCurrentUser();
  }, [pathname, syncCurrentUser]);

  useEffect(() => {
    const onAuthChanged = () => {
      hasFetchedMeRef.current = false;
      void syncCurrentUser();
    };
    window.addEventListener("bk-auth-changed", onAuthChanged);
    return () => window.removeEventListener("bk-auth-changed", onAuthChanged);
  }, [syncCurrentUser]);

  if (pathname === "/guru/login") {
    return <>{children}</>;
  }

  function isActive(href: string): boolean {
    if (href === "/guru") return pathname === "/guru";
    return pathname.startsWith(href);
  }

  const currentNav = GURU_NAV_GROUPS.flatMap((g) => g.items).find((item) =>
    isActive(item.href)
  );
  const currentTitle = currentNav?.label ?? "Layanan Dokumen BK";

  async function copyStudentPortalLink() {
    const url = `${window.location.origin}/akses-siswa`;
    await navigator.clipboard.writeText(url);
    toast.success("Tautan Portal Siswa berhasil disalin ke papan klip.");
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      invalidateClientCache();
      hasFetchedMeRef.current = false;
      setUserName("Memuat akun...");
      setUserRoleLabel("Panel Guru BK");
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: "guru" }),
      });
    } finally {
      setLoggingOut(false);
      router.replace("/guru/login");
      router.refresh();
    }
  }

  return (
    <div className="flex min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      {/* Sidebar Desktop Sticky Full-Height agar tidak melompat saat pindah rute */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[var(--border-subtle)] bg-white transition-[width] duration-200 ease-out lg:sticky lg:top-0 lg:flex lg:h-screen ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
          {!collapsed && (
            <Link href="/guru" className="flex min-w-0 items-center gap-2.5">
              <img
                src="/logos/logo-smpn3-cibungbulang.webp"
                alt="Logo SMP Negeri 3 Cibungbulang"
                className="h-9 w-9 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold tracking-tight text-slate-900">
                  Bimbingan &amp; Konseling
                </div>
                <div className="truncate text-xs font-medium text-slate-500">
                  SMPN 3 Cibungbulang
                </div>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Perluas menu samping" : "Ciutkan menu samping"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav
          className="flex-1 space-y-3 overflow-y-auto px-3 py-4"
          aria-label="Navigasi Guru BK"
        >
          {GURU_NAV_GROUPS.map((group) => {
            const isOpen = Boolean(openGroups[group.groupLabel]);
            return (
              <div key={group.groupLabel}>
                {!collapsed && (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleGroup(group.groupLabel)}
                    className="flex min-h-[34px] w-full items-center justify-between rounded-lg px-2.5 py-1 text-left text-xs font-bold uppercase tracking-wider text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                  >
                    <span className="truncate">{group.groupLabel}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                )}

                <div
                  className={
                    collapsed
                      ? "block"
                      : `grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                        }`
                  }
                >
                  <div className={collapsed ? undefined : "overflow-hidden"}>
                    <ul className={`space-y-0.5 ${!collapsed ? "pt-1" : ""}`}>
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              prefetch={true}
                              title={collapsed ? item.label : undefined}
                              className={`relative flex min-h-[40px] items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                                active
                                  ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-primary)]"
                                  : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                              }`}
                            >
                              {active && (
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--brand-primary)]"
                                />
                              )}
                              <Icon
                                className={`h-4 w-4 shrink-0 ${
                                  active ? "text-[var(--brand-primary)]" : "text-slate-400"
                                }`}
                              />
                              {!collapsed && <span className="truncate">{item.label}</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        {/* Footer Profil Aktif Bu Nika & Tombol Keluar */}
        <div className="space-y-2 border-t border-[var(--border-subtle)] bg-slate-50/70 p-3">
          {!collapsed && (
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
              <div className="text-sm font-bold leading-snug text-slate-900 break-words">
                {userName}
              </div>
              <div className="mt-0.5 truncate text-xs text-slate-500">
                {userRoleLabel}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title={collapsed ? "Keluar" : undefined}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{loggingOut ? "Keluar..." : "Keluar"}</span>}
          </button>
        </div>
      </aside>

      {/* Kolom Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar Desktop (lg ke atas) */}
        <header className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-white/95 px-6 backdrop-blur lg:flex">
          <div className="flex items-center gap-2.5 text-sm">
            <span className="font-semibold text-slate-400">Panel BK</span>
            <span className="text-slate-300">/</span>
            <span className="font-semibold text-slate-800">{currentTitle}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void copyStudentPortalLink()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5 text-slate-500" />
              Salin Tautan Siswa
            </button>
            <Link
              href="/akses-siswa"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--brand-soft)] px-3 text-xs font-semibold text-[var(--brand-primary)] hover:bg-blue-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Portal Siswa
            </Link>
          </div>
        </header>

        {/* Header Mobile (< lg) */}
        <header className="sticky top-0 z-20 flex h-15 items-center justify-between border-b border-[var(--border-subtle)] bg-white/95 px-4 backdrop-blur lg:hidden">
          <Link href="/guru" className="flex items-center gap-2.5">
            <img
              src="/logos/logo-smpn3-cibungbulang.webp"
              alt="Logo SMPN 3 Cibungbulang"
              className="h-8 w-8 object-contain"
            />
            <div>
              <div className="text-sm font-extrabold leading-tight text-slate-900">
                BK SMPN 3
              </div>
              <div className="text-xs font-medium text-slate-500">
                {userName}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-1.5">
            <Link
              href="/akses-siswa"
              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700"
            >
              Portal Siswa
            </Link>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          <OfflineStatusBanner />
          {children}
        </main>
      </div>

      {/* Bottom Tab Bar Mobile */}
      <nav
        aria-label="Navigasi Cepat Mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--border-subtle)] bg-white/95 px-2 py-1 backdrop-blur lg:hidden"
      >
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = isActive(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-h-[48px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-xs ${
                active
                  ? "font-bold text-[var(--brand-primary)]"
                  : "font-medium text-slate-500"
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
          className="flex min-h-[48px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-xs font-medium text-slate-500"
        >
          <Menu className="h-5 w-5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Drawer Menu Lengkap Mobile */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 flex w-76 max-w-[85vw] flex-col bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <img
                  src="/logos/logo-smpn3-cibungbulang.webp"
                  alt="Logo SMPN 3 Cibungbulang"
                  className="h-8 w-8 object-contain"
                />
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    Semua Modul BK
                  </div>
                  <div className="text-xs text-slate-500">{userName}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto py-1">
              {GURU_NAV_GROUPS.map((group) => {
                const isOpen = Boolean(openGroups[group.groupLabel]);
                return (
                  <div key={group.groupLabel}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleGroup(group.groupLabel)}
                      className="flex min-h-[38px] w-full items-center justify-between rounded-lg px-2 text-left text-xs font-bold uppercase tracking-wider text-slate-500 hover:bg-slate-100"
                    >
                      <span>{group.groupLabel}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                        isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <ul className="space-y-0.5 pt-1">
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            const active = isActive(item.href);
                            return (
                              <li key={item.href}>
                                <Link
                                  href={item.href}
                                  onClick={() => setMobileDrawerOpen(false)}
                                  className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-sm ${
                                    active
                                      ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-primary)]"
                                      : "font-medium text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  <Icon className="h-4 w-4 shrink-0" />
                                  <span>{item.label}</span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
