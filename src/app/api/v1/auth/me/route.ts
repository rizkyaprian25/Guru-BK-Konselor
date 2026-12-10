import { NextRequest, NextResponse } from "next/server";
import { getBkSupabaseClient, isSupabaseMode } from "@/core/data/supabase-admin";
import {
  buildSessionCookieOptions,
  GURU_SESSION_COOKIE,
  getGuruSessionFromRequest,
  getSiswaSessionFromRequest,
} from "@/core/security/session";

// Mengembalikan status autentikasi aktif tanpa caching agar perpindahan akun selalu akurat
export async function GET(request: NextRequest) {
  const [rawGuruSession, siswaSession] = await Promise.all([
    getGuruSessionFromRequest(request),
    getSiswaSessionFromRequest(request),
  ]);

  let guruSession = rawGuruSession;
  let clearStaleGuruCookie = false;

  if (guruSession && isSupabaseMode() && guruSession.counselorId) {
    try {
      const bkSupabase = getBkSupabaseClient();
      const { data: cp } = await bkSupabase
        .from("counselor_profiles")
        .select("is_active")
        .eq("id", guruSession.counselorId)
        .maybeSingle();

      if (cp && cp.is_active === false) {
        guruSession = null;
        clearStaleGuruCookie = true;
      }
    } catch {
      // Abaikan gangguan sementara agar status tetap terlayani
    }
  }

  const response = NextResponse.json(
    {
      success: true,
      data: {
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
      },
      error: null,
      statusCode: 200,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store, must-revalidate",
      },
    }
  );

  if (clearStaleGuruCookie) {
    response.cookies.set(GURU_SESSION_COOKIE, "", buildSessionCookieOptions(0, request));
  }

  return response;
}
