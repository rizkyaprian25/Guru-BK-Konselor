import { NextRequest } from "next/server";
import { z } from "zod";
import { WarningLetterCreateSchema, WarningLetterTypeSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import {
  apiError,
  apiSuccess,
  handleRouteError,
  parseDeleteUuidFromRequest,
} from "@/core/api/response";
import {
  createWarningLetter,
  deleteWarningLetter,
  listCasesAndLetters,
  updateWarningLetter,
} from "@/core/data/bk-store";

const WarningLetterPatchSchema = z.object({
  id: z.string().uuid(),
  letterType: WarningLetterTypeSchema.optional(),
  issuedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  parentName: z.string().trim().max(160).nullable().optional(),
  parentAddress: z.string().trim().max(400).nullable().optional(),
  appointmentDatetime: z.string().datetime().nullable().optional(),
  appointmentLocation: z.string().trim().max(160).nullable().optional(),
  reasonSummary: z.string().trim().min(5).max(1500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const { letters } = await listCasesAndLetters();
    return apiSuccess(letters);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = WarningLetterCreateSchema.parse(body);
    const created = await createWarningLetter(parsed);
    return apiSuccess(created, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const { id, ...patch } = WarningLetterPatchSchema.parse(body);
    if (Object.keys(patch).length === 0) {
      return apiError("VALIDATION_ERROR", "Tidak ada perubahan surat yang dikirim.", 400);
    }

    return apiSuccess(await updateWarningLetter(id, patch));
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const idRes = await parseDeleteUuidFromRequest(request, "arsip surat");
    if ("response" in idRes) return idRes.response;

    return apiSuccess(await deleteWarningLetter(idRes.id));
  } catch (err) {
    return handleRouteError(err);
  }
}
