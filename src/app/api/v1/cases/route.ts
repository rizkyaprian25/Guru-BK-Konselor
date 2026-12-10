import { NextRequest } from "next/server";
import { z } from "zod";
import { CaseRecordCreateSchema, EscalationLevelSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import {
  apiError,
  apiSuccess,
  handleRouteError,
  parseDeleteUuidFromRequest,
} from "@/core/api/response";
import {
  createCaseRecord,
  deleteCaseRecord,
  escalateCaseRecord,
  listCasesAndLetters,
  updateCaseRecord,
} from "@/core/data/bk-store";

const CasePatchSchema = z.object({
  id: z.string().uuid(),
  incidentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  caseCategory: z.string().trim().min(2).max(80).optional(),
  chronology: z.string().trim().min(5).max(3000).optional(),
  escalationLevel: EscalationLevelSchema.optional(),
  followUpStatus: z.enum(["aktif", "dipantau", "selesai"]).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    return apiSuccess(await listCasesAndLetters());
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = CaseRecordCreateSchema.parse(body);
    const created = await createCaseRecord(parsed);
    return apiSuccess(
      {
        id: created.id,
        escalationLevel: created.escalationLevel,
        followUpStatus: created.followUpStatus,
      },
      201
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const { id, ...patch } = CasePatchSchema.parse(body);

    // Kompatibilitas mundur: bila hanya `{ id }` dikirim, naikkan tahap eskalasi
    const hasEditFields =
      patch.incidentDate !== undefined ||
      patch.caseCategory !== undefined ||
      patch.chronology !== undefined ||
      patch.escalationLevel !== undefined ||
      patch.followUpStatus !== undefined;

    const updated = hasEditFields
      ? await updateCaseRecord(id, patch)
      : await escalateCaseRecord(id);

    return apiSuccess(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const idRes = await parseDeleteUuidFromRequest(request, "catatan kasus");
    if ("response" in idRes) return idRes.response;

    return apiSuccess(await deleteCaseRecord(idRes.id));
  } catch (err) {
    return handleRouteError(err);
  }
}
