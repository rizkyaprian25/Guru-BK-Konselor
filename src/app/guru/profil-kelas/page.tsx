"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Save } from "lucide-react";
import type { BkDomain, ClassNeedProfile, ImuPdItem } from "@/contracts";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

// Halaman Agregasi Profil Kebutuhan Kelas & Editor Bank Soal IMU-PD SMP (100% Editable)
export default function GuruProfilKelasPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classProfiles, setClassProfiles] = useState<ClassNeedProfile[]>([]);
  const [items, setItems] = useState<ImuPdItem[]>([]);
  const [savingItem, setSavingItem] = useState(false);

  const [newNumber, setNewNumber] = useState(9);
  const [newDomain, setNewDomain] = useState<BkDomain>("pribadi");
  const [newStatement, setNewStatement] = useState("");
  const [newAlur, setNewAlur] = useState("");
  const [newMateri, setNewMateri] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/assessments/imupd");
      const json = await res.json();
      if (!json.success) throw new Error("Gagal memuat profil kelas & bank soal.");
      setClassProfiles(json.data.classProfiles);
      setItems(json.data.items);
      setNewNumber(json.data.items.length + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newStatement.trim() || !newMateri.trim()) return;
    setSavingItem(true);
    try {
      const res = await fetch("/api/v1/assessments/imupd", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemNumber: newNumber,
          domain: newDomain,
          statementText: newStatement.trim(),
          alurCapaian: newAlur.trim() || "Capaian layanan sesuai kebutuhan peserta didik",
          materiLayanan: newMateri.trim(),
          isActive: true,
        }),
      });
      if (res.ok) {
        setNewStatement("");
        setNewAlur("");
        setNewMateri("");
        toast.success("Butir soal baru ditambahkan ke bank soal IMU-PD.");
        await loadData();
      }
    } finally {
      setSavingItem(false);
    }
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error) return <ErrorState message={error} onRetry={() => void loadData()} />;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Profil Kelas & Bank Soal IMU-PD"
        description="Agregasi otomatis kebutuhan per rombongan belajar kelas VII–IX beserta bank soal yang dapat disesuaikan."
      />

      {/* Ringkasan Per Kelas */}
      <section className="grid gap-4 md:grid-cols-3">
        {classProfiles.map((cp) => (
          <article
            key={cp.classId}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Kelas {cp.className}</h2>
              <span className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold tabular-nums">
                {cp.respondentCount}/{cp.totalStudents} Siswa
              </span>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              {(["pribadi", "sosial", "belajar", "karir"] as const).map((d) => (
                <div key={d} className="flex items-center justify-between">
                  <span className="capitalize text-[var(--text-secondary)]">Bidang {d}</span>
                  <span className="font-bold tabular-nums">{cp.averagePercentageByDomain[d]}%</span>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
              <div className="text-[11px] font-semibold uppercase text-[var(--text-secondary)]">
                Topik Prioritas
              </div>
              <ul className="mt-1.5 space-y-1 text-xs">
                {cp.topPriorityTopics.slice(0, 3).map((t) => (
                  <li key={t.itemNumber} className="flex justify-between gap-2">
                    <span className="truncate">{t.materiLayanan}</span>
                    <span className="font-semibold tabular-nums">{t.affectedPercentage}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>

      {/* Form Tambah Butir Soal IMU-PD */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Plus className="h-4 w-4 text-[var(--brand-primary)]" />
          Tambah Butir Soal IMU-PD SMP (Kustom Sekolah)
        </h2>

        <form onSubmit={handleAddItem} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Nomor Item</span>
            <input
              type="number"
              min={1}
              value={newNumber}
              onChange={(e) => setNewNumber(Number(e.target.value))}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Bidang Layanan</span>
            <select
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value as BkDomain)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            >
              <option value="pribadi">Pribadi</option>
              <option value="sosial">Sosial</option>
              <option value="belajar">Belajar</option>
              <option value="karir">Karir</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs sm:col-span-2">
            <span className="font-medium">Pernyataan Angket Siswa*</span>
            <input
              type="text"
              required
              placeholder="Contoh: Saya merasa kesulitan menjaga fokus belajar karena game online."
              value={newStatement}
              onChange={(e) => setNewStatement(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Materi Layanan RPL*</span>
            <input
              type="text"
              required
              placeholder="Contoh: Manajemen Waktu Bermain Gawai"
              value={newMateri}
              onChange={(e) => setNewMateri(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Alur Capaian Layanan (ACL)</span>
            <input
              type="text"
              placeholder="Opsional"
              value={newAlur}
              onChange={(e) => setNewAlur(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm"
            />
          </label>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={savingItem}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
            >
              <Save className="h-4 w-4" />
              {savingItem ? "Menyimpan..." : "Simpan ke Bank Soal"}
            </button>
          </div>
        </form>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] uppercase text-[var(--text-secondary)]">
                <th className="py-2 pr-3">No</th>
                <th className="py-2 pr-3">Bidang</th>
                <th className="py-2 pr-3">Pernyataan</th>
                <th className="py-2">Materi Layanan (RPL)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="py-2.5 pr-3 font-semibold">{it.itemNumber}</td>
                  <td className="py-2.5 pr-3 capitalize">{it.domain}</td>
                  <td className="py-2.5 pr-3">{it.statementText}</td>
                  <td className="py-2.5 font-medium text-[var(--brand-primary)]">
                    {it.materiLayanan}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
