import "server-only";

/**
 * Reads and ticks tasks in one Notion Tasks database for the app owner.
 * Expects the columns Task (title), Done (checkbox), Due (date),
 * Priority (select), Area (select) and Type (select: One-off / Routine).
 * Docs: https://developers.notion.com/reference/query-a-data-source
 */

const NOTION = "https://api.notion.com/v1";
const VERSION = "2025-09-03";

export type Task = {
  id: string;
  title: string;
  done: boolean;
  due: string | null; // YYYY-MM-DD
  priority: string | null;
  area: string | null;
  routine: boolean;
};

export class TasksError extends Error {
  constructor(
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}

/** Only the owner (NOTION_TASKS_EMAIL, else ADMIN_EMAIL) sees Notion tasks. */
export function isTasksOwner(email: string) {
  const owner = (process.env.NOTION_TASKS_EMAIL || process.env.ADMIN_EMAIL || "").toLowerCase();
  return Boolean(owner) && email.toLowerCase() === owner;
}

export function tasksConfigured() {
  return Boolean(process.env.NOTION_TOKEN && process.env.NOTION_TASKS_DATA_SOURCE_ID);
}

async function notion<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(`${NOTION}/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
      "Notion-Version": VERSION,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { message?: string }).message ?? `HTTP ${res.status}`;
    throw new TasksError(`Notion: ${msg}`, res.status === 404 ? 404 : 502);
  }
  return data as T;
}

type Prop = {
  type: string;
  title?: { plain_text: string }[];
  checkbox?: boolean;
  date?: { start: string } | null;
  select?: { name: string } | null;
};
type Page = { id: string; properties: Record<string, Prop> };

function toTask(p: Page): Task {
  const pr = p.properties;
  return {
    id: p.id,
    title: (pr.Task?.title ?? []).map((t) => t.plain_text).join("").trim() || "Untitled",
    done: Boolean(pr.Done?.checkbox),
    due: pr.Due?.date?.start?.slice(0, 10) ?? null,
    priority: pr.Priority?.select?.name ?? null,
    area: pr.Area?.select?.name ?? null,
    routine: pr.Type?.select?.name === "Routine",
  };
}

/**
 * Tasks that matter for `today` and `yesterday` (YYYY-MM-DD):
 * open one-offs due on or before today, plus anything due yesterday or today.
 */
export async function loadTasks(today: string, yesterday: string): Promise<Task[]> {
  const filter = {
    or: [
      {
        and: [
          { property: "Done", checkbox: { equals: false } },
          { property: "Due", date: { on_or_before: today } },
          { property: "Type", select: { does_not_equal: "Routine" } },
        ],
      },
      {
        and: [
          { property: "Due", date: { on_or_after: yesterday } },
          { property: "Due", date: { on_or_before: today } },
        ],
      },
    ],
  };
  const tasks: Task[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 3; i++) {
    const res = await notion<{ results: Page[]; has_more: boolean; next_cursor: string | null }>(
      `data_sources/${process.env.NOTION_TASKS_DATA_SOURCE_ID}/query`,
      {
        method: "POST",
        body: JSON.stringify({ filter, page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
      },
    );
    tasks.push(...res.results.map(toTask));
    if (!res.has_more || !res.next_cursor) break;
    cursor = res.next_cursor;
  }
  return tasks;
}

export async function setTaskDone(id: string, done: boolean) {
  await notion(`pages/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ properties: { Done: { checkbox: done } } }),
  });
}
