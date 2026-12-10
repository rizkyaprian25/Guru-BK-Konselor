import { NextRequest } from "next/server";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiError, apiSuccess, handleRouteError } from "@/core/api/response";
import { getStudentRaporBkProfile } from "@/core/data/bk-fase3-store";
import { getNetriAdapter } from "@/core/data/netri-adapter";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    let studentId = searchParams.get("studentId") || "";

    if (!studentId) {
      const adapter = getNetriAdapter();
      const firstPage = await adapter.listStudentsByClass(undefined, 1, 1);
      if (firstPage.items.length === 0) {
        return apiError("NOT_FOUND", "Belum ada data siswa aktif di sekolah.", 404);
      }
      studentId = firstPage.items[0].id;
    }

    if (!/^[a-zA-Z0-9_.:-]{1,120}$/.test(studentId)) {
      return apiError("VALIDATION_ERROR", "Format studentId tidak valid.", 400);
    }

    const profile = await getStudentRaporBkProfile(studentId);
    return apiSuccess(profile);
  } catch (err) {
    return handleRouteError(err);
  }
}
