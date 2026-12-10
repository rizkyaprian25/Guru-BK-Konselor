import { NextRequest, NextResponse } from "next/server";
import { StudentVerifyInputSchema } from "@/contracts";
import { apiError, handleRouteError } from "@/core/api/response";
import { getNetriAdapter } from "@/core/data/netri-adapter";
import { checkRateLimit } from "@/core/security/rate-limit";
import {
  buildSessionCookieOptions,
  signSessionToken,
  SISWA_SESSION_COOKIE,
  SISWA_SESSION_TTL_SECONDS,
  type SiswaSessionPayload,
} from "@/core/security/session";

// Endpoint verifikasi identitas siswa SMP (NIS/NISN + Tanggal Lahir) tanpa email dummy
// Sekaligus menerbitkan cookie sesi HttpOnly terverifikasi agar anti-spoofing studentId
export async function POST(request: NextRequest) {
  try {
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "local-client";
    const rateCheck = checkRateLimit(`siswa-verify:${clientIp}`, 10, 60_000);

    if (!rateCheck.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak percobaan verifikasi. Coba lagi dalam ${rateCheck.retryAfterSeconds} detik.`,
        429
      );
    }

    const body: unknown = await request.json();
    const parsed = StudentVerifyInputSchema.parse(body);

    const adapter = getNetriAdapter();
    const session = await adapter.verifyStudentCredentials(parsed.nisn, {
      classId: parsed.classId,
      birthDate: parsed.tanggalLahir,
    });

    if (!session) {
      return apiError(
        "UNAUTHORIZED",
        "NIS/NISN tidak ditemukan di kelas tersebut atau data verifikasi tidak cocok.",
        401
      );
    }

    const tokenPayload: SiswaSessionPayload = {
      kind: "siswa",
      studentId: session.studentId,
      schoolId: session.schoolId,
      classId: session.classId,
      fullName: session.fullName,
      className: session.className,
      gradeLevel: session.gradeLevel,
      nisnMasked: session.nisnMasked,
      exp: Date.now() + SISWA_SESSION_TTL_SECONDS * 1000,
    };

    const token = await signSessionToken(tokenPayload);

    const response = NextResponse.json(
      {
        success: true,
        data: {
          verified: true,
          session,
          sessionCode: parsed.sessionCode ?? null,
        },
        error: null,
        statusCode: 200,
      },
      { status: 200 }
    );

    response.cookies.set(
      SISWA_SESSION_COOKIE,
      token,
      buildSessionCookieOptions(SISWA_SESSION_TTL_SECONDS, request)
    );

    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
