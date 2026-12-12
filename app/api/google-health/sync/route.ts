import { requireUser } from "@/lib/ai";
import { HealthError, syncUser } from "@/lib/google-health/server";

/** "Sync now" button: pull the last 3 days for the signed-in user. */
export async function POST() {
  try {
    const userId = await requireUser();
    const result = await syncUser(userId, 3);
    return Response.json(result);
  } catch (e) {
    const status = e instanceof HealthError ? e.status : (e as { status?: number }).status ?? 500;
    return Response.json({ error: (e as Error).message || "Sync failed." }, { status });
  }
}
