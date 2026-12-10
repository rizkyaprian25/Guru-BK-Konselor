"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import type { NetriClass } from "@/contracts";
import type { ClassSociogramResult, SociogramNode } from "@/core/domain/sociometry-engine";
import { exportDocumentToDocx } from "@/core/documents/docx-exporter";
import { buildDocumentMeta, type SchoolSettingsBundle } from "@/core/documents/kop-helper";
import { PaperPreview } from "@/components/documents/paper-preview";
import { ErrorState, LoadingSkeleton } from "@/components/ui/screen-states";

function getStatusBadgeClass(status: SociogramNode["statusCategory"]): string {
  switch (status) {
    case "Populer / Bintang":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
    case "Terisolir / Perlu Pendampingan":
      return "bg-red-500/15 text-red-700 dark:text-red-300";
    case "Kontroversial":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
    default:
      return "bg-[var(--surface-muted)] text-[var(--text-secondary)]";
  }
}

// Halaman Sosiometri & Sosiogram SVG Interaktif Murni (0 library berat) + Kartu Individu
export default function GuruSosiometriPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [sociogram, setSociogram] = useState<ClassSociogramResult | null>(null);
  const [schoolBundle, setSchoolBundle] = useState<SchoolSettingsBundle | null>(null);

  const loadData = useCallback(async (classId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = classId ? `?classId=${encodeURIComponent(classId)}` : "";
      const [resSoc, resSch] = await Promise.all([
        fetch(`/api/v1/sociometry${qs}`),
        fetch("/api/v1/school"),
      ]);
      const [jsonSoc, jsonSch] = await Promise.all([resSoc.json(), resSch.json()]);
      if (!jsonSoc.success || !jsonSch.success) {
        throw new Error("Gagal memuat data sosiometri.");
      }
      setClasses(jsonSoc.data.classes);
      setSelectedClassId(jsonSoc.data.selectedClass.id);
      setSociogram(jsonSoc.data.sociogram);
      setSchoolBundle(jsonSch.data);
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
  const nodeMap = new Map(sociogram.nodes.map((n) => [n.studentId, n]));
  const docMeta = buildDocumentMeta(schoolBundle);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sosiometri &amp; Sosiogram Kelas SMP</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Pemetaan dinamika pertemanan, deteksi siswa terisolir, serta kartu individu
            sosiometri.
          </p>
        </div>

        <select
          value={selectedClassId}
          onChange={(e) => void loadData(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-sm font-semibold"
        >
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              Kelas {cls.name}
            </option>
          ))}
        </select>
      </div>

      {sociogram.isolateAlerts.length > 0 && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Deteksi Siswa Terisolir di Kelas {activeClass?.name}:</strong>{" "}
            {sociogram.isolateAlerts.map((a) => a.fullName).join(", ")} — disarankan
            pendampingan integrasi sosial / konseling kelompok.
          </div>
        </div>
      )}

      {/* Sosiogram SVG Murni + Tabel Status Sosial */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 lg:col-span-6">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-bold">Sosiogram Interaksi Kelas {activeClass?.name}</span>
            <span className="text-[var(--text-secondary)]">
              Responden: {sociogram.respondentCount}/{sociogram.totalStudents} siswa
            </span>
          </div>
          <div className="mb-3 flex flex-wrap gap-3 text-[11px] text-[var(--text-secondary)]">
            <span>● Garis Hijau Tebal: Pilihan Timbal Balik</span>
            <span>● Garis Teal: Pilihan Teman</span>
            <span>● Garis Merah Putus: Penolakan</span>
          </div>

          <svg
            viewBox="0 0 560 400"
            className="h-auto w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]"
            role="img"
            aria-label={`Diagram sosiogram kelas ${activeClass?.name ?? ""}`}
          >
            <defs>
              <marker id="arrow-pos" markerWidth="8" markerHeight="8" refX="18" refY="3" orient="auto">
                <path d="M0,0 L0,6 L8,3 z" fill="#0f766e" />
              </marker>
              <marker id="arrow-neg" markerWidth="8" markerHeight="8" refX="18" refY="3" orient="auto">
                <path d="M0,0 L0,6 L8,3 z" fill="#dc2626" />
              </marker>
            </defs>

            {sociogram.edges.map((edge, idx) => {
              const from = nodeMap.get(edge.fromId);
              const to = nodeMap.get(edge.toId);
              if (!from || !to) return null;

              const isNeg = edge.kind === "negative";
              return (
                <line
                  key={`${edge.fromId}-${edge.toId}-${idx}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={isNeg ? "#dc2626" : edge.isMutual ? "#059669" : "#0f766e"}
                  strokeWidth={edge.isMutual ? 2.8 : 1.6}
                  strokeDasharray={isNeg ? "5,4" : undefined}
                  markerEnd={isNeg ? "url(#arrow-neg)" : "url(#arrow-pos)"}
                  opacity={0.8}
                />
              );
            })}

            {sociogram.nodes.map((node) => {
              const isIsolate = node.statusCategory === "Terisolir / Perlu Pendampingan";
              const isPop = node.statusCategory === "Populer / Bintang";
              return (
                <g key={node.studentId} transform={`translate(${node.x}, ${node.y})`}>
                  <circle
                    r={24}
                    fill={isIsolate ? "#fef2f2" : isPop ? "#ccfbf1" : "#ffffff"}
                    stroke={isIsolate ? "#dc2626" : "#0f766e"}
                    strokeWidth={2.2}
                  />
                  <text
                    textAnchor="middle"
                    dy="3"
                    fontSize="11"
                    fontWeight="700"
                    fill="#0f1f1c"
                  >
                    {node.shortName}
                  </text>
                  <text textAnchor="middle" dy="38" fontSize="10" fill="#475b56">
                    +{node.chosenCount} / -{node.rejectedCount}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>

        <section className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 lg:col-span-6">
          <h2 className="mb-3 text-sm font-bold">Matriks Status Sosial Siswa</h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] uppercase text-[var(--text-secondary)]">
                <th className="py-2 pr-2">Nama Siswa</th>
                <th className="py-2 pr-2 text-center">Dipilih</th>
                <th className="py-2 pr-2 text-center">Ditolak</th>
                <th className="py-2">Kategori Sosial</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {sociogram.nodes.map((n) => (
                <tr key={n.studentId}>
                  <td className="py-2.5 pr-2 font-semibold">{n.fullName}</td>
                  <td className="py-2.5 pr-2 text-center font-bold tabular-nums">{n.chosenCount}</td>
                  <td className="py-2.5 pr-2 text-center tabular-nums">{n.rejectedCount}</td>
                  <td className="py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(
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
        </section>
      </div>

      <PaperPreview
        title={`LAPORAN SOSIOGRAM & KARTU SOSIOMETRI KELAS ${activeClass?.name ?? ""}`}
        subtitle={`TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`}
        kop={docMeta.kop}
        signature={docMeta.signature}
        initialPaperSize={docMeta.printSettings.paperSize}
        onExportDocx={async (paperSize, cityAndDate) => {
          await exportDocumentToDocx({
            filename: `Sosiometri_Kelas_${activeClass?.name ?? "SMP"}`,
            paperSize,
            kop: {
              agencyLine1: docMeta.kop.agencyLine1,
              agencyLine2: docMeta.kop.agencyLine2,
              schoolName: docMeta.kop.schoolName,
              schoolAddress: docMeta.kop.addressLine,
              schoolContact: docMeta.kop.contactLine,
            },
            documentTitle: `LAPORAN SOSIOMETRI KELAS ${activeClass?.name ?? ""}`,
            documentSubtitle: `TAHUN AJARAN ${schoolBundle.netriSchool.activeAcademicYear}`,
            paragraphs: [],
            table: {
              headers: ["Nama Siswa", "Dipilih", "Ditolak", "Memilih Teman", "Kategori Sosial"],
              rows: sociogram.nodes.map((n) => [
                n.fullName,
                String(n.chosenCount),
                String(n.rejectedCount),
                n.chosenPeerNames.join(", ") || "-",
                n.statusCategory,
              ]),
            },
            signature: {
              ...docMeta.signature,
              cityAndDate,
            },
          });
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
            {sociogram.nodes.map((n, i) => (
              <tr key={n.studentId}>
                <td>{i + 1}</td>
                <td>{n.fullName}</td>
                <td>{n.chosenCount}</td>
                <td>{n.rejectedCount}</td>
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
