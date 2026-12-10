import { NextRequest } from "next/server";
import { z } from "zod";
import { ServiceEvaluationSubmitSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import {
  apiError,
  apiSuccess,
  handleRouteError,
  parseDeleteUuidFromRequest,
} from "@/core/api/response";
import {
  deleteServiceEvaluation,
  listServiceEvaluations,
  submitServiceEvaluation,
  updateServiceEvaluation,
} from "@/core/data/bk-fase3-store";
import { checkRateLimit } from "@/core/security/rate-limit";

const EvaluationPatchSchema = z.object({
  id: z.string().uuid(),
  respondentLabel: z.string().trim().min(2).max(120).optional(),
  averageScore: z.number().min(1).max(4).optional(),
  commentText: z.string().trim().max(1000).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    return apiSuccess(await listServiceEvaluations());
  } catch (err) {
    return handleRouteError(err);
  }
}

// Form Penilaian Multi-Peran (Siswa, Orang Tua, Kepala Sekolah/Guru) bersifat publik dengan rate-limit ketat
export async function POST(request: NextRequest) {
  try {
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local-eval";
    const rateCheck = checkRateLimit(`eval-submit:${clientIp}`, 15, 60_000);
    if (!rateCheck.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak pengiriman penilaian. Coba lagi dalam ${rateCheck.retryAfterSeconds} detik.`,
        429
      );
    }

    const body: unknown = await request.json();
    const parsed = ServiceEvaluationSubmitSchema.parse(body);
    const saved = await submitServiceEvaluation(parsed);

    return apiSuccess(saved, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const { id, ...patch } = EvaluationPatchSchema.parse(body);
    if (Object.keys(patch).length === 0) {
      return apiError("VALIDATION_ERROR", "Tidak ada perubahan penilaian yang dikirim.", 400);
    }

    return apiSuccess(await updateServiceEvaluation(id, patch));
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const idRes = await parseDeleteUuidFromRequest(request, "penilaian layanan");
    if ("response" in idRes) return idRes.response;

    return apiSuccess(await deleteServiceEvaluation(idRes.id));
  } catch (err) {
    return handleRouteError(err);
  }
}
