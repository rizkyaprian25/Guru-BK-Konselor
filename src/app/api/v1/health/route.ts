import { apiSuccess } from "@/core/api/response";
import { FREE_TIER_BUDGET } from "@/core/config/free-tier-budget";
import { getNetriAdapter } from "@/core/data/netri-adapter";
import { getBkSupabaseClient, isSupabaseMode } from "@/core/data/supabase-admin";

// Endpoint pengecekan kesehatan sistem, koneksi Supabase schema `bk`, & guardrail kuota gratis
export async function GET() {
  const adapter = getNetriAdapter();
  let supabaseConnectivity: "mock_mode" | "connected" | "schema_bk_not_exposed" | "error" =
    "mock_mode";
  let connectivityHint: string | null = null;

  if (isSupabaseMode()) {
    try {
      const supabase = getBkSupabaseClient();
      const { error } = await supabase
        .from("v_netri_schools")
        .select("id")
        .limit(1);

      if (error) {
        if (error.code === "PGRST106" || error.message.includes("Invalid schema")) {
          supabaseConnectivity = "schema_bk_not_exposed";
          connectivityHint =
            "Tambahkan schema 'bk' ke Supabase Dashboard -> Project Settings -> Data API -> Exposed schemas.";
        } else {
          supabaseConnectivity = "error";
          connectivityHint = "Gagal membaca view adapter Netri di schema bk.";
        }
      } else {
        supabaseConnectivity = "connected";
      }
    } catch {
      supabaseConnectivity = "error";
      connectivityHint = "Koneksi ke layanan Supabase gagal.";
    }
  }

  return apiSuccess({
    status: "ok",
    dataMode: adapter.mode,
    supabaseConnectivity,
    ...(connectivityHint ? { connectivityHint } : {}),
    freeTierGuardrails: {
      pdfRenderMode: FREE_TIER_BUDGET.PDF_RENDER_MODE,
      realtimeEnabled: FREE_TIER_BUDGET.ENABLE_SUPABASE_REALTIME,
      autoPollingEnabled: FREE_TIER_BUDGET.ENABLE_AUTO_POLLING,
      maxLogoBytes: FREE_TIER_BUDGET.MAX_LOGO_BYTES,
      maxPageSize: FREE_TIER_BUDGET.MAX_PAGE_SIZE,
    },
    timestamp: new Date().toISOString(),
  });
}
