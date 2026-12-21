import "server-only";
import { isAllowed } from "@/lib/lifeos/access";
import { createClient } from "@/lib/supabase/server";

/** True only for a signed-in, allowed account. API routes check this as well as the proxy. */
export async function allowed() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return Boolean(data?.claims?.sub) && isAllowed(data?.claims?.email ? String(data.claims.email) : null);
}
