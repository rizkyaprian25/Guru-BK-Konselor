import { NextRequest } from "next/server";
import { z } from "zod";
import { AssessmentTargetGradeSchema, BkDomainSchema, ImuPdSubmitSchema } from "@/contracts";
import {
  requireGuruSession,
  requireSiswaOrGuruSession,
} from "@/core/api/auth-guard";
import {
  apiSuccess,
  handleRouteError,
  parseDeleteUuidFromRequest,
} from "@/core/api/response";
import {
  deleteImuPdResponse,
  getImuPdDataset,
  submitImuPdResponse,
  updateImuPdResponse,
  upsertImuPdItem,
} from "@/core/data/bk-store";

const ResponsePatchSchema = z.object({
  responseId: z.string().uuid(),
  freeTextConcern: z.string().trim().max(2000),
});

const ItemUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  itemNumber: z.number().int().min(1).max(200),
  domain: BkDomainSchema,
  statementText: z.string().trim().min(5).max(500),
  alurCapaian: z.string().trim().max(400),
  materiLayanan: z.string().trim().max(200),
  aspekPerkembangan: z.string().trim().max(150).optional().default(""),
  tataranInternalisasi: z.string().trim().max(500).optional().default(""),
  targetGrade: AssessmentTargetGradeSchema.optional().default("VII"),
  isActive: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSiswaOrGuruSession(request);
    if (auth.response) return auth.response;

    const dataset = await getImuPdDataset();

    // Siswa hanya menerima daftar item angket sesuai tingkat kelasnya (VII / VIII / IX) tanpa membuka data teman
    if (auth.actor === "siswa") {
      const g = auth.siswaSession.gradeLevel;
      const gradeItems = dataset.itemsByGrade?.[g] ?? dataset.items;
      const gradeInstrumentId = dataset.activeInstrumentIds?.[g];
      return apiSuccess({
        items: gradeItems,
        instrumentId: gradeInstrumentId,
        targetGrade: g,
        responses: [],
        classProfiles: [],
      });
    }

    return apiSuccess(dataset);
  } catch (err) {
    return handleRouteError(err);
  }
}

// Menyimpan jawaban IMU-PD siswa (mendukung idempotencyKey sinkronisasi offline)
export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = ImuPdSubmitSchema.parse(body);

    const auth = await requireSiswaOrGuruSession(request, parsed.studentId);
    if (auth.response) return auth.response;

    const saved = await submitImuPdResponse(parsed);

    return apiSuccess(
      {
        id: saved.id,
        analysis: saved.analysis,
        submittedAt: saved.submittedAt,
      },
      201
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

// Menambah/memperbarui butir soal IMU-PD ATAU menyunting catatan konselor pada respons siswa
export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "responseId" in body
    ) {
      const parsedResp = ResponsePatchSchema.parse(body);
      return apiSuccess(
        await updateImuPdResponse(parsedResp.responseId, {
          freeTextConcern: parsedResp.freeTextConcern,
        })
      );
    }

    const parsed = ItemUpsertSchema.parse(body);
    const item = await upsertImuPdItem(parsed);
    return apiSuccess(item);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const idRes = await parseDeleteUuidFromRequest(request, "respons IMU-PD");
    if ("response" in idRes) return idRes.response;

    return apiSuccess(await deleteImuPdResponse(idRes.id));
  } catch (err) {
    return handleRouteError(err);
  }
}
