import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_TZ, logicalDate } from "@/lib/dates";

/**
 * Google Health API (successor to the Fitbit Web API) — OAuth + a small sync
 * that copies sleep, resting heart rate, HRV, steps and workouts into Supabase,
 * and copies Tare's meals and water back out to Google Health.
 * Docs: https://developers.google.com/health
 */

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://health.googleapis.com/v4/users/me/dataTypes";

export const SCOPES = [
  "https://www.googleapis.com/auth/googlehealth.sleep.readonly",
  "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly",
  "https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly",
  // Lets Tare add meals and water to Google Health. Older sign-ins don't have
  // it; those keep reading as before and skip the copy until they reconnect.
  "https://www.googleapis.com/auth/googlehealth.nutrition.writeonly",
];
const NUTRITION_WRITE_SCOPE = "https://www.googleapis.com/auth/googlehealth.nutrition.writeonly";

// Refresh tokens last 7 days while the Google project is in "Testing" mode.
const TESTING_REFRESH_DAYS = 7;

export class HealthError extends Error {
  constructor(
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}

function clientCreds() {
  const id = process.env.GOOGLE_HEALTH_CLIENT_ID;
  const secret = process.env.GOOGLE_HEALTH_CLIENT_SECRET;
  if (!id || !secret) throw new HealthError("Google Health isn't set up on the server yet.", 501);
  return { id, secret };
}

export function redirectUri(origin: string) {
  return process.env.GOOGLE_HEALTH_REDIRECT_URI || `${origin}/api/google-health/callback`;
}

export function authUrl(origin: string, state: string) {
  const { id } = clientCreds();
  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    // Pick the Fitbit Google account (it can differ from the Tare login), and
    // always hand back a refresh token.
    prompt: "select_account consent",
    include_granted_scopes: "true",
    state,
  });
  return `${AUTH_URL}?${params}`;
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  error?: string;
  error_description?: string;
};

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const { id, secret } = clientCreds();
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, ...body }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok) {
    const err = new HealthError(data.error_description || data.error || `Token request failed (${res.status})`, 400);
    (err as HealthError & { code?: string }).code = data.error;
    throw err;
  }
  return data;
}

/** Swap the one-time code for tokens and store them for this user. */
export async function saveTokensFromCode(userId: string, code: string, origin: string) {
  const t = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri(origin) });
  if (!t.refresh_token) throw new HealthError("Google didn't send a refresh token. Try connecting again.", 400);
  const now = Date.now();
  const db = createAdminClient();
  const { error } = await db.from("google_health_tokens").upsert({
    user_id: userId,
    refresh_token: t.refresh_token,
    access_token: t.access_token,
    access_token_expires_at: new Date(now + (t.expires_in - 60) * 1000).toISOString(),
    scope: t.scope ?? null,
    connected_at: new Date(now).toISOString(),
    refresh_expires_at: new Date(now + TESTING_REFRESH_DAYS * 86400_000).toISOString(),
    last_error: null,
  });
  if (error) throw new HealthError(error.message);
}

async function accessTokenFor(userId: string): Promise<string> {
  const db = createAdminClient();
  const { data: row } = await db
    .from("google_health_tokens")
    .select("refresh_token, access_token, access_token_expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (!row?.refresh_token) throw new HealthError("Google Health isn't connected.", 409);
  if (row.access_token && row.access_token_expires_at && new Date(row.access_token_expires_at) > new Date()) {
    return row.access_token;
  }
  try {
    const t = await tokenRequest({ refresh_token: row.refresh_token, grant_type: "refresh_token" });
    await db
      .from("google_health_tokens")
      .update({
        access_token: t.access_token,
        access_token_expires_at: new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString(),
        last_error: null,
      })
      .eq("user_id", userId);
    return t.access_token;
  } catch (e) {
    if ((e as { code?: string }).code === "invalid_grant") {
      // Expired (7-day Testing limit) or revoked: the user has to connect again.
      await db
        .from("google_health_tokens")
        .update({ refresh_token: null, access_token: null, last_error: "reconnect" })
        .eq("user_id", userId);
      throw new HealthError("Your Google Health sign-in expired. Connect again.", 409);
    }
    throw e;
  }
}

async function api<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: { message?: string } }).error?.message ?? `HTTP ${res.status}`;
    throw new HealthError(`Google Health: ${msg}`, res.status);
  }
  return data as T;
}

/** Every page of a list or reconcile call (at most 8 pages). */
async function listAll(token: string, path: string): Promise<DataPoint[]> {
  const out: DataPoint[] = [];
  let pageToken: string | undefined;
  for (let i = 0; i < 8; i++) {
    const res = await api<ListResponse>(token, pageToken ? `${path}&pageToken=${encodeURIComponent(pageToken)}` : path);
    out.push(...(res.dataPoints ?? []));
    if (!res.nextPageToken) break;
    pageToken = res.nextPageToken;
  }
  return out;
}

// --- Shapes (only the fields we read) -------------------------------------------

type GDate = { year: number; month: number; day: number };
type CivilDateTime = { date: GDate };
type Interval = {
  startTime?: string;
  startUtcOffset?: string;
  endTime?: string;
  endUtcOffset?: string;
  // Output-only and often missing from list and reconcile responses.
  civilStartTime?: CivilDateTime;
  civilEndTime?: CivilDateTime;
};
type DataPoint = {
  name?: string;
  /** reconcile responses name the point here instead of `name`. */
  dataPointName?: string;
  sleep?: {
    interval: Interval;
    metadata?: { mainSleep?: boolean };
    summary?: { minutesAsleep?: number | string; stagesSummary?: { type: string; minutes?: number | string }[] };
  };
  dailyRestingHeartRate?: { date: GDate; beatsPerMinute: string | number };
  dailyHeartRateVariability?: { date: GDate; averageHeartRateVariabilityMilliseconds?: number };
  exercise?: { interval: Interval; exerciseType?: string; displayName?: string; activeDuration?: string };
};
type ListResponse = { dataPoints?: DataPoint[]; nextPageToken?: string };
type RollupResponse = {
  rollupDataPoints?: { civilStartTime?: CivilDateTime; steps?: Record<string, unknown> }[];
};

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d?: GDate) => (d ? `${d.year}-${pad(d.month)}-${pad(d.day)}` : null);
const toGDate = (s: string): GDate => {
  const [year, month, day] = s.split("-").map(Number);
  return { year, month, day };
};
const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const num = (v: unknown) => (v === undefined || v === null || v === "" ? null : Number(v));
/** First numeric value in an object (rollup value field names vary by type). */
const firstNumber = (o?: Record<string, unknown>) => {
  for (const v of Object.values(o ?? {})) {
    const n = Number(v);
    if (typeof v !== "object" && Number.isFinite(n)) return n;
  }
  return null;
};
/**
 * The local calendar date of a session edge. Uses the civil time when Google
 * sends it; otherwise the UTC time shifted by its UTC offset ("19800s"), and
 * as a last resort the profile's time zone.
 */
function localDay(civil: CivilDateTime | undefined, utc: string | undefined, offset: string | undefined, tz: string) {
  const fromCivil = iso(civil?.date);
  if (fromCivil) return fromCivil;
  if (!utc) return null;
  const ms = Date.parse(utc);
  if (!Number.isFinite(ms)) return null;
  const secs = offset ? parseFloat(offset) : NaN;
  if (Number.isFinite(secs)) return new Date(ms + secs * 1000).toISOString().slice(0, 10);
  return logicalDate(new Date(ms), tz, 0);
}
const durationMinutes = (d?: string) => (d ? Math.round((parseFloat(d) / 60) * 10) / 10 : null);

type DayRow = {
  sleep_minutes?: number | null;
  sleep_deep_minutes?: number | null;
  sleep_rem_minutes?: number | null;
  sleep_light_minutes?: number | null;
  sleep_awake_minutes?: number | null;
  sleep_start?: string | null;
  sleep_end?: string | null;
  resting_hr?: number | null;
  hrv_ms?: number | null;
  steps?: number | null;
};

/**
 * Pull the last `days` days for one user and store them. Each data type is
 * fetched separately so one failing type doesn't stop the others.
 */
export async function syncUser(userId: string, days = 3) {
  const db = createAdminClient();
  const { data: profile } = await db
    .from("profiles")
    .select("timezone")
    .eq("user_id", userId)
    .maybeSingle();
  const tz = profile?.timezone || DEFAULT_TZ;
  // Calendar date (not Tare's 3 AM logical date): Google dates are civil dates.
  const today = logicalDate(new Date(), tz, 0);
  const start = addDays(today, -(days - 1));
  const endExclusive = addDays(today, 1);
  const token = await accessTokenFor(userId);

  const byDay = new Map<string, DayRow>();
  const row = (day: string) => byDay.get(day) ?? byDay.set(day, {}).get(day)!;
  const problems: string[] = [];

  // Sleep — counted on the day you woke up. Every session that ends that day is added up
  // (main sleep + going back to bed + naps), like Fitbit's daily total. Bed and wake times
  // stay those of the main sleep.
  try {
    // reconcile merges overlapping records from several sources (Google's advice for sleep).
    const filter = `sleep.interval.civil_end_time >= "${start}" AND sleep.interval.civil_end_time < "${endExclusive}"`;
    const points = await listAll(token, `sleep/dataPoints:reconcile?pageSize=25&filter=${encodeURIComponent(filter)}`);
    type Sleep = NonNullable<DataPoint["sleep"]>;
    const perDay = new Map<string, Sleep[]>();
    for (const p of points) {
      const s = p.sleep;
      const day = s ? localDay(s.interval.civilEndTime, s.interval.endTime, s.interval.endUtcOffset, tz) : null;
      if (!s || !day) continue;
      perDay.set(day, [...(perDay.get(day) ?? []), s]);
    }
    const mins = (s: Sleep) => num(s.summary?.minutesAsleep) ?? 0;
    const ms = (t?: string) => (t ? Date.parse(t) : NaN);
    const best = new Map<string, Sleep>();
    for (const [day, all] of perDay) {
      // Main sleep first, then longest; skip any session overlapping one already counted (no double counting).
      const sorted = [...all].sort((a, b) => Number(!!b.metadata?.mainSleep) - Number(!!a.metadata?.mainSleep) || mins(b) - mins(a));
      const kept: Sleep[] = [];
      for (const s of sorted) {
        const a0 = ms(s.interval.startTime), a1 = ms(s.interval.endTime);
        const overlaps = kept.some((k) => a0 < ms(k.interval.endTime) && ms(k.interval.startTime) < a1);
        if (!overlaps) kept.push(s);
      }
      const main = kept[0];
      best.set(day, main);
      const total = (f: (s: Sleep) => number | null) => {
        const vals = kept.map(f).filter((v): v is number => v != null);
        return vals.length ? vals.reduce((x, y) => x + y, 0) : null;
      };
      const stage = (t: string) => total((s) => num(s.summary?.stagesSummary?.find((x) => x.type === t)?.minutes));
      Object.assign(row(day), {
        sleep_minutes: total((s) => num(s.summary?.minutesAsleep)),
        sleep_deep_minutes: stage("DEEP"),
        sleep_rem_minutes: stage("REM"),
        sleep_light_minutes: stage("LIGHT"),
        sleep_awake_minutes: stage("AWAKE"),
        sleep_start: main.interval.startTime ?? null,
        sleep_end: main.interval.endTime ?? null,
      });
    }
    const sleeps = points.filter((p) => p.sleep).length;
    // Kept in last_error (not shown in the app) so an empty sync can be told apart from a parsing bug.
    if (!sleeps) problems.push("sleep: Google returned no records for these days");
    else if (!best.size) problems.push(`sleep: ${sleeps} records came back but none had a readable date`);
  } catch (e) {
    problems.push(`sleep: ${(e as Error).message}`);
  }

  // Resting heart rate and HRV — one data point per day, newest first.
  try {
    const res = await api<ListResponse>(token, `daily-resting-heart-rate/dataPoints?pageSize=${days + 7}`);
    for (const p of res.dataPoints ?? []) {
      const day = iso(p.dailyRestingHeartRate?.date);
      if (day && day >= start && day < endExclusive) row(day).resting_hr = num(p.dailyRestingHeartRate?.beatsPerMinute);
    }
  } catch (e) {
    problems.push(`resting HR: ${(e as Error).message}`);
  }
  try {
    const res = await api<ListResponse>(token, `daily-heart-rate-variability/dataPoints?pageSize=${days + 7}`);
    for (const p of res.dataPoints ?? []) {
      const day = iso(p.dailyHeartRateVariability?.date);
      const ms = p.dailyHeartRateVariability?.averageHeartRateVariabilityMilliseconds;
      if (day && day >= start && day < endExclusive && ms != null) row(day).hrv_ms = Math.round(ms * 10) / 10;
    }
  } catch (e) {
    problems.push(`HRV: ${(e as Error).message}`);
  }

  // Steps — daily totals.
  try {
    const res = await api<RollupResponse>(token, "steps/dataPoints:dailyRollUp", {
      method: "POST",
      body: JSON.stringify({ range: { start: { date: toGDate(start) }, end: { date: toGDate(endExclusive) } } }),
    });
    for (const p of res.rollupDataPoints ?? []) {
      const day = iso(p.civilStartTime?.date);
      const steps = firstNumber(p.steps);
      if (day && steps != null) row(day).steps = Math.round(steps);
    }
  } catch (e) {
    problems.push(`steps: ${(e as Error).message}`);
  }

  // Workouts.
  const workouts: Record<string, unknown>[] = [];
  try {
    const filter = `exercise.interval.civil_start_time >= "${start}" AND exercise.interval.civil_start_time < "${endExclusive}"`;
    const points = await listAll(token, `exercise/dataPoints:reconcile?pageSize=25&filter=${encodeURIComponent(filter)}`);
    for (const p of points) {
      const ex = p.exercise;
      const day = ex ? localDay(ex.interval.civilStartTime, ex.interval.startTime, ex.interval.startUtcOffset, tz) : null;
      const id = p.name ?? p.dataPointName ?? (ex?.interval.startTime ? `exercise-${ex.interval.startTime}` : null);
      if (!ex || !day || !ex.interval.startTime || !id) continue;
      workouts.push({
        user_id: userId,
        id,
        day,
        start_time: ex.interval.startTime,
        end_time: ex.interval.endTime ?? null,
        exercise_type: ex.exerciseType ?? null,
        display_name: ex.displayName ?? null,
        active_minutes: durationMinutes(ex.activeDuration),
        raw: ex,
        synced_at: new Date().toISOString(),
      });
    }
    if (!points.some((p) => p.exercise)) problems.push("workouts: Google returned none for these days");
  } catch (e) {
    problems.push(`workouts: ${(e as Error).message}`);
  }

  // One upsert per day, sending only the fields we got, so a missing type
  // never blanks out what an earlier sync stored.
  for (const [day, fields] of byDay) {
    const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null && v !== undefined));
    if (!Object.keys(clean).length) continue;
    await db
      .from("health_daily")
      .upsert({ user_id: userId, day, ...clean, synced_at: new Date().toISOString() }, { onConflict: "user_id,day" });
  }
  if (workouts.length) await db.from("health_workouts").upsert(workouts, { onConflict: "user_id,id" });

  // Copy Tare's meals and water to Google Health (only with the write permission).
  const { data: tokenRow } = await db.from("google_health_tokens").select("scope").eq("user_id", userId).maybeSingle();
  let pushed = { meals: 0, water: 0 };
  if (tokenRow?.scope?.split(" ").includes(NUTRITION_WRITE_SCOPE)) {
    try {
      pushed = await pushNutrition(userId, token, tz, start, problems);
    } catch (e) {
      problems.push(`copy to Google: ${(e as Error).message}`);
    }
  }

  await db
    .from("google_health_tokens")
    .update({ last_synced_at: new Date().toISOString(), last_error: problems.length ? problems.join(" | ").slice(0, 500) : null })
    .eq("user_id", userId);

  return { days: byDay.size, workouts: workouts.length, pushed, problems };
}

// --- Copying meals and water to Google Health ------------------------------------

type PushItem = {
  kind: "meal" | "water";
  id: string;
  /** False once the meal is deleted or the glass is undone. */
  live: boolean;
  /** Changes whenever what Google holds would need to change. */
  fingerprint: string;
  body: () => Record<string, unknown>;
};
type PushRow = { kind: string; source_id: string; remote_name: string | null; fingerprint: string; pushed_at: string };

const DATA_TYPE = { meal: "nutrition-log", water: "hydration-log" } as const;
// A pass that crashed mid-copy leaves "pending"; after this long another pass takes over.
const STALE_PENDING_MS = 15 * 60_000;

/** The zone's UTC offset at that moment, as Google wants it ("19800s"). */
function utcOffset(at: Date, tz: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return `${Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 1000)}s`;
}

function interval(at: string, seconds: number, tz: string) {
  const start = new Date(at);
  const end = new Date(start.getTime() + seconds * 1000);
  return {
    startTime: start.toISOString(),
    startUtcOffset: utcOffset(start, tz),
    endTime: end.toISOString(),
    endUtcOffset: utcOffset(end, tz),
  };
}

function localHour(at: string, tz: string) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", hour: "2-digit" }).format(new Date(at)));
}

function mealType(at: string, tz: string) {
  const h = localHour(at, tz);
  if (h >= 4 && h < 11) return "BREAKFAST";
  if (h >= 11 && h < 16) return "LUNCH";
  if (h >= 19 && h < 23) return "DINNER";
  return "SNACK";
}

/** Grams or kcal inside Google's allowed range, to one decimal. */
const amount = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(100000, Math.max(0, Math.round(n * 10) / 10)) : 0;
};

type Meal = {
  id: string;
  logged_at: string;
  title: string;
  items: { kcal?: unknown; protein?: unknown; carbs?: unknown; fat?: unknown; fibre?: unknown }[] | null;
  total_kcal: number;
  total_protein: number | string;
  deleted_at: string | null;
};

function mealItem(m: Meal, tz: string): PushItem {
  const items = Array.isArray(m.items) ? m.items : [];
  const sum = (k: "carbs" | "fat" | "fibre") => amount(items.reduce((t, i) => t + (Number(i?.[k]) || 0), 0));
  const values = {
    title: m.title,
    at: m.logged_at,
    kcal: amount(m.total_kcal),
    protein: amount(m.total_protein),
    carbs: sum("carbs"),
    fat: sum("fat"),
    fibre: sum("fibre"),
  };
  return {
    kind: "meal",
    id: m.id,
    live: !m.deleted_at,
    fingerprint: JSON.stringify(values),
    body: () => ({
      nutritionLog: {
        interval: interval(m.logged_at, 60, tz),
        foodDisplayName: m.title,
        mealType: mealType(m.logged_at, tz),
        energy: { kcal: values.kcal },
        totalCarbohydrate: { grams: values.carbs },
        totalFat: { grams: values.fat },
        nutrients: [
          { nutrient: "PROTEIN", quantity: { grams: values.protein } },
          ...(values.fibre ? [{ nutrient: "DIETARY_FIBER", quantity: { grams: values.fibre } }] : []),
        ],
      },
    }),
  };
}

/**
 * Copy meals and glasses of water from `start` onwards to Google Health, and
 * keep them matched: an edited meal is replaced (Google can't edit a meal
 * logged without a food from its database), a deleted meal or undone glass is
 * removed. google_health_pushes remembers what Google holds for each row.
 */
async function pushNutrition(userId: string, token: string, tz: string, start: string, problems: string[]) {
  const db = createAdminClient();
  const [{ data: meals, error: mealErr }, { data: water, error: waterErr }] = await Promise.all([
    db
      .from("meal_logs")
      .select("id, logged_at, title, items, total_kcal, total_protein, deleted_at")
      .eq("user_id", userId)
      .gte("logical_date", start),
    db.from("water_logs").select("id, ml, logged_at").eq("user_id", userId).gte("logical_date", start).order("logged_at"),
  ]);
  if (mealErr || waterErr) throw new Error((mealErr ?? waterErr)!.message);

  const items: PushItem[] = ((meals ?? []) as Meal[]).map((m) => mealItem(m, tz));

  // Water is one +250 row per glass; a -250 row undoes the latest glass.
  const glasses = (water ?? []) as { id: string; ml: number; logged_at: string }[];
  const kept: typeof glasses = [];
  for (const g of glasses) {
    if (g.ml > 0) kept.push(g);
    else kept.pop();
  }
  const keptIds = new Set(kept.map((g) => g.id));
  for (const g of glasses) {
    if (g.ml <= 0) continue;
    items.push({
      kind: "water",
      id: g.id,
      live: keptIds.has(g.id),
      fingerprint: `${g.ml}@${g.logged_at}`,
      body: () => ({
        hydrationLog: {
          interval: interval(g.logged_at, 1, tz),
          amountConsumed: { milliliters: g.ml, userProvidedUnit: "MILLILITER" },
        },
      }),
    });
  }
  if (!items.length) return { meals: 0, water: 0 };

  const rows = new Map<string, PushRow>();
  const ids = items.map((i) => i.id);
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db
      .from("google_health_pushes")
      .select("kind, source_id, remote_name, fingerprint, pushed_at")
      .eq("user_id", userId)
      .in("source_id", ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as PushRow[]) rows.set(`${r.kind}:${r.source_id}`, r);
  }

  const created = { meals: 0, water: 0 };
  const failures: string[] = [];
  const now = () => new Date().toISOString();

  for (const item of items) {
    const row = rows.get(`${item.kind}:${item.id}`);
    if (row && row.fingerprint === item.fingerprint && item.live) continue; // already in Google as is
    if (!row && !item.live) continue; // never copied, nothing to remove
    if (row?.fingerprint === "pending" && Date.now() - Date.parse(row.pushed_at) < STALE_PENDING_MS) continue;

    // Claim the row first, so two passes running at once never copy it twice.
    if (!row) {
      const { data } = await db
        .from("google_health_pushes")
        .upsert(
          { user_id: userId, kind: item.kind, source_id: item.id, fingerprint: "pending", pushed_at: now() },
          { onConflict: "kind,source_id", ignoreDuplicates: true },
        )
        .select("source_id");
      if (!data?.length) continue;
    } else {
      const { data } = await db
        .from("google_health_pushes")
        .update({ fingerprint: "pending", pushed_at: now() })
        .eq("kind", item.kind)
        .eq("source_id", item.id)
        .eq("fingerprint", row.fingerprint)
        .select("source_id");
      if (!data?.length) continue;
    }

    try {
      if (row?.remote_name) {
        try {
          await api(token, `${DATA_TYPE[item.kind]}/dataPoints:batchDelete`, {
            method: "POST",
            body: JSON.stringify({ names: [row.remote_name] }),
          });
        } catch (e) {
          // Already gone from Google (deleted in the Fitbit app): fine.
          if (!(e instanceof HealthError && e.status === 404)) {
            await db
              .from("google_health_pushes")
              .update({ fingerprint: row.fingerprint })
              .eq("kind", item.kind)
              .eq("source_id", item.id);
            throw e;
          }
        }
      }
      if (!item.live) {
        await db.from("google_health_pushes").delete().eq("kind", item.kind).eq("source_id", item.id);
        continue;
      }
      let op: { done?: boolean; response?: { name?: string }; error?: { message?: string } };
      try {
        op = await api(token, `${DATA_TYPE[item.kind]}/dataPoints`, { method: "POST", body: JSON.stringify(item.body()) });
      } catch (e) {
        // Nothing in Google for this row now: drop the claim so the next pass tries again.
        await db.from("google_health_pushes").delete().eq("kind", item.kind).eq("source_id", item.id);
        throw e;
      }
      if (op.error) throw new Error(op.error.message ?? "Google returned an error");
      // Without a name it can't be edited or removed later; keep it so it isn't copied twice.
      await db
        .from("google_health_pushes")
        .update({ remote_name: op.response?.name ?? null, fingerprint: item.fingerprint, pushed_at: now() })
        .eq("kind", item.kind)
        .eq("source_id", item.id);
      if (!op.response?.name) failures.push(`${item.kind}: Google didn't return an id`);
      created[item.kind === "meal" ? "meals" : "water"]++;
    } catch (e) {
      failures.push(`${item.kind}: ${(e as Error).message}`);
    }
  }
  if (failures.length) problems.push(`copy to Google: ${[...new Set(failures)].slice(0, 3).join("; ")}`);
  return created;
}

/** Everyone who has connected Google Health and still has a working sign-in. */
export async function connectedUserIds(): Promise<string[]> {
  const db = createAdminClient();
  const { data } = await db.from("google_health_tokens").select("user_id").not("refresh_token", "is", null);
  return (data ?? []).map((r) => r.user_id);
}

