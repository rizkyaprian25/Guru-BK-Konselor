import type { NextRequest, NextResponse } from "next/server";
import type { ApiResponse } from "@/contracts";
import { apiError } from "@/core/api/response";
import {
  getGuruSessionFromRequest,
  getSiswaSessionFromRequest,
  type GuruSessionPayload,
  type SiswaSessionPayload,
} from "@/core/security/session";

// Penjaga otorisasi sisi server untuk mencegah akses ilegal & IDOR/BOLA

export async function requireGuruSession(
  request: NextRequest
): Promise<
  | { session: GuruSessionPayload; response?: never }
  | { session?: never; response: NextResponse<ApiResponse<null>> }
> {
  const session = await getGuruSessionFromRequest(request);
  if (!session) {
    return {
      response: apiError(
        "UNAUTHORIZED",
        "Sesi Guru BK tidak ditemukan atau sudah kedaluwarsa. Silakan login kembali.",
        401
      ),
    };
  }
  return { session };
}

export async function requireSiswaOrGuruSession(
  request: NextRequest,
  targetStudentId?: string
): Promise<
  | {
      actor: "guru";
      guruSession: GuruSessionPayload;
      siswaSession?: never;
      response?: never;
    }
  | {
      actor: "siswa";
      siswaSession: SiswaSessionPayload;
      guruSession?: never;
      response?: never;
    }
  | {
      actor?: never;
      guruSession?: never;
      siswaSession?: never;
      response: NextResponse<ApiResponse<null>>;
    }
> {
  const guruSession = await getGuruSessionFromRequest(request);
  if (guruSession) {
    return { actor: "guru", guruSession };
  }

  const siswaSession = await getSiswaSessionFromRequest(request);
  if (!siswaSession) {
    return {
      response: apiError(
        "UNAUTHORIZED",
        "Verifikasi siswa diperlukan sebelum mengakses layanan ini.",
        401
      ),
    };
  }

  // Pastikan siswa tidak bisa memanipulasi studentId milik teman sekelas (anti-IDOR)
  if (targetStudentId && siswaSession.studentId !== targetStudentId) {
    return {
      response: apiError(
        "FORBIDDEN",
        "Anda hanya diizinkan mengirim atau membaca data milik Anda sendiri.",
        403
      ),
    };
  }

  return { actor: "siswa", siswaSession };
}
