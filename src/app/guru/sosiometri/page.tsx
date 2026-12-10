"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, FileDown, Trash2 } from "lucide-react";
import type { NetriClass } from "@/contracts";
import type { ClassSociogramResult, SociogramNode } from "@/core/domain/sociometry-engine";
import { exportDocumentToDocx, type PaperOrientation } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { cachedFetchJson } from "@/core/offline/client-cache";
import { PaperPreview } from "@/components/documents/paper-preview";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";
import { useToast } from "@/components/ui/toast-provider";

function getStatusBadgeClass(status: SociogramNode["statusCategory"]): string {
  switch (status) {
    case "Populer / Bintang":
      return "border border-emerald-200 bg-emerald-50 text-emerald-800";
    case "Terisolir / Perlu Pendampingan":
      return "border border-rose-200 bg-rose-50 text-rose-800";
    case "Kontroversial":
      return "border border-amber-200 bg-amber-50 text-amber-800";
    default:
      return "border border-slate-200 bg-slate-100 text-slate-700";
  }
}

// Halaman Sosiometri & Sosiogram SVG Skala Penuh (Mendukung 40+ Siswa Per Kelas tanpa Tumpukan Teks)
export default function GuruSosiometriPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [sociogram, setSociogram] = useState<ClassSociogramResult | null>(null);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);
  const [focusedStudentId, setFocusedStudentId] = useState<string | null>(null);
  const [confirmResetStudentId, setConfirmResetStudentId] = useState<string | null>(null);
  const [resettingStudent, setResettingStudent] = useState(false);

  const loadData = useCallback(async (classId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = classId ? `?classId=${encodeURIComponent(classId)}` : "";
      const [resSoc, jsonSch] = await Promise.all([
        fetch(`/api/v1/sociometry${qs}`),
        cachedFetchJson<{ success: boolean; data: SchoolSettingsBundle }>("/api/v1/school"),
      ]);
      const jsonSoc = await resSoc.json();
      if (!jsonSoc.success || !jsonSch.success) {
        throw new Error("Gagal memuat data sosiometri.");
      }
      setClasses(jsonSoc.data.classes);
      setSelectedClassId(jsonSoc.data.selectedClass.id);
      setSociogram(jsonSoc.data.sociogram);
      setSchoolBundle(jsonSch.data);
      setFocusedStudentId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !sociogram || !schoolBundle) {
    return (
      <ErrorState
        message={error ?? "Data sosiometri tidak tersedia."}
        onRetry={() => void loadData(selectedClassId || undefined)}
      />
    );
  }

  const activeClass = classes.find((c) => c.id === selectedClassId);
  const docMeta = buildDocumentMeta(schoolBundle);

  // Hitung ulang koordinat SVG lapang (760x760) agar kelas berisi 40 siswa tetap terbaca rapi
  const svgSize = 760;
  const center = svgSize / 2;
  const ringRadius = sociogram.nodes.length > 20 ? 310 : 240;
  const nodeRadius = sociogram.nodes.length > 20 ? 15 : 22;

  const positionedNodes = sociogram.nodes.map((node, index) => {
    const count = Math.max(1, sociogram.nodes.length);
    const angle = (2 * Math.PI * index) / count - Math.PI / 2;
    return {
      ...node,
      indexNo: index + 1,
      px: Math.round(center + ringRadius * Math.cos(angle)),
      py: Math.round(center + ringRadius * Math.sin(angle)),
    };
  });

  const posMap = new Map(positionedNodes.map((n) => [n.studentId, n]));
  const focusedNode = positionedNodes.find((n) => n.studentId === focusedStudentId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sosiometri & Sosiogram Kelas SMP"
        description="Pemetaan dinamika relasi pertemanan kelas, deteksi siswa terisolir, kartu individu siswa, dan ekspor matriks resmi."
        guide={{
          title: "Cara Membaca Sosiogram & Kartu Individu",
          steps: [
            "Pilih kelas di pojok kanan atas untuk melihat peta lingkaran relasi pertemanan kelas.",
            "Klik nomor siswa di grafik atau baris pada matriks untuk menampilkan Kartu Individu Sosiometri.",
            "Klik Unduh Kartu Siswa (.docx) untuk mencetak rekap individu atau gunakan Pratinjau di bawah untuk laporan satu kelas.",
          ],
        }}
        actions={
          <select
            aria-label="Pilih Kelas Sosiometri"
            value={selectedClassId}
            onChange={(e) => void loadData(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-[var(--brand-primary)]"
          >
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                Kelas {cls.name} ({cls.studentCount} siswa)
              </option>
            ))}
          </select>
        }
      />

      {sociogram.isolateAlerts.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Catatan Pendampingan Sosial ({activeClass?.name}):</strong>{" "}
            {sociogram.isolateAlerts.length} siswa tercatat belum menerima pilihan teman (
            {sociogram.isolateAlerts
              .slice(0, 6)
              .map((a) => a.fullName)
              .join(", ")}
            {sociogram.isolateAlerts.length > 6 ? `, +${sociogram.isolateAlerts.length - 6} lainnya` : ""}
            ).
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kanvas Sosiogram SVG */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-bold text-slate-900">
              Sosiogram Kelas {activeClass?.name}
            </span>
            <span className="font-medium text-slate-500">
              Responden: {sociogram.respondentCount}/{sociogram.totalStudents} siswa
            </span>
          </div>
          <div className="mb-3 flex flex-wrap gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-600" /> Timbal Balik
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-blue-700" /> Pilihan Teman
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-600" /> Dihindari
            </span>
            <span className="text-slate-400">• Klik nomor siswa untuk sorot relasi</span>
          </div>

          <svg
            viewBox={`0 0 ${svgSize} ${svgSize}`}
            className="h-auto w-full rounded-xl border border-slate-200 bg-slate-50"
            role="img"
            aria-label={`Diagram sosiogram kelas ${activeClass?.name ?? ""}`}
          >
            <defs>
              <marker id="arrow-pos" markerWidth="8" markerHeight="8" refX="16" refY="3" orient="auto">
                <path d="M0,0 L0,6 L8,3 z" fill="#1e40af" />
              </marker>
              <marker id="arrow-neg" markerWidth="8" markerHeight="8" refX="16" refY="3" orient="auto">
                <path d="M0,0 L0,6 L8,3 z" fill="#dc2626" />
              </marker>
            </defs>

            {sociogram.edges.map((edge, idx) => {
              const from = posMap.get(edge.fromId);
              const to = posMap.get(edge.toId);
              if (!from || !to) return null;

              const isRelated =
                !focusedStudentId ||
                edge.fromId === focusedStudentId ||
                edge.toId === focusedStudentId;
              const isNeg = edge.kind === "negative";

              return (
                <line
                  key={`${edge.fromId}-${edge.toId}-${idx}`}
                  x1={from.px}
                  y1={from.py}
                  x2={to.px}
                  y2={to.py}
                  stroke={isNeg ? "#dc2626" : edge.isMutual ? "#059669" : "#1e40af"}
                  strokeWidth={edge.isMutual ? 2.6 : 1.5}
                  strokeDasharray={isNeg ? "5,4" : undefined}
                  markerEnd={isNeg ? "url(#arrow-neg)" : "url(#arrow-pos)"}
                  opacity={isRelated ? 0.88 : 0.14}
                />
              );
            })}

            {positionedNodes.map((node) => {
              const isIsolate = node.statusCategory === "Terisolir / Perlu Pendampingan";
              const isPop = node.statusCategory === "Populer / Bintang";
              const isSelected = focusedStudentId === node.studentId;

              return (
                <g
                  key={node.studentId}
                  transform={`translate(${node.px}, ${node.py})`}
                  onClick={() =>
                    setFocusedStudentId((prev) =>
                      prev === node.studentId ? null : node.studentId
                    )
                  }
                  style={{ cursor: "pointer" }}
                >
                  <circle
                    r={isSelected ? nodeRadius + 3 : nodeRadius}
                    fill={
                      isSelected
                        ? "#1e40af"
                        : isIsolate
                          ? "#fef2f2"
                          : isPop
                            ? "#dcfce7"
                            : "#ffffff"
                    }
                    stroke={isIsolate ? "#dc2626" : isPop ? "#059669" : "#1e40af"}
                    strokeWidth={isSelected ? 3 : 1.8}
                  />
                  <text
                    textAnchor="middle"
                    dy="4"
                    fontSize={positionedNodes.length > 20 ? "11" : "12"}
                    fontWeight="700"
                    fill={isSelected ? "#ffffff" : "#0f172a"}
                  >
                    {positionedNodes.length > 16 ? String(node.indexNo) : node.shortName}
                  </text>
                </g>
              );
            })}
          </svg>

          {focusedNode && (
            <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-slate-800">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-[var(--brand-primary)]">
                    Kartu Individu Sosiometri
                  </div>
                  <div className="mt-0.5 text-base font-bold text-slate-900">
                    #{focusedNode.indexNo} {focusedNode.fullName}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await exportDocumentToDocx({
                        filename: `Kartu_Sosiometri_${focusedNode.fullName.replace(/\s+/g, "_")}`,
                        paperSize: docMeta.printSettings.paperSize,
                        kop: {
                          agencyLine1: docMeta.kop.agencyLine1,
                          agencyLine2: docMeta.kop.agencyLine2,
                          schoolName: docMeta.kop.schoolName,
                          schoolAddress: docMeta.kop.addressLine,
                          schoolContact: docMeta.kop.contactLine,
                          agencyLogoDataUri: docMeta.kop.agencyLogoDataUri,
                          schoolLogoDataUri: docMeta.kop.schoolLogoDataUri,
                        },
                        documentTitle: "KARTU INDIVIDU SOSIOMETRI PESERTA DIDIK",
                        documentSubtitle: `KELAS ${activeClass?.name ?? ""} — TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`,
                        blocks: [
                          {
                            type: "paragraph",
                            heading: "Identitas & Status Sosial",
                            body: `Nama: ${focusedNode.fullName} | Nomor Urut: #${focusedNode.indexNo} | Status Kategori: ${focusedNode.statusCategory}.`,
                          },
                          {
                            type: "paragraph",
                            heading: "Analisis Pilihan Teman",
                            body: `Dipilih oleh teman: ${focusedNode.chosenCount} kali | Ditolak/dihindari: ${focusedNode.rejectedCount} kali | Teman yang dipilih: ${focusedNode.chosenPeerNames.join(", ") || "Belum memilih"}.`,
                          },
                        ],
                        signature: {
                          ...docMeta.signature,
                          cityAndDate: `${schoolBundle.netriSchool.districtCity}, ${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}`,
                        },
                      });
                      toast.success("Kartu Individu Sosiometri (.docx) berhasil diunduh.");
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
                  >
                    <FileDown className="h-4 w-4" />
                    Unduh Kartu (.docx)
                  </button>
                  {focusedNode.chosenPeerNames.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmResetStudentId(
                          confirmResetStudentId === focusedNode.studentId
                            ? null
                            : focusedNode.studentId
                        )
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Reset Isian
                    </button>
                  )}
                </div>
              </div>
              {confirmResetStudentId === focusedNode.studentId && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-950">
                  <span>
                    Hapus isian sosiometri milik <strong>{focusedNode.fullName}</strong> agar dapat mengisi ulang?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={resettingStudent}
                      onClick={() => setConfirmResetStudentId(null)}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-700"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={resettingStudent}
                      onClick={async () => {
                        setResettingStudent(true);
                        try {
                          const res = await fetch(
                            `/api/v1/sociometry?studentId=${encodeURIComponent(focusedNode.studentId)}&classId=${encodeURIComponent(selectedClassId)}`,
                            { method: "DELETE" }
                          );
                          const json = await res.json();
                          if (!res.ok || !json.success) {
                            throw new Error(json.error?.message || "Gagal mereset isian sosiometri.");
                          }
                          setConfirmResetStudentId(null);
                          toast.success(`Isian sosiometri ${focusedNode.fullName} berhasil dihapus.`);
                          await loadData(selectedClassId);
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Gagal mereset isian.");
                        } finally {
                          setResettingStudent(false);
                        }
                      }}
                      className="min-h-[36px] rounded-lg bg-rose-600 px-3 font-semibold text-white hover:bg-rose-700"
                    >
                      {resettingStudent ? "Menghapus..." : "Ya, Hapus"}
                    </button>
                  </div>
                </div>
              )}
              <div className="mt-2">
                Dipilih: <strong>{focusedNode.chosenCount}x</strong> • Ditolak:{" "}
                <strong>{focusedNode.rejectedCount}x</strong> • Status:{" "}
                <strong>{focusedNode.statusCategory}</strong>
              </div>
              <div className="mt-1 text-slate-600">
                Memilih teman: {focusedNode.chosenPeerNames.join(", ") || "Belum memilih"}
              </div>
            </div>
          )}
        </section>

        {/* Tabel Status Sosial */}
        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Matriks Status Sosial ({positionedNodes.length} Siswa)
          </h2>
          <div className="max-h-[540px] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-2">No</th>
                  <th className="py-2.5 pr-2">Nama Siswa</th>
                  <th className="py-2.5 pr-2 text-center">Dipilih</th>
                  <th className="py-2.5 pr-2 text-center">Ditolak</th>
                  <th className="py-2.5">Kategori Sosial</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {positionedNodes.map((n) => (
                  <tr
                    key={n.studentId}
                    onClick={() => setFocusedStudentId(n.studentId)}
                    className={`cursor-pointer hover:bg-slate-50 ${
                      focusedStudentId === n.studentId ? "bg-blue-50/60" : ""
                    }`}
                  >
                    <td className="py-2.5 pr-2 font-mono text-xs text-slate-500">{n.indexNo}</td>
                    <td className="py-2.5 pr-2 font-semibold text-slate-900">{n.fullName}</td>
                    <td className="py-2.5 pr-2 text-center font-bold tabular-nums text-slate-800">
                      {n.chosenCount}
                    </td>
                    <td className="py-2.5 pr-2 text-center tabular-nums text-slate-600">
                      {n.rejectedCount}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(
                          n.statusCategory
                        )}`}
                      >
                        {n.statusCategory}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <PaperPreview
        title={`LAPORAN SOSIOGRAM & KARTU SOSIOMETRI KELAS ${activeClass?.name ?? ""}`}
        subtitle={`TAHUN PELAJARAN ${schoolBundle.netriSchool.activeAcademicYear} — SEMESTER ${schoolBundle.netriSchool.activeSemester}`}
        kop={docMeta.kop}
        signature={docMeta.signature}
        initialPaperSize={docMeta.printSettings.paperSize}
        onExportDocx={async (
          paperSize,
          cityAndDate,
          orientation: PaperOrientation = "portrait"
        ) => {
          await exportDocumentToDocx({
            filename: `Sosiometri_Kelas_${activeClass?.name ?? "SMP"}`,
            paperSize,
            orientation,
            kop: {
              agencyLine1: docMeta.kop.agencyLine1,
              agencyLine2: docMeta.kop.agencyLine2,
              schoolName: docMeta.kop.schoolName,
              schoolAddress: docMeta.kop.addressLine,
              schoolContact: docMeta.kop.contactLine,
              agencyLogoDataUri: docMeta.kop.agencyLogoDataUri,
              schoolLogoDataUri: docMeta.kop.schoolLogoDataUri,
            },
            documentTitle: `LAPORAN SOSIOMETRI KELAS ${activeClass?.name ?? ""}`,
            documentSubtitle: `TAHUN PELAJARAN ${schoolBundle.netriSchool.activeAcademicYear}`,
            blocks: [
              {
                type: "paragraph",
                heading: "Ringkasan Dinamika Kelas",
                body: `Jumlah siswa terdaftar pada rombongan belajar ${activeClass?.name ?? ""} sebanyak ${sociogram.totalStudents} peserta didik dengan tingkat partisipasi responden saat ini ${sociogram.respondentCount} siswa.`,
              },
              {
                type: "table",
                headers: ["No", "Nama Siswa", "Dipilih", "Ditolak", "Teman yang Dipilih", "Kategori Sosial"],
                rows: positionedNodes.map((n) => [
                  String(n.indexNo),
                  n.fullName,
                  String(n.chosenCount),
                  String(n.rejectedCount),
                  n.chosenPeerNames.join(", ") || "-",
                  n.statusCategory,
                ]),
              },
            ],
            signature: {
              ...docMeta.signature,
              cityAndDate,
            },
          });
          toast.success("Laporan Sosiometri (.docx) berhasil diunduh.");
        }}
      >
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Nama Siswa</th>
              <th>Dipilih</th>
              <th>Ditolak</th>
              <th>Teman yang Dipilih</th>
              <th>Status Sosial</th>
            </tr>
          </thead>
          <tbody>
            {positionedNodes.map((n) => (
              <tr key={n.studentId}>
                <td>{n.indexNo}</td>
                <td>{n.fullName}</td>
                <td style={{ textAlign: "center" }}>{n.chosenCount}</td>
                <td style={{ textAlign: "center" }}>{n.rejectedCount}</td>
                <td>{n.chosenPeerNames.join(", ") || "-"}</td>
                <td>{n.statusCategory}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>
    </div>
  );
}
