import { NextRequest } from "next/server";
import { z } from "zod";
import { NetriIdSchema, PaginationQuerySchema } from "@/contracts";
import {
  requireGuruSession,
  requireSiswaOrGuruSession,
} from "@/core/api/auth-guard";
import { apiError, apiSuccess, handleRouteError } from "@/core/api/response";
import { upsertStudentBkExtension } from "@/core/data/bk-store";
import { getNetriAdapter } from "@/core/data/netri-adapter";

const StudentExtensionPatchSchema = z.object({
  studentId: NetriIdSchema,
  nisn: z.string().trim().max(20).nullable().optional(),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal lahir wajib YYYY-MM-DD")
    .nullable()
    .optional(),
  birthPlace: z.string().trim().max(120).nullable().optional(),
  religion: z.string().trim().max(40).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  parentName: z.string().trim().max(180).nullable().optional(),
});

// Endpoint daftar siswa berpaginasi dari Adapter Netri (maksimal 50 baris/request)
// Siswa terverifikasi hanya diizinkan membaca nama teman sekelasnya (untuk Sosiometri)
export async function GET(request: NextRequest) {
  try {
    const auth = await requireSiswaOrGuruSession(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const requestedClassId = searchParams.get("classId") || undefined;
    const searchQuery = searchParams.get("search") || undefined;
    const pagination = PaginationQuerySchema.parse({
      page: searchParams.get("page") ?? 1,
      limit: searchParams.get("limit") ?? 45,
    });

    if (auth.actor === "siswa") {
      if (requestedClassId && requestedClassId !== auth.siswaSession.classId) {
        return apiError(
          "FORBIDDEN",
          "Anda hanya dapat melihat daftar teman sekelas Anda sendiri.",
          403
        );
      }

      const adapter = getNetriAdapter();
      const result = await adapter.listStudentsByClass(
        auth.siswaSession.classId,
        pagination.page,
        pagination.limit,
        searchQuery
      );

      // Minimalkan PII siswa saat diakses dari Portal Siswa (tanpa nomor HP/alamat/tgl lahir teman)
      const sanitizedPeers = result.items.map((st) => ({
        id: st.id,
        schoolId: st.schoolId,
        classId: st.classId,
        className: st.className,
        gradeLevel: st.gradeLevel,
        nis: null,
        nisn: "********",
        fullName: st.fullName,
        gender: st.gender,
        birthDate: null,
        birthPlace: null,
        religion: null,
        address: null,
        parentName: null,
        parentPhone: null,
        photoUrl: null,
        isActive: st.isActive,
      }));

      return apiSuccess({
        items: sanitizedPeers,
        total: result.total,
        page: pagination.page,
        limit: pagination.limit,
      });
    }

    const adapter = getNetriAdapter();
    const result = await adapter.listStudentsByClass(
      requestedClassId,
      pagination.page,
      pagination.limit,
      searchQuery
    );

    return apiSuccess({
      ...result,
      page: pagination.page,
      limit: pagination.limit,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

// Endpoint Guru BK melengkapi biodata BK siswa ke tabel terisolasi bk.student_bk_extensions
export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = StudentExtensionPatchSchema.parse(body);
    const updated = await upsertStudentBkExtension(parsed);
    return apiSuccess(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}
