import { NextRequest, NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  GURU_SESSION_COOKIE,
  SISWA_SESSION_COOKIE,
} from "@/core/security/session";

// Menghapus cookie sesi Guru BK / Siswa secara bersih
export async function POST(request: NextRequest) {
  const response = NextResponse.json(
    {
      success: true,
      data: { loggedOut: true },
      error: null,
      statusCode: 200,
    },
    { status: 200 }
  );

  const expiredOpts = buildSessionCookieOptions(0, request);
  response.cookies.set(GURU_SESSION_COOKIE, "", expiredOpts);
  response.cookies.set(SISWA_SESSION_COOKIE, "", expiredOpts);

  return response;
}
