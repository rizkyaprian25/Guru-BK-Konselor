"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Clock, MessageSquare } from "lucide-react";
import type { CounselingRequestStatus } from "@/contracts";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

interface CounselingRow {
  id: string;
  studentName: string;
  className: string;
  requestedDatetime: string;
  serviceKind: string;
  location: string;
  studentNote: string;
  status: CounselingRequestStatus;
  counselorReply: string | null;
}

// Halaman Pengelolaan Ajuan & Jadwal Konseling dari Siswa
export default function GuruKonselingPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<CounselingRow[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/counseling/requests");
      const json = await res.json();
      if (!json.success) throw new Error("Gagal memuat pengajuan konseling.");
      setRows(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function updateStatus(id: string, status: CounselingRequestStatus) {
    const counselorReply = replyDrafts[id] ?? undefined;
    const res = await fetch("/api/v1/counseling/requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, counselorReply }),
    });
    if (res.ok) {
      toast.success("Status ajuan konseling diperbarui.");
      await loadRequests();
    }
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error) return <ErrorState message={error} onRetry={() => void loadRequests()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ajuan & Jadwal Konseling"
        description="Seluruh isi keluhan peserta didik dienkripsi di server untuk menjaga azas kerahasiaan Bimbingan dan Konseling."
      />

      {rows.length === 0 ? (
        <EmptyState
          title="Belum ada jadwal konseling diajukan"
          description="Pengajuan dari Portal Siswa akan tampil otomatis di sini."
        />
      ) : (
        <div className="space-y-4">
          {rows.map((row) => (
            <article
              key={row.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">
                    {row.studentName} ({row.className})
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    <Clock className="mr-1 inline h-3.5 w-3.5" />
                    {new Date(row.requestedDatetime).toLocaleString("id-ID")} •{" "}
                    <span className="capitalize">{row.serviceKind.replace("_", " ")}</span> •{" "}
                    {row.location}
                  </p>
                </div>
                <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-bold capitalize text-[var(--brand-primary)]">
                  {row.status.replace("_", " ")}
                </span>
              </div>

              <div className="mt-3 rounded-xl bg-[var(--surface-canvas)] p-3 text-sm">
                <MessageSquare className="mr-1.5 inline h-4 w-4 text-[var(--text-secondary)]" />
                {row.studentNote}
              </div>

              {row.counselorReply && (
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  <strong>Catatan Guru BK:</strong> {row.counselorReply}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Tulis balasan / catatan konfirmasi jadwal..."
                  value={replyDrafts[row.id] ?? ""}
                  onChange={(e) =>
                    setReplyDrafts({ ...replyDrafts, [row.id]: e.target.value })
                  }
                  className="min-h-[40px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void updateStatus(row.id, "diterima")}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[var(--brand-primary)] px-3.5 text-xs font-semibold text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  Terima
                </button>
                <button
                  type="button"
                  onClick={() => void updateStatus(row.id, "selesai")}
                  className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] px-3.5 text-xs font-semibold hover:bg-[var(--surface-muted)]"
                >
                  Tandai Selesai
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
