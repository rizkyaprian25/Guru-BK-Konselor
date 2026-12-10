import { NextRequest } from "next/server";
import { z } from "zod";
import {
  CounselingRequestCreateSchema,
  CounselingRequestStatusSchema,
  CounselingServiceKindSchema,
} from "@/contracts";
import {
  requireGuruSession,
  requireSiswaOrGuruSession,
} from "@/core/api/auth-guard";
import { apiError, apiSuccess, handleRouteError } from "@/core/api/response";
import {
  createCounselingRequest,
  deleteCounselingRequest,
  listCounselingRequests,
  updateCounselingRequest,
} from "@/core/data/bk-store";

const RequestCreateRouteSchema = CounselingRequestCreateSchema.extend({
  status: CounselingRequestStatusSchema.optional(),
  counselorReply: z.string().trim().max(1000).nullable().optional(),
});

const RequestPatchSchema = z.object({
  id: z.string().uuid(),
  status: CounselingRequestStatusSchema.optional(),
  counselorReply: z.string().trim().max(1000).nullable().optional(),
  requestedDatetime: z.string().datetime().optional(),
  location: z.string().trim().min(2).max(80).optional(),
  serviceKind: CounselingServiceKindSchema.optional(),
  studentNote: z.string().trim().min(3).max(1500).optional(),
});

const DeleteIdSchema = z.string().uuid();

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
    const parsed = RequestCreateRouteSchema.parse(body);

    const auth = await requireSiswaOrGuruSession(request, parsed.studentId);
    if (auth.response) return auth.response;

    // Hanya Guru BK yang dapat langsung menentukan status awal/balasan saat membuat jadwal manual
    const guruOptions =
      auth.actor === "guru"
        ? {
            initialStatus: parsed.status ?? "diterima",
            counselorReply: parsed.counselorReply ?? null,
          }
        : undefined;

    const created = await createCounselingRequest(parsed, guruOptions);

    return apiSuccess(
      {
        id: created.id,
        status: created.status,
        requestedDatetime: created.requestedDatetime,
        counselorReply: created.counselorReply ?? null,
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
    const { id, ...patch } = RequestPatchSchema.parse(body);
    if (Object.keys(patch).length === 0) {
      return apiError("VALIDATION_ERROR", "Tidak ada perubahan yang dikirim.", 400);
    }

    const updated = await updateCounselingRequest(id, patch);
    return apiSuccess(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const queryId = new URL(request.url).searchParams.get("id");
    const bodyObj = queryId
      ? null
      : ((await request.json().catch(() => null)) as { id?: unknown } | null);
    const idParsed = DeleteIdSchema.safeParse(queryId ?? bodyObj?.id);
    if (!idParsed.success) {
      return apiError("VALIDATION_ERROR", "ID ajuan konseling tidak valid.", 400);
    }

    const deleted = await deleteCounselingRequest(idParsed.data);
    return apiSuccess(deleted);
  } catch (err) {
    return handleRouteError(err);
  }
}
