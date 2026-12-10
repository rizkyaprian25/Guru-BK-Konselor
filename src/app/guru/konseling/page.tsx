"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  MessageSquare,
  Plus,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import type {
  CounselingRequestStatus,
  CounselingServiceKind,
  NetriClass,
  NetriStudent,
} from "@/contracts";
import { cachedFetchJson } from "@/core/offline/client-cache";
import { StudentPicker } from "@/components/ui/student-picker";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

interface CounselingRow {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  requestedDatetime: string;
  serviceKind: CounselingServiceKind;
  location: string;
  studentNote: string;
  status: CounselingRequestStatus;
  counselorReply: string | null;
}

const SERVICE_KIND_LABELS: Record<CounselingServiceKind, string> = {
  konseling_individu: "Konseling Individu",
  konseling_kelompok: "Konseling Kelompok",
  konsultasi: "Konsultasi",
  lainnya: "Layanan Lainnya",
};

const STATUS_META: Record<
  CounselingRequestStatus,
  { label: string; badgeClass: string }
> = {
  menunggu: {
    label: "Menunggu Konfirmasi",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  diterima: {
    label: "Jadwal Diterima",
    badgeClass: "border-blue-200 bg-blue-50 text-blue-800",
  },
  dijadwal_ulang: {
    label: "Dijadwal Ulang",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-800",
  },
  selesai: {
    label: "Selesai",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  dibatalkan: {
    label: "Dibatalkan",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
  },
};

function toLocalDatetimeInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 16);
  }
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

// Halaman Pengelolaan Ajuan & Jadwal Konseling dengan Alur Status Jelas, Edit, Hapus & Buat Jadwal
export default function GuruKonselingPage() {
  const router = useRouter();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<CounselingRow[]>([]);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [statusFilter, setStatusFilter] = useState<"semua" | CounselingRequestStatus>("semua");

  // State balasan / tindakan per kartu
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // State modal/panel Buat Jadwal Baru oleh Guru BK
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<NetriStudent | null>(null);
  const [newDatetime, setNewDatetime] = useState(() =>
    toLocalDatetimeInputValue(new Date().toISOString())
  );
  const [newServiceKind, setNewServiceKind] =
    useState<CounselingServiceKind>("konseling_individu");
  const [newLocation, setNewLocation] = useState("Ruang BK");
  const [newStudentNote, setNewStudentNote] = useState("");
  const [newCounselorReply, setNewCounselorReply] = useState("");
  const [newInitialStatus, setNewInitialStatus] =
    useState<CounselingRequestStatus>("diterima");
  const [creating, setCreating] = useState(false);

  // State Edit inline per kartu
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDatetime, setEditDatetime] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editServiceKind, setEditServiceKind] =
    useState<CounselingServiceKind>("konseling_individu");
  const [editStatus, setEditStatus] = useState<CounselingRequestStatus>("menunggu");
  const [editStudentNote, setEditStudentNote] = useState("");
  const [editCounselorReply, setEditCounselorReply] = useState("");

  // State konfirmasi hapus aman inline
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqRes, ovJson] = await Promise.all([
        fetch("/api/v1/counseling/requests"),
        cachedFetchJson<{ success: boolean; data?: { classes: NetriClass[] } }>(
          "/api/v1/netri/overview"
        ),
      ]);
      const json = await reqRes.json();
      if (!json.success) throw new Error("Gagal memuat pengajuan konseling.");
      setRows(json.data);
      if (ovJson.success && ovJson.data?.classes) {
        setClasses(ovJson.data.classes);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function handleStatusTransition(
    row: CounselingRow,
    nextStatus: CounselingRequestStatus
  ) {
    setUpdatingId(row.id);
    try {
      const draft = replyDrafts[row.id]?.trim();
      const counselorReply = draft ? draft : row.counselorReply ?? undefined;

      const res = await fetch("/api/v1/counseling/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          status: nextStatus,
          ...(counselorReply !== undefined ? { counselorReply } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? "Gagal memperbarui status ajuan.");
      }
      setReplyDrafts((prev) => ({ ...prev, [row.id]: "" }));
      toast.success(`Status diubah menjadi "${STATUS_META[nextStatus].label}".`);
      await loadRequests();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui status ajuan.");
    } finally {
      setUpdatingId(null);
    }
  }

  function startEditing(row: CounselingRow) {
    setConfirmDeleteId(null);
    setEditingId(row.id);
    setEditDatetime(toLocalDatetimeInputValue(row.requestedDatetime));
    setEditLocation(row.location);
    setEditServiceKind(row.serviceKind);
    setEditStatus(row.status);
    setEditStudentNote(row.studentNote);
    setEditCounselorReply(row.counselorReply ?? "");
  }

  async function handleSaveEdit(id: string) {
    if (!editStudentNote.trim() || editStudentNote.trim().length < 3) {
      toast.error("Topik / catatan siswa minimal 3 karakter.");
      return;
    }
    setUpdatingId(id);
    try {
      const parsedDate = new Date(editDatetime);
      if (Number.isNaN(parsedDate.getTime())) {
        toast.error("Format tanggal & jam tidak valid.");
        return;
      }

      const res = await fetch("/api/v1/counseling/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          requestedDatetime: parsedDate.toISOString(),
          location: editLocation.trim() || "Ruang BK",
          serviceKind: editServiceKind,
          status: editStatus,
          studentNote: editStudentNote.trim(),
          counselorReply: editCounselorReply.trim() ? editCounselorReply.trim() : null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? "Gagal menyimpan perubahan jadwal.");
      }
      setEditingId(null);
      toast.success("Perubahan ajuan konseling berhasil disimpan.");
      await loadRequests();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan perubahan.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/counseling/requests?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? "Gagal menghapus ajuan konseling.");
      }
      setConfirmDeleteId(null);
      if (editingId === id) setEditingId(null);
      toast.success("Ajuan konseling berhasil dihapus.");
      await loadRequests();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus ajuan.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudent) {
      toast.error("Pilih peserta didik dari daftar Netri SMS terlebih dahulu.");
      return;
    }
    const parsedDate = new Date(newDatetime);
    if (Number.isNaN(parsedDate.getTime())) {
      toast.error("Tanggal & jam pertemuan belum valid.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/v1/counseling/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudent.id,
          classId: selectedStudent.classId,
          requestedDatetime: parsedDate.toISOString(),
          serviceKind: newServiceKind,
          location: newLocation.trim() || "Ruang BK",
          studentNote: newStudentNote.trim(),
          status: newInitialStatus,
          counselorReply: newCounselorReply.trim() ? newCounselorReply.trim() : null,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? "Gagal membuat jadwal konseling.");
      }

      setShowCreateForm(false);
      setSelectedStudent(null);
      setNewStudentNote("");
      setNewCounselorReply("");
      toast.success("Jadwal konseling baru berhasil dicatat.");
      await loadRequests();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat jadwal.");
    } finally {
      setCreating(false);
    }
  }

  function handleSendToJournal(row: CounselingRow) {
    const prefill = {
      studentId: row.studentId,
      studentName: row.studentName,
      classId: row.classId,
      className: row.className,
      activityDate: toLocalDatetimeInputValue(row.requestedDatetime).slice(0, 10),
      serviceActivity:
        row.serviceKind === "konseling_kelompok"
          ? "Konseling Kelompok"
          : row.serviceKind === "konsultasi"
            ? "Konsultasi Orang Tua / Wali"
            : "Konseling Individual",
      descriptionText: row.studentNote,
      achievedOutcome:
        row.counselorReply ||
        `Sesi ${SERVICE_KIND_LABELS[row.serviceKind]} terlaksana di ${row.location}.`,
    };
    if (typeof window !== "undefined") {
      sessionStorage.setItem("bk_journal_prefill", JSON.stringify(prefill));
    }
    router.push("/guru/jurnal");
  }

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error) return <ErrorState message={error} onRetry={() => void loadRequests()} />;

  const visibleRows =
    statusFilter === "semua" ? rows : rows.filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ajuan & Jadwal Konseling"
        description="Keluhan peserta didik tersimpan rahasia oleh sekolah sesuai azas kerahasiaan Bimbingan dan Konseling."
        badge={`${rows.length} Ajuan`}
        guide={{
          title: "Alur Penanganan Ajuan Konseling",
          steps: [
            "Ajuan baru berstatus Menunggu Konfirmasi: tulis catatan tempat/jam bila perlu, lalu klik Terima Jadwal, Jadwal Ulang, atau Batalkan.",
            "Ajuan berstatus Jadwal Diterima / Dijadwal Ulang: setelah pertemuan dilaksanakan, isi ringkasan hasil sesi lalu klik Tandai Sesi Selesai.",
            "Ajuan Selesai dapat langsung disalin ke Jurnal Harian lewat tombol Catat ke Jurnal, atau diubah/dihapus lewat tombol Edit & Hapus.",
          ],
        }}
        actions={
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
          >
            {showCreateForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showCreateForm ? "Tutup Formulir" : "Buat Jadwal Konseling"}
          </button>
        }
      />

      {/* Form Tambah Jadwal Konseling Manual oleh Guru BK (terhubung Netri SMS) */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="space-y-4 rounded-2xl border border-blue-200 bg-white p-5 sm:p-6 shadow-xs"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              Catat Jadwal Konseling Baru (Siswa Datang Langsung / Panggilan BK)
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Pilih siswa berdasarkan kelas 7A–9G dari data sekolah Netri SMS.
            </p>
          </div>

          <StudentPicker
            classes={classes}
            value={selectedStudent?.id ?? ""}
            selectedStudent={selectedStudent}
            onSelect={setSelectedStudent}
            label="Peserta Didik"
          />

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Tanggal &amp; Jam</span>
              <input
                type="datetime-local"
                required
                value={newDatetime}
                onChange={(e) => setNewDatetime(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Jenis Layanan</span>
              <select
                value={newServiceKind}
                onChange={(e) => setNewServiceKind(e.target.value as CounselingServiceKind)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900"
              >
                <option value="konseling_individu">Konseling Individu</option>
                <option value="konseling_kelompok">Konseling Kelompok</option>
                <option value="konsultasi">Konsultasi</option>
                <option value="lainnya">Layanan Lainnya</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Lokasi Pertemuan</span>
              <input
                type="text"
                required
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Ruang BK"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Status Awal</span>
              <select
                value={newInitialStatus}
                onChange={(e) =>
                  setNewInitialStatus(e.target.value as CounselingRequestStatus)
                }
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900"
              >
                <option value="diterima">Jadwal Diterima (Terjadwal)</option>
                <option value="menunggu">Menunggu Konfirmasi</option>
                <option value="selesai">Langsung Tandai Selesai</option>
              </select>
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">
                Topik / Keperluan Konseling Siswa
              </span>
              <textarea
                rows={2}
                required
                value={newStudentNote}
                onChange={(e) => setNewStudentNote(e.target.value)}
                placeholder="Contoh: Kesulitan mengatur waktu belajar dan adaptasi tugas kelompok..."
                className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">
                Catatan Guru BK (Opsional)
              </span>
              <textarea
                rows={2}
                value={newCounselorReply}
                onChange={(e) => setNewCounselorReply(e.target.value)}
                placeholder="Contoh: Ditemui di Ruang BK pukul 09.30 WIB..."
                className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {creating ? "Menyimpan..." : "Simpan Jadwal"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Status 6 Kategori */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "semua", label: `Semua (${rows.length})` },
            {
              key: "menunggu",
              label: `Menunggu (${rows.filter((r) => r.status === "menunggu").length})`,
            },
            {
              key: "diterima",
              label: `Diterima (${rows.filter((r) => r.status === "diterima").length})`,
            },
            {
              key: "dijadwal_ulang",
              label: `Dijadwal Ulang (${rows.filter((r) => r.status === "dijadwal_ulang").length})`,
            },
            {
              key: "selesai",
              label: `Selesai (${rows.filter((r) => r.status === "selesai").length})`,
            },
            {
              key: "dibatalkan",
              label: `Dibatalkan (${rows.filter((r) => r.status === "dibatalkan").length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold transition-colors ${
              statusFilter === tab.key
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-subtle)] bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visibleRows.length === 0 ? (
        <EmptyState
          title="Belum ada jadwal konseling pada kategori ini"
          description="Ajuan siswa dari Portal Siswa maupun jadwal yang dicatat Guru BK akan tampil di sini."
        />
      ) : (
        <div className="space-y-4">
          {visibleRows.map((row) => {
            const statusInfo = STATUS_META[row.status];
            const isEditing = editingId === row.id;
            const isConfirmingDelete = confirmDeleteId === row.id;
            const busy = updatingId === row.id || deletingId === row.id;

            return (
              <article
                key={row.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs"
              >
                {/* Bar Atas Kartu: Identitas, Waktu & Tombol Edit / Hapus */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">
                        {row.studentName} ({row.className})
                      </h2>
                      <span
                        className={`rounded-full border px-3 py-0.5 text-xs font-bold ${statusInfo.badgeClass}`}
                      >
                        {statusInfo.label}
                      </span>
                    </div>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-4 w-4 text-slate-400" />
                        {new Date(row.requestedDatetime).toLocaleString("id-ID", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                      <span>•</span>
                      <span>{SERVICE_KIND_LABELS[row.serviceKind] ?? row.serviceKind}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {row.location}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => (isEditing ? setEditingId(null) : startEditing(row))}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {isEditing ? "Tutup Edit" : "Edit"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setEditingId(null);
                        setConfirmDeleteId(isConfirmingDelete ? null : row.id);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>

                {/* Konfirmasi Hapus Aman Inline */}
                {isConfirmingDelete && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-950">
                    <span>
                      Hapus ajuan konseling milik <strong>{row.studentName}</strong> secara permanen?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => void handleDelete(row.id)}
                        className="min-h-[40px] rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        {deletingId === row.id ? "Menghapus..." : "Ya, Hapus"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Mode Edit Inline vs Tampilan Normal Sesuai Status */}
                {isEditing ? (
                  <div className="mt-4 space-y-4 rounded-xl border border-blue-200 bg-slate-50/80 p-4">
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Tanggal &amp; Jam</span>
                        <input
                          type="datetime-local"
                          value={editDatetime}
                          onChange={(e) => setEditDatetime(e.target.value)}
                          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Lokasi Pertemuan</span>
                        <input
                          type="text"
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Jenis Layanan</span>
                        <select
                          value={editServiceKind}
                          onChange={(e) =>
                            setEditServiceKind(e.target.value as CounselingServiceKind)
                          }
                          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
                        >
                          <option value="konseling_individu">Konseling Individu</option>
                          <option value="konseling_kelompok">Konseling Kelompok</option>
                          <option value="konsultasi">Konsultasi</option>
                          <option value="lainnya">Layanan Lainnya</option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Status Ajuan</span>
                        <select
                          value={editStatus}
                          onChange={(e) =>
                            setEditStatus(e.target.value as CounselingRequestStatus)
                          }
                          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
                        >
                          <option value="menunggu">Menunggu Konfirmasi</option>
                          <option value="diterima">Jadwal Diterima</option>
                          <option value="dijadwal_ulang">Dijadwal Ulang</option>
                          <option value="selesai">Selesai</option>
                          <option value="dibatalkan">Dibatalkan</option>
                        </select>
                      </label>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Keluhan / Topik Siswa</span>
                        <textarea
                          rows={2}
                          value={editStudentNote}
                          onChange={(e) => setEditStudentNote(e.target.value)}
                          className="rounded-xl border border-slate-300 bg-white p-3 text-sm font-normal text-slate-900"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Catatan Guru BK</span>
                        <textarea
                          rows={2}
                          value={editCounselorReply}
                          onChange={(e) => setEditCounselorReply(e.target.value)}
                          placeholder="Catatan jadwal, lokasi, atau ringkasan tindak lanjut..."
                          className="rounded-xl border border-slate-300 bg-white p-3 text-sm font-normal text-slate-900"
                        />
                      </label>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === row.id}
                        onClick={() => void handleSaveEdit(row.id)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                      >
                        <Check className="h-4 w-4" />
                        {updatingId === row.id ? "Menyimpan..." : "Simpan Perubahan"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 rounded-xl bg-[var(--surface-canvas)] p-3.5 text-sm text-slate-800">
                      <MessageSquare className="mr-1.5 inline h-4 w-4 text-[var(--text-secondary)]" />
                      {row.studentNote}
                    </div>

                    {row.counselorReply && (
                      <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-700">
                        <span className="font-semibold text-slate-900">Catatan Guru BK:</span>{" "}
                        {row.counselorReply}
                      </div>
                    )}

                    {/* Tahap 1: Menunggu Konfirmasi */}
                    {row.status === "menunggu" && (
                      <div className="mt-4 space-y-2 rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Catatan Konfirmasi Jadwal / Tempat Pertemuan (Opsional)
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="Contoh: Ditemui di Ruang BK pukul 09.30 WIB"
                            value={replyDrafts[row.id] ?? ""}
                            onChange={(e) =>
                              setReplyDrafts({ ...replyDrafts, [row.id]: e.target.value })
                            }
                            className="min-h-[44px] min-w-[240px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStatusTransition(row, "diterima")}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                          >
                            <Check className="h-4 w-4" />
                            {updatingId === row.id ? "Menyimpan..." : "Terima Jadwal"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStatusTransition(row, "dijadwal_ulang")}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
                          >
                            <CalendarClock className="h-4 w-4" />
                            Jadwal Ulang
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStatusTransition(row, "dibatalkan")}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                          >
                            <XCircle className="h-4 w-4" />
                            Batalkan
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Tahap 2: Diterima / Dijadwal Ulang -> Selesaikan Sesi */}
                    {(row.status === "diterima" || row.status === "dijadwal_ulang") && (
                      <div className="mt-4 space-y-2 rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Ringkasan Hasil Sesi &amp; Tindak Lanjut (Opsional, sebelum menandai selesai)
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="Contoh: Sesi terlaksana, siswa berkomitmen menyusun jadwal belajar."
                            value={replyDrafts[row.id] ?? ""}
                            onChange={(e) =>
                              setReplyDrafts({ ...replyDrafts, [row.id]: e.target.value })
                            }
                            className="min-h-[44px] min-w-[240px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStatusTransition(row, "selesai")}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {updatingId === row.id ? "Menyimpan..." : "Tandai Sesi Selesai"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Tahap 3: Selesai -> Tanpa form jadwal, tawarkan pintasan Catat ke Jurnal */}
                    {row.status === "selesai" && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-sm">
                        <span className="inline-flex items-center gap-2 font-medium text-emerald-900">
                          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                          Sesi konseling telah selesai dilaksanakan.
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSendToJournal(row)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                        >
                          <BookOpen className="h-4 w-4" />
                          Catat ke Jurnal Harian
                        </button>
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
