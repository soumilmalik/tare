import { allowed } from "@/lib/lifeos/guard";
import { addIdea, IDEA_STATUSES, NotionError, setIdeaStatus } from "@/lib/lifeos/notion";

const PAGE_ID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
const AREAS = ["Health", "Academics", "Extracurricular", "Personal"];

function fail(e: unknown) {
  const status = e instanceof NotionError ? e.status : 500;
  return Response.json({ error: (e as Error).message || "Couldn't reach Notion." }, { status });
}

/** Add a new idea to the Notion Ideas database. */
export async function POST(request: Request) {
  if (!(await allowed())) return Response.json({ error: "Not allowed" }, { status: 403 });
  const b = (await request.json().catch(() => ({}))) as { idea?: string; area?: string };
  const idea = (b.idea ?? "").trim().slice(0, 300);
  if (!idea) return Response.json({ error: "Empty idea" }, { status: 400 });
  try {
    await addIdea(idea, b.area && AREAS.includes(b.area) ? b.area : null);
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

/** Change an idea's status in Notion. */
export async function PATCH(request: Request) {
  if (!(await allowed())) return Response.json({ error: "Not allowed" }, { status: 403 });
  const b = (await request.json().catch(() => ({}))) as { id?: string; status?: string };
  if (!b.id || !PAGE_ID.test(b.id) || !IDEA_STATUSES.includes(b.status as (typeof IDEA_STATUSES)[number])) return Response.json({ error: "Bad request" }, { status: 400 });
  try {
    await setIdeaStatus(b.id, b.status!);
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
