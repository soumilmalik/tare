import { requireUser } from "@/lib/ai";
import { createAdminClient } from "@/lib/supabase/admin";

/** Whether Google Health is connected for the signed-in user (tokens stay server-side). */
export async function GET() {
  try {
    const userId = await requireUser();
    const { data } = await createAdminClient()
      .from("google_health_tokens")
      .select("refresh_token, refresh_expires_at, last_synced_at, last_error")
      .eq("user_id", userId)
      .maybeSingle();
    return Response.json({
      connected: Boolean(data?.refresh_token),
      expiresAt: data?.refresh_token ? data.refresh_expires_at : null,
      lastSyncedAt: data?.last_synced_at ?? null,
      needsReconnect: Boolean(data && !data.refresh_token),
      configured: Boolean(process.env.GOOGLE_HEALTH_CLIENT_ID && process.env.GOOGLE_HEALTH_CLIENT_SECRET),
    });
  } catch {
    return Response.json({ error: "Please sign in again." }, { status: 401 });
  }
}
