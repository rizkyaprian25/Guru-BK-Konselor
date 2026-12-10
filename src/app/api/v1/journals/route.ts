import { NextRequest } from "next/server";
import { z } from "zod";
import { DailyJournalCreateSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiError, apiSuccess, handleRouteError } from "@/core/api/response";
import {
  createDailyJournal,
  deleteDailyJournal,
  listDailyJournals,
  updateDailyJournal,
} from "@/core/data/bk-store";

const DailyJournalPatchSchema = z.object({
  id: z.string().uuid(),
  academicYear: z.string().min(4).optional(),
  semester: z.enum(["GANJIL", "GENAP"]).optional(),
  activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  targetSubject: z.string().trim().min(2).max(180).optional(),
  serviceActivity: z.string().trim().min(2).max(120).optional(),
  descriptionText: z.string().trim().min(3).max(2000).optional(),
  achievedOutcome: z.string().trim().min(3).max(1000).optional(),
});

const DeleteIdSchema = z.string().uuid();

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    return apiSuccess(await listDailyJournals());
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = DailyJournalCreateSchema.parse(body);
    const created = await createDailyJournal(parsed);
    return apiSuccess(created, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const { id, ...patch } = DailyJournalPatchSchema.parse(body);
    if (Object.keys(patch).length === 0) {
      return apiError("VALIDATION_ERROR", "Tidak ada perubahan catatan yang dikirim.", 400);
    }

    const updated = await updateDailyJournal(id, patch);
    return apiSuccess(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const queryId = new URL(request.url).searchParams.get("id");
    const bodyObj = queryId
      ? null
      : ((await request.json().catch(() => null)) as { id?: unknown } | null);
    const idParsed = DeleteIdSchema.safeParse(queryId ?? bodyObj?.id);
    if (!idParsed.success) {
      return apiError("VALIDATION_ERROR", "ID entri jurnal tidak valid.", 400);
    }

    const deleted = await deleteDailyJournal(idParsed.data);
    return apiSuccess(deleted);
  } catch (err) {
    return handleRouteError(err);
  }
}
