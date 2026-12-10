import { NextRequest } from "next/server";
import { DailyJournalCreateSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import {
  createDailyJournal,
  listDailyJournals,
} from "@/core/data/bk-store";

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
