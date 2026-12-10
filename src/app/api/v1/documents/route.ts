import { NextRequest } from "next/server";
import { z } from "zod";
import { ServiceDocumentCreateSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import {
  apiError,
  apiSuccess,
  handleRouteError,
  parseDeleteUuidFromRequest,
} from "@/core/api/response";
import {
  createServiceDocument,
  deleteServiceDocument,
  listServiceDocuments,
  updateServiceDocument,
} from "@/core/data/bk-fase3-store";

const ServiceDocumentPatchSchema = z.object({
  id: z.string().uuid(),
  targetSubject: z.string().trim().min(2).max(180).optional(),
  documentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  fields: z.record(z.string(), z.string()).optional(),
  confidentialNotes: z.string().trim().max(2500).optional(),
});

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

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const { id, ...patch } = ServiceDocumentPatchSchema.parse(body);
    if (Object.keys(patch).length === 0) {
      return apiError("VALIDATION_ERROR", "Tidak ada perubahan dokumen yang dikirim.", 400);
    }

    return apiSuccess(await updateServiceDocument(id, patch));
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const idRes = await parseDeleteUuidFromRequest(request, "arsip dokumen");
    if ("response" in idRes) return idRes.response;

    return apiSuccess(await deleteServiceDocument(idRes.id));
  } catch (err) {
    return handleRouteError(err);
  }
}
