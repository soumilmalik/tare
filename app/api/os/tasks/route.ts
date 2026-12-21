import { allowed } from "@/lib/lifeos/guard";
import { loadTasks, NotionError, setTaskDone } from "@/lib/lifeos/notion";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_ID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

function fail(e: unknown) {
  const status = e instanceof NotionError ? e.status : 500;
  return Response.json({ error: (e as Error).message || "Couldn't reach Notion." }, { status });
}

/** Tasks straight from Notion, so a tick made in Notion shows up here on the next poll. */
export async function GET(request: Request) {
  if (!(await allowed())) return Response.json({ error: "Not allowed" }, { status: 403 });
  const u = new URL(request.url);
  const today = u.searchParams.get("today") ?? "";
  const from = u.searchParams.get("from") ?? today;
  const to = u.searchParams.get("to") ?? today;
  if (![today, from, to].every((d) => DATE.test(d))) return Response.json({ error: "Bad date" }, { status: 400 });
  try {
    return Response.json({ tasks: await loadTasks(today, from, to) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(e);
  }
}

/** Tick or untick one task in Notion. */
export async function PATCH(request: Request) {
  if (!(await allowed())) return Response.json({ error: "Not allowed" }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { id?: string; done?: boolean };
  if (!body.id || !PAGE_ID.test(body.id) || typeof body.done !== "boolean") return Response.json({ error: "Bad request" }, { status: 400 });
  try {
    await setTaskDone(body.id, body.done);
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
