import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Server-only client with the secret key. Only ever reads the one Tare user in TARE_USER_ID. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
