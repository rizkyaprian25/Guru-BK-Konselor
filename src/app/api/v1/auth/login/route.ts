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

const LoginInputSchema = z
  .object({
    identifier: z.string().trim().min(2).max(160).optional(),
    email: z.string().trim().min(2).max(160).optional(),
    password: z.string().min(4, "Kata sandi wajib diisi.").max(128),
  })
  .refine((v) => Boolean((v.identifier ?? v.email)?.trim()), {
    message: "Username Netri, NIP, atau Email wajib diisi.",
    path: ["identifier"],
  });

interface NetriVerifyRpcResponse {
  ok: boolean;
  error?: string;
  user?: {
    id: string;
    username: string;
    nip: string | null;
    fullName: string;
    role: string;
    isActive: boolean;
    authEmail: string | null;
  };
}

const MOCK_ALLOWED_IDENTIFIERS = new Set([
  "nika.musrifah",
  "guru@smpn3cibungbulang.sch.id",
  "admin",
]);
const MOCK_GURU_PASSWORD = process.env.BK_DEMO_GURU_PASSWORD || "gurubk2026";

// Endpoint login Guru BK khusus Bu Nika (nika.musrifah) & Administrator Netri
export async function POST(request: NextRequest) {
  try {
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local-login";
    const rateCheck = checkRateLimit(`guru-login:${clientIp}`, 10, 60_000);
    if (!rateCheck.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Terlalu banyak percobaan login. Silakan coba lagi dalam ${rateCheck.retryAfterSeconds} detik.`,
        429
      );
    }

    const body: unknown = await request.json();
    const parsed = LoginInputSchema.parse(body);
    const rawIdentifier = (parsed.identifier ?? parsed.email ?? "").trim();
    const cleanIdentifier = rawIdentifier.toLowerCase();

    let sessionPayload: GuruSessionPayload | null = null;

    if (isSupabaseMode()) {
      const publicSupabase = getPublicSupabaseClient();
      const bkSupabase = getBkSupabaseClient();
      const school = await getActiveNetriSchool();

      // 1. Coba verifikasi memakai RPC native Netri (mendukung Username seperti `nika.musrifah` dan NIP)
      // Jika user mengetik email @internal.netri-absensi.local, ekstrak username sebelum '@'
      const rpcIdentifier = cleanIdentifier.endsWith("@internal.netri-absensi.local")
        ? cleanIdentifier.replace("@internal.netri-absensi.local", "")
        : rawIdentifier;

      const { data: rpcRaw, error: rpcErr } = await publicSupabase.rpc(
        "auth_verify_login",
        {
          p_identifier: rpcIdentifier,
          p_password: parsed.password,
        }
      );

      if (!rpcErr && rpcRaw) {
        const rpcRes = rpcRaw as NetriVerifyRpcResponse;
        if (rpcRes.ok && rpcRes.user) {
          const netriUser = rpcRes.user;

          // Cari profil konselor khusus milik akun Netri ini di schema `bk`
          const { data: counselorRow, error: cpErr } = await bkSupabase
            .from("counselor_profiles")
            .select("id, netri_school_id, full_name_with_title, role, is_active")
            .eq("netri_user_id", netriUser.id)
            .maybeSingle();

          if (cpErr) throw cpErr;

          if (counselorRow) {
            if (!counselorRow.is_active) {
              return apiError(
                "FORBIDDEN",
                "Akun Guru BK Anda sedang dinonaktifkan.",
                403
              );
            }

            sessionPayload = {
              kind: "guru",
              sub: netriUser.id,
              email: netriUser.authEmail ?? netriUser.username,
              fullName: counselorRow.full_name_with_title,
              role: counselorRow.role as CounselorRole,
              schoolId: counselorRow.netri_school_id,
              counselorId: counselorRow.id,
              exp: Date.now() + GURU_SESSION_TTL_SECONDS * 1000,
            };
          } else if (netriUser.role === "ADMIN") {
            // Admin Netri diizinkan masuk sebagai koordinator sistem untuk bantuan teknis
            const { data: mainCounselor } = await bkSupabase
              .from("counselor_profiles")
              .select("id, netri_school_id")
              .eq("netri_school_id", school.id)
              .eq("is_active", true)
              .limit(1)
              .maybeSingle();

            sessionPayload = {
              kind: "guru",
              sub: netriUser.id,
              email: netriUser.authEmail ?? netriUser.username,
              fullName: `${netriUser.fullName} (Admin)`,
              role: "koordinator_bk",
              schoolId: school.id,
              counselorId: mainCounselor?.id ?? "60000000-0000-4000-8000-000000000001",
              exp: Date.now() + GURU_SESSION_TTL_SECONDS * 1000,
            };
          } else {
            return apiError(
              "FORBIDDEN",
              "Akses Panel BK dibatasi khusus untuk Guru BK (Ibu Nika Musrifah, S.Pd) dan Administrator Sekolah demi kerahasiaan data konseling siswa.",
              403
            );
          }
        }
      }

      // 2. Fallback bila login memakai email Supabase Auth yang terdaftar langsung di bk.counselor_profiles
      if (!sessionPayload && cleanIdentifier.includes("@")) {
        const authClient = getSupabaseAuthClient();
        const { data: authData, error: authErr } =
          await authClient.auth.signInWithPassword({
            email: cleanIdentifier,
            password: parsed.password,
          });

        if (!authErr && authData.user) {
          const authUser = authData.user;
          const [{ data: counselorRow }, { data: adminCred }] = await Promise.all([
            bkSupabase
              .from("counselor_profiles")
              .select("id, netri_school_id, full_name_with_title, role, is_active")
              .eq("auth_user_id", authUser.id)
              .maybeSingle(),
            publicSupabase
              .from("user_auth_credentials")
              .select("user_id, full_name, role, is_active")
              .eq("supabase_auth_uid", authUser.id)
              .eq("is_active", true)
              .maybeSingle(),
          ]);

          if (counselorRow && counselorRow.is_active) {
            sessionPayload = {
              kind: "guru",
              sub: authUser.id,
              email: authUser.email ?? cleanIdentifier,
              fullName: counselorRow.full_name_with_title,
              role: counselorRow.role as CounselorRole,
              schoolId: counselorRow.netri_school_id,
              counselorId: counselorRow.id,
              exp: Date.now() + GURU_SESSION_TTL_SECONDS * 1000,
            };
          } else if (adminCred && adminCred.role === "ADMIN") {
            sessionPayload = {
              kind: "guru",
              sub: authUser.id,
              email: authUser.email ?? cleanIdentifier,
              fullName: adminCred.full_name,
              role: "koordinator_bk",
              schoolId: school.id,
              counselorId: "60000000-0000-4000-8000-000000000001",
              exp: Date.now() + GURU_SESSION_TTL_SECONDS * 1000,
            };
          } else if (adminCred) {
            return apiError(
              "FORBIDDEN",
              "Akses Panel BK dibatasi khusus untuk Guru BK (Ibu Nika Musrifah, S.Pd) dan Administrator Sekolah.",
              403
            );
          }
        }
      }

      if (!sessionPayload) {
        return apiError(
          "UNAUTHORIZED",
          "Username Netri / NIP atau kata sandi tidak cocok.",
          401
        );
      }
    } else {
      if (
        !MOCK_ALLOWED_IDENTIFIERS.has(cleanIdentifier) ||
        parsed.password !== MOCK_GURU_PASSWORD
      ) {
        return apiError(
          "UNAUTHORIZED",
          "Username atau kata sandi demo tidak sesuai.",
          401
        );
      }

      const settings = await getSchoolAndCounselorSettings();
      sessionPayload = {
        kind: "guru",
        sub: "user-nika-musrifah",
        email: "nika.musrifah",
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
