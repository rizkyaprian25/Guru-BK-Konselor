import { NextRequest } from "next/server";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import { getNetriAdapter } from "@/core/data/netri-adapter";

// Endpoint membaca ringkasan sekolah, rombel VII-IX, dan Radar Deteksi Dini Absensi Netri
export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const adapter = getNetriAdapter();
    const overview = await adapter.getSchoolOverview();

    return apiSuccess({
      dataMode: adapter.mode,
      ...overview,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
