import { NextRequest } from "next/server";
import { z } from "zod";
import { ProtaProsemEntrySchema, RplDocumentSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import { getProgramSuite, updateProgramSuite } from "@/core/data/bk-store";

const ProgramSuitePutSchema = z.object({
  programBk: z
    .object({
      visionMissionHtml: z.string(),
      needDescriptionHtml: z.string(),
      customSections: z.record(z.string(), z.string()).optional(),
    })
    .optional(),
  protaEntries: z.array(ProtaProsemEntrySchema).optional(),
  rplDocument: RplDocumentSchema.optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    return apiSuccess(await getProgramSuite());
  } catch (err) {
    return handleRouteError(err);
  }
}

async function handleSaveProgram(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = ProgramSuitePutSchema.parse(body);
    const updated = await updateProgramSuite(parsed);
    return apiSuccess(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(request: NextRequest) {
  return handleSaveProgram(request);
}

export async function PATCH(request: NextRequest) {
  return handleSaveProgram(request);
}
