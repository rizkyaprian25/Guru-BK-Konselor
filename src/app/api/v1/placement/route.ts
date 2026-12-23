import { NextRequest } from "next/server";
import { z } from "zod";
import {
  PlacementQuestionUpsertSchema,
  PlacementSettingsSchema,
  PlacementStrategySchema,
} from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import {
  apiError,
  apiSuccess,
  handleRouteError,
} from "@/core/api/response";
import {
  deletePlacementQuestion,
  deletePlacementSubmission,
  getPlacementSettings,
  listPlacementQuestions,
  listPlacementSubmissions,
  updatePlacementAssignments,
  updatePlacementSettings,
  updatePlacementSubmission,
  upsertPlacementQuestion,
} from "@/core/data/bk-store";
import {
  computePlacementClassSummaries,
  generateBalancedClassMapping,
  generateClassNames,
} from "@/core/domain/placement-engine";

const PostActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("upsert_question"),
    question: PlacementQuestionUpsertSchema,
  }),
  z.object({
    action: z.literal("auto_assign"),
    classCount: z.number().int().min(2).max(12),
    strategy: PlacementStrategySchema,
  }),
  z.object({
    action: z.literal("save_assignments"),
    assignments: z.array(
      z.object({
        submissionId: z.string().uuid(),
        assignedClassName: z.string().trim().max(24).nullable(),
      })
    ),
  }),
]);

const PatchActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_settings"),
    settings: PlacementSettingsSchema.partial(),
  }),
  z.object({
    action: z.literal("update_submission"),
    id: z.string().uuid(),
    assignedClassName: z.string().trim().max(24).nullable().optional(),
    counselorNote: z.string().max(500).nullable().optional(),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const [settings, questions, submissions] = await Promise.all([
      getPlacementSettings(),
      listPlacementQuestions(true),
      listPlacementSubmissions(),
    ]);

    const classSummaries = computePlacementClassSummaries(
      submissions,
      generateClassNames(settings.targetClassCount)
    );

    return apiSuccess({ settings, questions, submissions, classSummaries });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = PostActionSchema.parse(body);

    if (parsed.action === "upsert_question") {
      const saved = await upsertPlacementQuestion(parsed.question);
      return apiSuccess(saved, 201);
    }

    if (parsed.action === "auto_assign") {
      const submissions = await listPlacementSubmissions();
      const result = generateBalancedClassMapping(
        submissions,
        parsed.classCount,
        parsed.strategy
      );
      await updatePlacementSettings({
        targetClassCount: parsed.classCount,
        strategy: parsed.strategy,
      });
      const updated = await updatePlacementAssignments(result.assignments);
      return apiSuccess(updated);
    }

    const updated = await updatePlacementAssignments(parsed.assignments);
    return apiSuccess(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = PatchActionSchema.parse(body);

    if (parsed.action === "update_settings") {
      const updated = await updatePlacementSettings(parsed.settings);
      return apiSuccess(updated);
    }

    const updated = await updatePlacementSubmission(parsed.id, {
      assignedClassName: parsed.assignedClassName,
      counselorNote: parsed.counselorNote,
    });
    return apiSuccess(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const url = new URL(request.url);
    const type = url.searchParams.get("type") ?? "submission";
    const id = url.searchParams.get("id")?.trim();

    if (!id) {
      return apiError("VALIDATION_ERROR", "Parameter id wajib diisi.", 400);
    }

    if (type === "question") {
      return apiSuccess(await deletePlacementQuestion(id));
    }

    return apiSuccess(await deletePlacementSubmission(id));
  } catch (err) {
    return handleRouteError(err);
  }
}
