import { canUseDayTab } from "@/lib/day-access";
import { createClient } from "@/lib/supabase/server";

/** Whether the signed-in account can see the Day tab. */
export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email ? String(data.claims.email) : null;
  return Response.json({ enabled: canUseDayTab(email) }, { headers: { "Cache-Control": "no-store" } });
}
