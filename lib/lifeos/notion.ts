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

// Data source ids of the Notion "Life" databases (not secrets; env vars can override).
const DS = {
  tasks: process.env.NOTION_TASKS_DATA_SOURCE_ID || "431c3cb8-d496-8142-83c6-000b51c98249",
  money: process.env.NOTION_MONEY_DATA_SOURCE_ID || "43ac3cb8-d496-812d-b579-000b1abb27ee",
  ideas: process.env.NOTION_IDEAS_DATA_SOURCE_ID || "431c3cb8-d496-8147-b1d9-000b0e3023cf",
};

export function notionConfigured() {
  return Boolean(process.env.NOTION_TOKEN);
}

export type NotionHealth = "ok" | "no-token" | "bad-token" | "not-shared" | "error";
let health: { at: number; v: NotionHealth } | null = null;

/** Checks once a minute whether Life OS can read the Tasks database, so pages can say why Notion data is missing. */
export async function notionHealth(): Promise<NotionHealth> {
  if (!process.env.NOTION_TOKEN) return "no-token";
  if (health && Date.now() - health.at < 60_000) return health.v;
  let v: NotionHealth = "ok";
  try {
    await notion(`data_sources/${DS.tasks}/query`, { method: "POST", body: JSON.stringify({ page_size: 1 }) });
  } catch (e) {
    const s = e instanceof NotionError ? e.status : 0;
    v = s === 404 ? "not-shared" : s === 401 ? "bad-token" : "error";
  }
  health = { at: Date.now(), v };
  return v;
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
    throw new NotionError(`Notion: ${msg}`, res.status === 404 || res.status === 401 ? res.status : 502);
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
  /** Notion's Type (One-off / Routine), or null when it was left empty. */
  kind: string | null;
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
    kind: pr.Type?.select?.name ?? null,
  };
}

/** Open one-offs due on or before `today`, plus everything due from `from` to `to`. */
export async function loadTasks(today: string, from: string, to: string): Promise<Task[]> {
  const ds = DS.tasks;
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
  /** Pocket money only: "Cash" or "Online". Empty counts as Online. */
  mode: string | null;
};

export async function loadMoney(): Promise<MoneyRow[]> {
  const ds = DS.money;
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
      mode: pr.Mode?.select?.name ?? null,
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
  const ds = DS.ideas;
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
  const ds = DS.ideas;
  const properties: Record<string, unknown> = {
    Idea: { title: [{ text: { content: idea } }] },
    Status: { select: { name: "Someday" } },
  };
  if (area) properties.Area = { select: { name: area } };
  await notion("pages", { method: "POST", body: JSON.stringify({ parent: { type: "data_source_id", data_source_id: ds }, properties }) });
}
