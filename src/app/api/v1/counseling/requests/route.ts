import { NextRequest } from "next/server";
import { z } from "zod";
import {
  CounselingRequestCreateSchema,
  CounselingRequestStatusSchema,
} from "@/contracts";
import {
  requireGuruSession,
  requireSiswaOrGuruSession,
} from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import {
  createCounselingRequest,
  listCounselingRequests,
  updateCounselingRequestStatus,
} from "@/core/data/bk-store";

const RequestStatusPatchSchema = z.object({
  id: z.string().uuid(),
  status: CounselingRequestStatusSchema,
  counselorReply: z.string().trim().max(1000).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    return apiSuccess(await listCounselingRequests());
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = CounselingRequestCreateSchema.parse(body);

    const auth = await requireSiswaOrGuruSession(request, parsed.studentId);
    if (auth.response) return auth.response;

    const created = await createCounselingRequest(parsed);

    return apiSuccess(
      {
        id: created.id,
        status: created.status,
        requestedDatetime: created.requestedDatetime,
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
    const parsed = RequestStatusPatchSchema.parse(body);
    const updated = await updateCounselingRequestStatus(
      parsed.id,
      parsed.status,
      parsed.counselorReply
    );
    return apiSuccess({
      id: updated.id,
      status: updated.status,
      counselorReply: updated.counselorReply ?? null,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
