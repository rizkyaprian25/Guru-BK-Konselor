import { z } from "zod";

// Kode error standar yang aman ditampilkan ke klien tanpa membocorkan detail internal server
export const ApiErrorCodeSchema = z.enum([
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "RATE_LIMITED",
  "CONFLICT",
  "SERVICE_UNAVAILABLE",
  "INTERNAL_ERROR",
]);

export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorDetailSchema = z.object({
  code: ApiErrorCodeSchema,
  message: z.string().min(1),
  details: z.record(z.string(), z.array(z.string())).optional(),
});

export type ApiErrorDetail = z.infer<typeof ApiErrorDetailSchema>;

// Amplop respons API baku SSOT
export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: ApiErrorDetail | null;
  statusCode: number;
}

// Skema paginasi hemat egress Supabase (maksimal 50 baris per permintaan)
export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

// Kunci idempotensi wajib untuk seluruh mutasi agar aman dari sinkronisasi ulang offline
export const IdempotencyKeySchema = z.string().uuid({
  message: "idempotencyKey wajib berformat UUID v4 yang valid.",
});
