import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { CounselorRole } from "@/contracts";
import { apiError, handleRouteError } from "@/core/api/response";
import { getSchoolAndCounselorSettings } from "@/core/data/bk-store";
import {
  getActiveNetriSchool,
  getBkSupabaseClient,
  getPublicSupabaseClient,
  getSupabaseAuthClient,
  isSupabaseMode,
} from "@/core/data/supabase-admin";
import { checkRateLimit } from "@/core/security/rate-limit";
import {
  buildSessionCookieOptions,
  GURU_SESSION_COOKIE,
  GURU_SESSION_TTL_SECONDS,
  signSessionToken,
  type GuruSessionPayload,
} from "@/core/security/session";

const LoginInputSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").max(128),
});

const MOCK_GURU_EMAIL = "guru@smpn3cibungbulang.sch.id";
const MOCK_GURU_PASSWORD = process.env.BK_DEMO_GURU_PASSWORD || "gurubk2026";

// Endpoint login Guru BK (Supabase Auth di produksi atau akun demo di mode mock)
export async function POST(request: NextRequest) {
  try {
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local-login";
    const rateCheck = checkRateLimit(`guru-login:${clientIp}`, 8, 60_000);
    if (!rateCheck.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak percobaan login. Silakan coba lagi dalam ${rateCheck.retryAfterSeconds} detik.`,
        429
      );
    }

    const body: unknown = await request.json();
    const parsed = LoginInputSchema.parse(body);
    const normalizedEmail = parsed.email.toLowerCase();

    let sessionPayload: GuruSessionPayload;

    if (isSupabaseMode()) {
      const authClient = getSupabaseAuthClient();
      const { data: authData, error: authErr } =
        await authClient.auth.signInWithPassword({
          email: normalizedEmail,
          password: parsed.password,
        });

      if (authErr || !authData.user) {
        return apiError(
          "UNAUTHORIZED",
          "Email atau kata sandi tidak valid.",
          401
        );
      }

      const authUser = authData.user;
      const bkSupabase = getBkSupabaseClient();
      const school = await getActiveNetriSchool();

      const { data: counselorRow, error: cpErr } = await bkSupabase
        .from("counselor_profiles")
        .select("id, netri_school_id, full_name_with_title, role, is_active")
        .eq("auth_user_id", authUser.id)
        .maybeSingle();

      if (cpErr) throw cpErr;

      if (counselorRow) {
        if (!counselorRow.is_active) {
          return apiError(
            "FORBIDDEN",
            "Akun Guru BK Anda saat ini dinonaktifkan oleh administrator.",
            403
          );
        }

        sessionPayload = {
          kind: "guru",
          sub: authUser.id,
          email: authUser.email ?? normalizedEmail,
          fullName: counselorRow.full_name_with_title,
          role: counselorRow.role as CounselorRole,
          schoolId: counselorRow.netri_school_id,
          counselorId: counselorRow.id,
          exp: Date.now() + GURU_SESSION_TTL_SECONDS * 1000,
        };
      } else {
        // Jika belum terdaftar di bk.counselor_profiles, cek kredensial GURU/ADMIN di Netri SMS
        const publicSupabase = getPublicSupabaseClient();
        const { data: netriCred, error: credErr } = await publicSupabase
          .from("user_auth_credentials")
          .select("user_id, full_name, role, nip, is_active")
          .eq("supabase_auth_uid", authUser.id)
          .eq("is_active", true)
          .in("role", ["ADMIN", "GURU"])
          .maybeSingle();

        if (credErr) throw credErr;
        if (!netriCred) {
          return apiError(
            "FORBIDDEN",
            "Akun Anda tidak memiliki akses sebagai Guru BK / Administrator sekolah.",
            403
          );
        }

        const mappedRole: CounselorRole =
          netriCred.role === "ADMIN" ? "koordinator_bk" : "guru_bk";

        const { data: provisioned, error: provErr } = await bkSupabase
          .from("counselor_profiles")
          .insert({
            auth_user_id: authUser.id,
            netri_school_id: school.id,
            full_name_with_title: netriCred.full_name,
            signature_role_label: "Guru BK",
            school_position: "Guru Bimbingan dan Konseling",
            id_type: netriCred.nip ? "NIP" : "NUPTK",
            id_number: netriCred.nip,
            career_years: 1,
            role: mappedRole,
            is_active: true,
          })
          .select("id, netri_school_id, full_name_with_title, role")
          .single();

        if (provErr) throw provErr;

        sessionPayload = {
          kind: "guru",
          sub: authUser.id,
          email: authUser.email ?? normalizedEmail,
          fullName: provisioned.full_name_with_title,
          role: provisioned.role as CounselorRole,
          schoolId: provisioned.netri_school_id,
          counselorId: provisioned.id,
          exp: Date.now() + GURU_SESSION_TTL_SECONDS * 1000,
        };
      }
    } else {
      if (
        normalizedEmail !== MOCK_GURU_EMAIL ||
        parsed.password !== MOCK_GURU_PASSWORD
      ) {
        return apiError(
          "UNAUTHORIZED",
          "Email atau kata sandi demo tidak sesuai.",
          401
        );
      }

      const settings = await getSchoolAndCounselorSettings();
      sessionPayload = {
        kind: "guru",
        sub: "mock-guru-bk-01",
        email: MOCK_GURU_EMAIL,
        fullName: settings.counselorProfile.fullNameWithTitle,
        role: settings.counselorProfile.role,
        schoolId: settings.counselorProfile.netriSchoolId,
        counselorId: settings.counselorProfile.id,
        exp: Date.now() + GURU_SESSION_TTL_SECONDS * 1000,
      };
    }

    const token = await signSessionToken(sessionPayload);
    const response = NextResponse.json(
      {
        success: true,
        data: {
          authenticated: true,
          user: {
            email: sessionPayload.email,
            fullName: sessionPayload.fullName,
            role: sessionPayload.role,
            schoolId: sessionPayload.schoolId,
          },
        },
        error: null,
        statusCode: 200,
      },
      { status: 200 }
    );

    response.cookies.set(
      GURU_SESSION_COOKIE,
      token,
      buildSessionCookieOptions(GURU_SESSION_TTL_SECONDS, request)
    );

    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
