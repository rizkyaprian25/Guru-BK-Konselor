import type { NetriStudent } from "@/contracts";

// Mesin Sosiometri & Generator Sosiogram SVG Murni (0 dependensi grafik berat)

export interface SociometryRawResponse {
  studentId: string;
  positivePeerIds: string[];
  negativePeerIds: string[];
  positiveReason?: string;
  negativeReason?: string;
  submittedAt: string;
}

export type SocialStatusCategory =
  | "Populer / Bintang"
  | "Normal"
  | "Terisolir / Perlu Pendampingan"
  | "Kontroversial";

export interface SociogramNode {
  studentId: string;
  fullName: string;
  shortName: string;
  chosenCount: number;
  rejectedCount: number;
  mutualCount: number;
  statusCategory: SocialStatusCategory;
  chosenPeerNames: string[];
  rejectedPeerNames: string[];
  x: number;
  y: number;
}

export interface SociogramEdge {
  fromId: string;
  toId: string;
  kind: "positive" | "negative";
  isMutual: boolean;
}

export interface ClassSociogramResult {
  classId: string;
  respondentCount: number;
  totalStudents: number;
  nodes: SociogramNode[];
  edges: SociogramEdge[];
  isolateAlerts: SociogramNode[];
}

// Menghitung matriks pilihan positif/negatif, pasangan timbal-balik, kategori sosial siswa,
// serta koordinat lingkaran simetris untuk SVG Sosiogram 560x400
export function buildClassSociogram(
  classId: string,
  classStudents: readonly NetriStudent[],
  responses: readonly SociometryRawResponse[]
): ClassSociogramResult {
  const studentMap = new Map(classStudents.map((s) => [s.id, s]));
  const responseMap = new Map(responses.map((r) => [r.studentId, r]));

  const chosenBy = new Map<string, number>();
  const rejectedBy = new Map<string, number>();
  const edges: SociogramEdge[] = [];

  for (const s of classStudents) {
    chosenBy.set(s.id, 0);
    rejectedBy.set(s.id, 0);
  }

  for (const resp of responses) {
    if (!studentMap.has(resp.studentId)) continue;

    for (const targetId of resp.positivePeerIds) {
      if (targetId === resp.studentId || !studentMap.has(targetId)) continue;
      chosenBy.set(targetId, (chosenBy.get(targetId) ?? 0) + 1);
      const targetResp = responseMap.get(targetId);
      const isMutual = Boolean(targetResp?.positivePeerIds.includes(resp.studentId));
      edges.push({ fromId: resp.studentId, toId: targetId, kind: "positive", isMutual });
    }

    for (const targetId of resp.negativePeerIds) {
      if (targetId === resp.studentId || !studentMap.has(targetId)) continue;
      rejectedBy.set(targetId, (rejectedBy.get(targetId) ?? 0) + 1);
      edges.push({ fromId: resp.studentId, toId: targetId, kind: "negative", isMutual: false });
    }
  }

  const centerX = 280;
  const centerY = 200;
  const radius = 142;
  const count = Math.max(1, classStudents.length);

  const nodes: SociogramNode[] = classStudents.map((s, idx) => {
    const angle = (2 * Math.PI * idx) / count - Math.PI / 2;
    const x = Math.round(centerX + radius * Math.cos(angle));
    const y = Math.round(centerY + radius * Math.sin(angle));

    const chosenCount = chosenBy.get(s.id) ?? 0;
    const rejectedCount = rejectedBy.get(s.id) ?? 0;
    const resp = responseMap.get(s.id);

    const mutualCount = edges.filter(
      (e) => e.fromId === s.id && e.kind === "positive" && e.isMutual
    ).length;

    let statusCategory: SocialStatusCategory = "Normal";
    if (chosenCount === 0 && (rejectedCount >= 1 || responses.length >= 2)) {
      statusCategory = "Terisolir / Perlu Pendampingan";
    } else if (chosenCount >= 2 && rejectedCount >= 2) {
      statusCategory = "Kontroversial";
    } else if (chosenCount >= 2 && rejectedCount <= 1) {
      statusCategory = "Populer / Bintang";
    }

    const chosenPeerNames = (resp?.positivePeerIds ?? [])
      .map((id) => studentMap.get(id)?.fullName)
      .filter((name): name is string => Boolean(name));

    const rejectedPeerNames = (resp?.negativePeerIds ?? [])
      .map((id) => studentMap.get(id)?.fullName)
      .filter((name): name is string => Boolean(name));

    return {
      studentId: s.id,
      fullName: s.fullName,
      shortName: s.fullName.split(" ")[0],
      chosenCount,
      rejectedCount,
      mutualCount,
      statusCategory,
      chosenPeerNames,
      rejectedPeerNames,
      x,
      y,
    };
  });

  const isolateAlerts = nodes.filter(
    (n) => n.statusCategory === "Terisolir / Perlu Pendampingan"
  );

  return {
    classId,
    respondentCount: responses.filter((r) => studentMap.has(r.studentId)).length,
    totalStudents: classStudents.length,
    nodes,
    edges,
    isolateAlerts,
  };
}
