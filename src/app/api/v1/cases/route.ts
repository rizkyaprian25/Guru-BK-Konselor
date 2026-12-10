import { NextRequest } from "next/server";
import { z } from "zod";
import { CaseRecordCreateSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import {
  createCaseRecord,
  escalateCaseRecord,
  listCasesAndLetters,
} from "@/core/data/bk-store";

const CasePatchSchema = z.object({
  id: z.string().uuid(),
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
    const parsed = CasePatchSchema.parse(body);
    const updated = await escalateCaseRecord(parsed.id, parsed.followUpStatus);
    return apiSuccess({
      id: updated.id,
      escalationLevel: updated.escalationLevel,
      followUpStatus: updated.followUpStatus,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
