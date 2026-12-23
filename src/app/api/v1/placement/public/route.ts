import { NextRequest } from "next/server";
import { PlacementSubmitSchema, type PlacementPublicQuestion } from "@/contracts";
import { apiError, apiSuccess, handleRouteError } from "@/core/api/response";
import {
  getPlacementSettings,
  listPlacementQuestions,
  submitPlacementSubmission,
} from "@/core/data/bk-store";

// Endpoint publik untuk Tes Diagnostik Pemetaan Kelas Siswa Baru (tanpa login Netri).
// Kunci jawaban (`correctOption`) TIDAK PERNAH dikirim ke browser siswa.
export async function GET() {
  try {
    const [settings, questions] = await Promise.all([
      getPlacementSettings(),
      listPlacementQuestions(false),
    ]);

    const publicQuestions: PlacementPublicQuestion[] = questions.map((q) => ({
      id: q.id,
      questionNumber: q.questionNumber,
      category: q.category,
      passageText: q.passageText,
      questionText: q.questionText,
      options: q.options,
      difficulty: q.difficulty,
      isActive: q.isActive,
    }));

    return apiSuccess({
      settings: {
        isOpen: settings.isOpen,
        requiresAccessCode: Boolean(settings.accessCode.trim()),
        durationMinutes: settings.durationMinutes,
        academicYear: settings.academicYear,
      },
      questions: publicQuestions,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = PlacementSubmitSchema.parse(body);
    const saved = await submitPlacementSubmission(parsed);
    return apiSuccess(saved, 201);
  } catch (err) {
    if (err instanceof Error && (err.message.includes("ditutup") || err.message.includes("Kode akses"))) {
      return apiError("FORBIDDEN", err.message, 403);
    }
    return handleRouteError(err);
  }
}
