import { NextRequest } from "next/server";
import { WarningLetterCreateSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import {
  createWarningLetter,
  listCasesAndLetters,
} from "@/core/data/bk-store";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const { letters } = await listCasesAndLetters();
    return apiSuccess(letters);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = WarningLetterCreateSchema.parse(body);
    const created = await createWarningLetter(parsed);
    return apiSuccess(created, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
