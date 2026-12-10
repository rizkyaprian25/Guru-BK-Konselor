import { NextRequest } from "next/server";
import { ServiceEvaluationSubmitSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiError, apiSuccess, handleRouteError } from "@/core/api/response";
import {
  listServiceEvaluations,
  submitServiceEvaluation,
} from "@/core/data/bk-fase3-store";
import { checkRateLimit } from "@/core/security/rate-limit";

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
