import { NextRequest } from "next/server";
import { ServiceDocumentCreateSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import {
  createServiceDocument,
  listServiceDocuments,
} from "@/core/data/bk-fase3-store";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug") || undefined;
    return apiSuccess(await listServiceDocuments(slug));
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = ServiceDocumentCreateSchema.parse(body);
    const saved = await createServiceDocument(parsed);
    return apiSuccess(saved, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
