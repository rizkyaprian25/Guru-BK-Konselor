import { NextRequest } from "next/server";
import { z } from "zod";
import { NetriIdSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import {
  listHomeroomSettings,
  saveHomeroomAssignments,
} from "@/core/data/bk-store";

const HomeroomSaveSchema = z.object({
  assignments: z
    .array(
      z.object({
        classId: NetriIdSchema,
        teacherUserId: z.string().trim().max(120).nullable(),
      })
    )
    .min(1)
    .max(50),
});

// Mengambil daftar kelas Netri & daftar 29+ guru asli sekolah untuk pemetaan Wali Kelas
export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    return apiSuccess(await listHomeroomSettings());
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = HomeroomSaveSchema.parse(body);
    const updated = await saveHomeroomAssignments(parsed.assignments);
    return apiSuccess(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}
