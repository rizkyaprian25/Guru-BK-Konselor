import type { NextRequest } from "next/server";
import type { CounselorRole, GradeLevel } from "@/contracts";

// Manajemen token sesi HMAC-SHA256 berbasis Web Crypto API (kompatibel Edge Middleware & Node.js)

export const GURU_SESSION_COOKIE = "bk_guru_session";
export const SISWA_SESSION_COOKIE = "bk_siswa_session";

export const GURU_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 jam
export const SISWA_SESSION_TTL_SECONDS = 60 * 60 * 2; // 2 jam

export interface GuruSessionPayload {
  kind: "guru";
  sub: string;
  email: string;
  fullName: string;
  role: CounselorRole;
  schoolId: string;
  counselorId: string;
  exp: number;
}

export interface SiswaSessionPayload {
  kind: "siswa";
  studentId: string;
  schoolId: string;
  classId: string;
  fullName: string;
  className: string;
  gradeLevel: GradeLevel;
  nisnMasked: string;
  exp: number;
}

const DEV_MOCK_SESSION_SECRET =
  "bk-mock-dev-session-secret-smpn3-cibungbulang-ubah-di-env-produksi-2026";

function getSessionSecret(): string {
  const configured =
    process.env.BK_SESSION_SECRET?.trim() || process.env.BK_ENCRYPTION_KEY?.trim();

  if (configured && configured.length >= 16) {
    return configured;
  }

  if (process.env.BK_DATA_MODE === "supabase") {
    throw new Error(
      "BK_SESSION_SECRET atau BK_ENCRYPTION_KEY wajib diisi saat BK_DATA_MODE=supabase."
    );
  }

  return DEV_MOCK_SESSION_SECRET;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(usage: "sign" | "verify"): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const secretBytes = encoder.encode(getSessionSecret());
  return globalThis.crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage]
  );
}

export async function signSessionToken<T extends { exp: number }>(
  payload: T
): Promise<string> {
  const encoder = new TextEncoder();
  const payloadBytes = encoder.encode(JSON.stringify(payload));
  const payloadPart = bytesToBase64Url(payloadBytes);
  const signingInput = encoder.encode(payloadPart);

  const key = await importHmacKey("sign");
  const signatureBuffer = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    signingInput
  );
  const signaturePart = bytesToBase64Url(new Uint8Array(signatureBuffer));

  return `${payloadPart}.${signaturePart}`;
}

export async function verifySessionToken<T extends { exp: number }>(
  token: string | undefined | null
): Promise<T | null> {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadPart, signaturePart] = parts;
  if (!payloadPart || !signaturePart) return null;

  try {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const key = await importHmacKey("verify");
    const signatureBytes = base64UrlToBytes(signaturePart);
    const dataBytes = encoder.encode(payloadPart);

    const valid = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes.buffer as ArrayBuffer,
      dataBytes
    );
    if (!valid) return null;

    const decoded = decoder.decode(base64UrlToBytes(payloadPart));
    const parsed = JSON.parse(decoded) as T;

    if (typeof parsed.exp !== "number" || Date.now() >= parsed.exp) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function getGuruSessionFromRequest(
  request: NextRequest
): Promise<GuruSessionPayload | null> {
  const token = request.cookies.get(GURU_SESSION_COOKIE)?.value;
  const payload = await verifySessionToken<GuruSessionPayload>(token);
  if (!payload || payload.kind !== "guru") return null;
  return payload;
}

export async function getSiswaSessionFromRequest(
  request: NextRequest
): Promise<SiswaSessionPayload | null> {
  const token = request.cookies.get(SISWA_SESSION_COOKIE)?.value;
  const payload = await verifySessionToken<SiswaSessionPayload>(token);
  if (!payload || payload.kind !== "siswa") return null;
  return payload;
}

export function buildSessionCookieOptions(
  maxAgeSeconds: number,
  request?: NextRequest
) {
  const forwardedProto = request?.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" ||
    request?.nextUrl.protocol === "https:" ||
    (process.env.APP_BASE_URL?.startsWith("https://") ?? false);

  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
    secure: isHttps,
  };
}
