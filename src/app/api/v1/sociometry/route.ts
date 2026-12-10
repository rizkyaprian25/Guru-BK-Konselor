import { NextRequest } from "next/server";
import { SociometrySubmitSchema } from "@/contracts";
import {
  requireGuruSession,
  requireSiswaOrGuruSession,
} from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import {
  getSociometryByClass,
  submitSociometry,
} from "@/core/data/bk-fase3-store";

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
