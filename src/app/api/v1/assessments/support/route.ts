import { NextRequest } from "next/server";
import {
  SupportAssessmentSubmitSchema,
  SupportInstrumentTypeSchema,
} from "@/contracts";
import { requireSiswaOrGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import { getSupportItemsByType } from "@/core/domain/smp-instruments";
import {
  listSupportAssessments,
  submitSupportAssessment,
} from "@/core/data/bk-fase3-store";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSiswaOrGuruSession(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const rawType = searchParams.get("type");
    const parsedType = rawType
      ? SupportInstrumentTypeSchema.parse(rawType)
      : undefined;

    const itemsPayload = parsedType
      ? getSupportItemsByType(parsedType)
      : {
          riasec: getSupportItemsByType("riasec"),
          vak: getSupportItemsByType("vak"),
          multiple_intelligence: getSupportItemsByType("multiple_intelligence"),
          personality: getSupportItemsByType("personality"),
        };

    // Siswa hanya menerima bank butir tes; daftar rekap respons seluruh siswa khusus Guru BK
    if (auth.actor === "siswa") {
      return apiSuccess({
        items: itemsPayload,
        responses: [],
      });
    }

    const responses = await listSupportAssessments(parsedType);

    return apiSuccess({
      items: itemsPayload,
      responses,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = SupportAssessmentSubmitSchema.parse(body);

    const auth = await requireSiswaOrGuruSession(request, parsed.studentId);
    if (auth.response) return auth.response;

    const saved = await submitSupportAssessment(parsed);

    return apiSuccess(
      {
        id: saved.id,
        result: saved.result,
        submittedAt: saved.submittedAt,
      },
      201
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
