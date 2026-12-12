"use client";

import { Check } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAppNav } from "@/components/app-context";
import { Section } from "@/components/profile/sections";
import { DEFAULT_TZ, formatLongDate } from "@/lib/dates";
import { useStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";
import type { DailySummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Screen } from "./screen";

type Task = {
  id: string;
  title: string;
  done: boolean;
  due: string | null;
  priority: string | null;
  area: string | null;
  routine: boolean;
};
type TasksState =
  | { kind: "loading" }
  | { kind: "hidden" }
  | { kind: "setup" }
  | { kind: "error"; message: string }
  | { kind: "ready"; tasks: Task[] };
type Health = {
  day: string;
  sleep_minutes: number | null;
  sleep_deep_minutes: number | null;
  sleep_rem_minutes: number | null;
  sleep_start: string | null;
  sleep_end: string | null;
  resting_hr: number | null;
  steps: number | null;
};
type Workout = { day: string; display_name: string | null; exercise_type: string | null; active_minutes: number | null };
type Data = {
  tasks: TasksState;
  health: Health[];
  workout: Workout | null;
  yesterdayFood: Pick<DailySummary, "kcal" | "protein_g" | "water_ml"> | null;
};

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const hm = (m: number | null) => (m == null ? "–" : `${Math.floor(m / 60)}h ${Math.round(m % 60)}m`);
const shortDay = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
const prettyType = (t: string | null) => (t ? t.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "Workout");
const PRIORITY_RANK: Record<string, number> = { P1: 0, P2: 1, P3: 2 };

async function fetchTasks(today: string, yesterday: string): Promise<TasksState> {
  const res = await fetch(`/api/today/tasks?today=${today}&yesterday=${yesterday}`).catch(() => null);
  if (!res) return { kind: "error", message: "Couldn't reach Notion. Check your internet." };
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { kind: "error", message: data.error ?? "Couldn't load tasks." };
  if (!data.enabled) return { kind: "hidden" };
  if (!data.configured) return { kind: "setup" };
  return { kind: "ready", tasks: data.tasks as Task[] };
}

async function fetchData(today: string): Promise<Data> {
  const yesterday = addDays(today, -1);
  const supabase = createClient();
  const [tasks, h, w, s] = await Promise.all([
    fetchTasks(today, yesterday),
    supabase
      .from("health_daily")
      .select("day, sleep_minutes, sleep_deep_minutes, sleep_rem_minutes, sleep_start, sleep_end, resting_hr, steps")
      .gte("day", yesterday)
      .lte("day", today)
      .order("day", { ascending: false }),
    supabase
      .from("health_workouts")
      .select("day, display_name, exercise_type, active_minutes")
      .order("start_time", { ascending: false })
      .limit(1),
    supabase.from("daily_summary").select("kcal, protein_g, water_ml").eq("logical_date", yesterday).maybeSingle(),
  ]);
  return {
    tasks,
    health: (h.data as Health[]) ?? [],
    workout: ((w.data as Workout[]) ?? [])[0] ?? null,
    yesterdayFood: s.data ?? null,
  };
}

function Tile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <div className="text-xs text-text-3">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-text-2">{sub}</div>}
    </div>
  );
}

/** "Day" tab: today's tasks first, then yesterday at a glance (tasks, sleep, food). */
export function DayScreen() {
  const store = useStore();
  const { tab, goTo } = useAppNav();
  const active = tab === "day";
  const today = store.today;
  const tz = store.profile?.timezone ?? DEFAULT_TZ;
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!active || !today) return;
    let cancelled = false;
    void (async () => {
      const d = await fetchData(today);
      if (!cancelled) setData(d);
    })();
    return () => {
      cancelled = true;
    };
  }, [active, today]);

  const toggle = useCallback(async (task: Task) => {
    setBusy(task.id);
    const flip = (done: boolean) =>
      setData((d) =>
        d && d.tasks.kind === "ready"
          ? { ...d, tasks: { kind: "ready", tasks: d.tasks.tasks.map((t) => (t.id === task.id ? { ...t, done } : t)) } }
          : d,
      );
    flip(!task.done);
    const res = await fetch("/api/today/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, done: !task.done }),
    }).catch(() => null);
    if (!res?.ok) flip(task.done);
    setBusy(null);
  }, []);

  if (!today) return <Screen title="Day" />;
  const yesterday = addDays(today, -1);
  const time = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(iso)) : "–";

  const tasks = data?.tasks.kind === "ready" ? data.tasks.tasks : [];
  const todayList = tasks
    .filter((t) => t.due && (t.due === today || (!t.routine && t.due < today && !t.done)))
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        (PRIORITY_RANK[a.priority ?? ""] ?? 3) - (PRIORITY_RANK[b.priority ?? ""] ?? 3) ||
        (a.due ?? "").localeCompare(b.due ?? ""),
    );
  const yTasks = tasks.filter((t) => t.due === yesterday);
  const yDone = yTasks.filter((t) => t.done).length;

  const night = data?.health.find((h) => h.sleep_minutes != null) ?? null;
  const yHealth = data?.health.find((h) => h.day === yesterday) ?? null;
  const p = store.profile;
  const food = data?.yesterdayFood;

  return (
    <Screen title="Day" subtitle={formatLongDate(today)}>
      {data?.tasks.kind !== "hidden" && (
        <Section title="Today">
          {!data || data.tasks.kind === "loading" ? (
            <p className="text-sm text-text-3">Loading…</p>
          ) : data.tasks.kind === "setup" ? (
            <p className="text-sm text-text-2">
              Add NOTION_TOKEN and NOTION_TASKS_DATA_SOURCE_ID in Vercel to show your Notion tasks here.
            </p>
          ) : data.tasks.kind === "error" ? (
            <p className="text-sm text-text-2">{data.tasks.message}</p>
          ) : todayList.length === 0 ? (
            <p className="text-sm text-text-2">Nothing due today.</p>
          ) : (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
              {todayList.map((t) => {
                const carried = !t.routine && t.due !== null && t.due < today;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => toggle(t)}
                      disabled={busy === t.id}
                      aria-pressed={t.done}
                      className="flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left active:bg-surface-2"
                    >
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border",
                          t.done ? "border-text-1 bg-text-1 text-bg" : "border-text-3",
                        )}
                      >
                        {t.done && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block text-sm", t.done && "text-text-3 line-through")}>{t.title}</span>
                        {carried && <span className="block text-xs text-text-3">Carried over from {shortDay(t.due!)}</span>}
                      </span>
                      {t.priority && <span className="shrink-0 text-xs text-text-3">{t.priority}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      )}

      <Section title="Yesterday">
        <div className="grid grid-cols-2 gap-3">
          {data?.tasks.kind === "ready" && (
            <Tile
              label="Tasks"
              value={yTasks.length ? `${yDone} done` : "–"}
              sub={yTasks.length ? `${yTasks.length - yDone} left` : "None were due"}
            />
          )}
          {night ? (
            <Tile
              label={night.day === today ? "Last night's sleep" : `Sleep, ${shortDay(night.day)}`}
              value={hm(night.sleep_minutes)}
              sub={`${time(night.sleep_start)} to ${time(night.sleep_end)}`}
            />
          ) : (
            <button type="button" onClick={() => goTo("profile", "google-health")} className="text-left">
              <Tile label="Sleep" value="–" sub="Connect Google Health" />
            </button>
          )}
          {night && (night.sleep_deep_minutes != null || night.sleep_rem_minutes != null) && (
            <Tile label="Deep / REM" value={`${hm(night.sleep_deep_minutes)}`} sub={`REM ${hm(night.sleep_rem_minutes)}`} />
          )}
          {yHealth && (yHealth.steps != null || yHealth.resting_hr != null) && (
            <Tile
              label="Steps"
              value={yHealth.steps != null ? yHealth.steps.toLocaleString("en-IN") : "–"}
              sub={yHealth.resting_hr != null ? `Resting HR ${yHealth.resting_hr}` : undefined}
            />
          )}
        </div>

        <p className="mt-4 text-sm text-text-2">
          {food ? (
            <>
              Food: <span className="text-text-1">{food.kcal.toLocaleString("en-IN")}</span>
              {p?.target_kcal ? ` / ${p.target_kcal.toLocaleString("en-IN")}` : ""} kcal ·{" "}
              <span className="text-text-1">{Math.round(Number(food.protein_g))} g</span> protein ·{" "}
              <span className="text-text-1">{(food.water_ml / 1000).toFixed(1)} L</span> water
            </>
          ) : (
            "Food: nothing logged."
          )}
        </p>
        {data?.workout && (
          <p className="mt-2 text-sm text-text-2">
            Last workout: {data.workout.display_name || prettyType(data.workout.exercise_type)}
            {data.workout.active_minutes != null ? `, ${Math.round(Number(data.workout.active_minutes))} min` : ""} ·{" "}
            {shortDay(data.workout.day)}
          </p>
        )}
      </Section>
    </Screen>
  );
}
