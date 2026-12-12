import { canUseDayTab } from "@/lib/day-access";
import { loadTasks, setTaskDone, tasksConfigured, TasksError } from "@/lib/notion-tasks";
import { createClient } from "@/lib/supabase/server";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_ID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

async function ownerEmail() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) throw new TasksError("Please sign in again.", 401);
  return String(data.claims.email ?? "");
}

function fail(e: unknown) {
  const status = e instanceof TasksError ? e.status : 500;
  return Response.json({ error: (e as Error).message || "Couldn't reach Notion." }, { status });
}

/** Today's and yesterday's Notion tasks, only for accounts allowed the Day tab. */
export async function GET(request: Request) {
  try {
    const email = await ownerEmail();
    if (!canUseDayTab(email)) return Response.json({ enabled: false });
    if (!tasksConfigured()) return Response.json({ enabled: true, configured: false });
    const url = new URL(request.url);
    const today = url.searchParams.get("today") ?? "";
    const yesterday = url.searchParams.get("yesterday") ?? "";
    if (!DATE.test(today) || !DATE.test(yesterday)) return Response.json({ error: "Bad date." }, { status: 400 });
    const tasks = await loadTasks(today, yesterday);
    return Response.json({ enabled: true, configured: true, tasks });
  } catch (e) {
    return fail(e);
  }
}

/** Tick or untick one task. */
export async function PATCH(request: Request) {
  try {
    const email = await ownerEmail();
    if (!canUseDayTab(email) || !tasksConfigured()) return Response.json({ error: "Not allowed" }, { status: 403 });
    const body = (await request.json().catch(() => ({}))) as { id?: string; done?: boolean };
    if (!body.id || !PAGE_ID.test(body.id) || typeof body.done !== "boolean") {
      return Response.json({ error: "Bad request." }, { status: 400 });
    }
    await setTaskDone(body.id, body.done);
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
