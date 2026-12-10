import { NextRequest } from "next/server";
import { z } from "zod";
import { NetriIdSchema, SociometrySubmitSchema } from "@/contracts";
import {
  requireGuruSession,
  requireSiswaOrGuruSession,
} from "@/core/api/auth-guard";
import { apiError, apiSuccess, handleRouteError } from "@/core/api/response";
import {
  deleteSociometryResponse,
  getSociometryByClass,
  submitSociometry,
} from "@/core/data/bk-fase3-store";

const DeleteQuerySchema = z.object({
  studentId: NetriIdSchema,
  classId: NetriIdSchema.optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId") || undefined;
    return apiSuccess(await getSociometryByClass(classId));
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = SociometrySubmitSchema.parse(body);

    const auth = await requireSiswaOrGuruSession(request, parsed.studentId);
    if (auth.response) return auth.response;

    const saved = await submitSociometry(parsed);
    return apiSuccess(
      {
        id: saved.id,
        submittedAt: saved.submittedAt,
      },
      201
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const parsed = DeleteQuerySchema.safeParse({
      studentId: searchParams.get("studentId") ?? "",
      classId: searchParams.get("classId") || undefined,
    });
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "studentId sosiometri tidak valid.", 400);
    }

    return apiSuccess(
      await deleteSociometryResponse(parsed.data.studentId, parsed.data.classId)
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
