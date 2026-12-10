import { NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";
import type { ApiErrorCode, ApiResponse } from "@/contracts";

export class EntityNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EntityNotFoundError";
  }
}

// Builder respons API terstandar sesuai kontrak SSOT (tidak pernah membocorkan stack trace ke klien)

export function apiSuccess<T>(
  data: T,
  statusCode = 200
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      data,
      error: null,
      statusCode,
    },
    { status: statusCode }
  );
}

export function apiError(
  code: ApiErrorCode,
  message: string,
  statusCode = 400,
  details?: Record<string, string[]>
): NextResponse<ApiResponse<null>> {
  return NextResponse.json(
    {
      success: false,
      data: null,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
      statusCode,
    },
    { status: statusCode }
  );
}

export function handleRouteError(err: unknown): NextResponse<ApiResponse<null>> {
  if (err instanceof ZodError) {
    const fieldDetails: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const path = issue.path.join(".") || "payload";
      if (!fieldDetails[path]) fieldDetails[path] = [];
      fieldDetails[path].push(issue.message);
    }
    return apiError(
      "VALIDATION_ERROR",
      "Data masukan tidak sesuai format yang dipersyaratkan.",
      400,
      fieldDetails
    );
  }

  if (err instanceof EntityNotFoundError) {
    return apiError("NOT_FOUND", err.message, 404);
  }

  // Catat log terstruktur tanpa PII/kredensial di server log
  console.error(
    JSON.stringify({
      level: "error",
      event: "api_route_exception",
      message: err instanceof Error ? err.message : "Unknown error",
      timestamp: new Date().toISOString(),
    })
  );

  return apiError(
    "INTERNAL_ERROR",
    "Terjadi kendala pada layanan server. Silakan coba beberapa saat lagi.",
    500
  );
}

const UuidSchema = z.string().uuid();

/** Mengambil UUID target dari query `?id=` atau body `{ id }` untuk seluruh endpoint DELETE */
export async function parseDeleteUuidFromRequest(
  request: NextRequest,
  entityLabel = "data"
): Promise<{ id: string } | { response: NextResponse<ApiResponse<null>> }> {
  const queryId = new URL(request.url).searchParams.get("id");
  const bodyObj = queryId
    ? null
    : ((await request.json().catch(() => null)) as { id?: unknown } | null);
  const parsed = UuidSchema.safeParse(queryId ?? bodyObj?.id);
  if (!parsed.success) {
    return {
      response: apiError("VALIDATION_ERROR", `ID ${entityLabel} tidak valid.`, 400),
    };
  }
  return { id: parsed.data };
}
