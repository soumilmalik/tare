import "server-only";

/**
 * Reads and writes the Notion "Life" databases: Tasks, Money and Ideas.
 * Notion stays the single source of truth; Life OS never keeps its own copy,
 * so a tick in either place shows in the other on the next refresh.
 */

const NOTION = "https://api.notion.com/v1";
const VERSION = "2025-09-03";

export class NotionError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

export function notionConfigured() {
  return Boolean(process.env.NOTION_TOKEN);
}

async function notion<T>(path: string, init: RequestInit): Promise<T> {
  if (!process.env.NOTION_TOKEN) throw new NotionError("NOTION_TOKEN is not set", 503);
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
    throw new NotionError(`Notion: ${msg}`, res.status === 404 ? 404 : 502);
  }
  return data as T;
}

type Prop = {
  type: string;
  title?: { plain_text: string }[];
  rich_text?: { plain_text: string }[];
  checkbox?: boolean;
  number?: number | null;
  date?: { start: string } | null;
  select?: { name: string } | null;
  created_time?: string;
};
type Page = { id: string; url: string; properties: Record<string, Prop> };
type QueryRes = { results: Page[]; has_more: boolean; next_cursor: string | null };

async function queryAll(dataSource: string, body: object, max = 5) {
  const out: Page[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < max; i++) {
    const res = await notion<QueryRes>(`data_sources/${dataSource}/query`, {
      method: "POST",
      body: JSON.stringify({ ...body, page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
    });
    out.push(...res.results);
    if (!res.has_more || !res.next_cursor) break;
    cursor = res.next_cursor;
  }
  return out;
}

const text = (p?: Prop) => (p?.title ?? p?.rich_text ?? []).map((t) => t.plain_text).join("").trim();

/* ---------- Tasks ---------- */

export type Task = {
  id: string;
  title: string;
  done: boolean;
  due: string | null;
  priority: string | null;
  effort: string | null;
  area: string | null;
  routine: boolean;
};

function toTask(p: Page): Task {
  const pr = p.properties;
  return {
    id: p.id,
    title: text(pr.Task) || "Untitled",
    done: Boolean(pr.Done?.checkbox),
    due: pr.Due?.date?.start?.slice(0, 10) ?? null,
    priority: pr.Priority?.select?.name ?? null,
    effort: pr.Effort?.select?.name ?? null,
    area: pr.Area?.select?.name ?? null,
    routine: pr.Type?.select?.name === "Routine",
  };
}

/** Open one-offs due on or before `today`, plus everything due from `from` to `to`. */
export async function loadTasks(today: string, from: string, to: string): Promise<Task[]> {
  const ds = process.env.NOTION_TASKS_DATA_SOURCE_ID;
  if (!ds) throw new NotionError("NOTION_TASKS_DATA_SOURCE_ID is not set", 503);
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
          { property: "Due", date: { on_or_after: from } },
          { property: "Due", date: { on_or_before: to } },
        ],
      },
    ],
  };
  const pages = await queryAll(ds, { filter });
  const seen = new Set<string>();
  return pages.map(toTask).filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
}

export async function setTaskDone(id: string, done: boolean) {
  await notion(`pages/${id}`, { method: "PATCH", body: JSON.stringify({ properties: { Done: { checkbox: done } } }) });
}

/* ---------- Money ---------- */

export type MoneyRow = {
  id: string;
  item: string;
  amount: number;
  date: string | null;
  from: string | null;
  category: string | null;
  type: string | null;
  reimburse: boolean;
  reimbursed: boolean;
};

export async function loadMoney(): Promise<MoneyRow[]> {
  const ds = process.env.NOTION_MONEY_DATA_SOURCE_ID;
  if (!ds) throw new NotionError("NOTION_MONEY_DATA_SOURCE_ID is not set", 503);
  const pages = await queryAll(ds, { sorts: [{ property: "Date", direction: "descending" }] });
  return pages.map((p) => {
    const pr = p.properties;
    return {
      id: p.id,
      item: text(pr.Item) || "Untitled",
      amount: Number(pr.Amount?.number ?? 0),
      date: pr.Date?.date?.start?.slice(0, 10) ?? null,
      from: pr.From?.select?.name ?? null,
      category: pr.Category?.select?.name ?? null,
      type: pr.Type?.select?.name ?? null,
      reimburse: Boolean(pr.Reimburse?.checkbox),
      reimbursed: Boolean(pr.Reimbursed?.checkbox),
    };
  });
}

/* ---------- Ideas ---------- */

export type Idea = {
  id: string;
  idea: string;
  area: string | null;
  status: string | null;
  nudge: string | null;
  notes: string;
  captured: string | null;
};

export const IDEA_STATUSES = ["Someday", "Planned", "Done", "Dropped"] as const;

export async function loadIdeas(): Promise<Idea[]> {
  const ds = process.env.NOTION_IDEAS_DATA_SOURCE_ID;
  if (!ds) throw new NotionError("NOTION_IDEAS_DATA_SOURCE_ID is not set", 503);
  const pages = await queryAll(ds, { sorts: [{ timestamp: "created_time", direction: "descending" }] });
  return pages.map((p) => {
    const pr = p.properties;
    return {
      id: p.id,
      idea: text(pr.Idea) || "Untitled",
      area: pr.Area?.select?.name ?? null,
      status: pr.Status?.select?.name ?? null,
      nudge: pr["Nudge me on"]?.date?.start?.slice(0, 10) ?? null,
      notes: text(pr.Notes),
      captured: pr.Captured?.created_time ?? null,
    };
  });
}

export async function setIdeaStatus(id: string, status: string) {
  await notion(`pages/${id}`, { method: "PATCH", body: JSON.stringify({ properties: { Status: { select: { name: status } } } }) });
}

export async function addIdea(idea: string, area: string | null) {
  const ds = process.env.NOTION_IDEAS_DATA_SOURCE_ID;
  if (!ds) throw new NotionError("NOTION_IDEAS_DATA_SOURCE_ID is not set", 503);
  const properties: Record<string, unknown> = {
    Idea: { title: [{ text: { content: idea } }] },
    Status: { select: { name: "Someday" } },
  };
  if (area) properties.Area = { select: { name: area } };
  await notion("pages", { method: "POST", body: JSON.stringify({ parent: { type: "data_source_id", data_source_id: ds }, properties }) });
}
