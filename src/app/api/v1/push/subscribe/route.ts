import { NextRequest } from "next/server";
import { z } from "zod";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import { savePushSubscription } from "@/core/data/bk-store";

const PushSubscribeSchema = z.object({
  endpoint: z.string().url("Endpoint Web Push tidak valid.").max(1000),
  keys: z.object({
    p256dh: z.string().min(8).max(500),
    auth: z.string().min(8).max(500),
  }),
});

// Menyimpan langganan Web Push notifikasi Guru BK untuk ajuan konseling baru
export async function POST(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = PushSubscribeSchema.parse(body);

    const saved = await savePushSubscription(auth.session.counselorId, {
      endpoint: parsed.endpoint,
      p256dhKey: parsed.keys.p256dh,
      authKey: parsed.keys.auth,
    });

    return apiSuccess(saved, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
