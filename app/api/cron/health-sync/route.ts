import { connectedUserIds, syncUser } from "@/lib/google-health/server";

/** Runs hourly (Supabase pg_cron → this URL): pulls the last 2 days for everyone connected. */
export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.GOOGLE_HEALTH_CLIENT_ID) return Response.json({ skipped: "not configured" });
  const results: Record<string, unknown> = {};
  for (const userId of await connectedUserIds()) {
    results[userId] = await syncUser(userId, 2).catch((e: Error) => ({ error: e.message }));
  }
  return Response.json({ synced: Object.keys(results).length });
}
