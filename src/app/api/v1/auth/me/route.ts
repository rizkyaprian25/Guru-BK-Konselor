import { NextRequest } from "next/server";
import { apiSuccess } from "@/core/api/response";
import { isSupabaseMode } from "@/core/data/supabase-admin";
import {
  getGuruSessionFromRequest,
  getSiswaSessionFromRequest,
} from "@/core/security/session";

// Mengembalikan status autentikasi aktif tanpa membocorkan data sensitif
export async function GET(request: NextRequest) {
  const [guruSession, siswaSession] = await Promise.all([
    getGuruSessionFromRequest(request),
    getSiswaSessionFromRequest(request),
  ]);

  return apiSuccess({
    dataMode: isSupabaseMode() ? "supabase" : "mock",
    authenticated: Boolean(guruSession),
    user: guruSession
      ? {
          email: guruSession.email,
          fullName: guruSession.fullName,
          role: guruSession.role,
          schoolId: guruSession.schoolId,
        }
      : null,
    siswaSession: siswaSession
      ? {
          studentId: siswaSession.studentId,
          schoolId: siswaSession.schoolId,
          classId: siswaSession.classId,
          fullName: siswaSession.fullName,
          className: siswaSession.className,
          gradeLevel: siswaSession.gradeLevel,
          nisnMasked: siswaSession.nisnMasked,
        }
      : null,
  });
}
