import { NextRequest, NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  GURU_SESSION_COOKIE,
  SISWA_SESSION_COOKIE,
} from "@/core/security/session";

// Menghapus cookie sesi sesuai cakupan (guru, siswa, atau keduanya) secara bersih
export async function POST(request: NextRequest) {
  let scope: "guru" | "siswa" | "all" = "all";
  try {
    const body = (await request.json()) as { scope?: string };
    if (body?.scope === "guru" || body?.scope === "siswa") {
      scope = body.scope;
    }
  } catch {
    // Tetap dukung POST tanpa body (hapus semua sesi)
  }

  const response = NextResponse.json(
    {
      success: true,
      data: { loggedOut: true, scope },
      error: null,
      statusCode: 200,
    },
    { status: 200 }
  );

  const expiredOpts = buildSessionCookieOptions(0, request);
  if (scope === "guru" || scope === "all") {
    response.cookies.set(GURU_SESSION_COOKIE, "", expiredOpts);
  }
  if (scope === "siswa" || scope === "all") {
    response.cookies.set(SISWA_SESSION_COOKIE, "", expiredOpts);
  }

  return response;
}
