"use client";

import { Check, Moon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAppNav } from "@/components/app-context";
import { Section } from "@/components/profile/sections";
import { DEFAULT_TZ, formatLongDate } from "@/lib/dates";
import { sleepScore } from "@/lib/sleep-score";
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
  sleep_awake_minutes: number | null;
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
const greeting = (tz: string) => {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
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
      .select("day, sleep_minutes, sleep_deep_minutes, sleep_rem_minutes, sleep_awake_minutes, sleep_start, sleep_end, resting_hr, steps")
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

/** A thin progress ring. Animates in once data arrives (CSS transition, 700 ms ease-out). */
function Ring({ value, size = 168, stroke = 6, children }: { value: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(id);
  }, [value]);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ticks = Array.from({ length: 60 }, (_, i) => i);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90" aria-hidden>
        {ticks.map((i) => {
          const a = (i / 60) * 2 * Math.PI;
          const r1 = size / 2 - 1;
          const r2 = r1 - (i % 5 ? 3 : 6);
          return (
            <line
              key={i}
              x1={size / 2 + r1 * Math.cos(a)}
              y1={size / 2 + r1 * Math.sin(a)}
              x2={size / 2 + r2 * Math.cos(a)}
              y2={size / 2 + r2 * Math.sin(a)}
              stroke="var(--text-3)"
              strokeOpacity={i % 5 ? 0.5 : 1}
            />
          );
        })}
        <circle cx={size / 2} cy={size / 2} r={r - 10} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r - 10}
          fill="none"
          stroke="var(--text-1)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.max(0, Math.min(100, shown))) / 100}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

function MiniBar({ label, value, target, unit }: { label: string; value: number; target: number | null; unit: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs text-text-3">
        <span>{label}</span>
        <span className="tabular-nums">
          <span className="text-sm font-medium text-text-1">{value.toLocaleString("en-IN")}</span>
          {target ? ` / ${target.toLocaleString("en-IN")}` : ""} {unit}
        </span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full rounded-full bg-text-1 transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/** "Day" tab: last night's sleep score, today's tasks, then yesterday at a glance. */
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
  const openCount = todayList.filter((t) => !t.done).length;
  const doneCount = todayList.length - openCount;
  const yTasks = tasks.filter((t) => t.due === yesterday);
  const yDone = yTasks.filter((t) => t.done).length;

  const night = data?.health.find((h) => h.sleep_minutes != null && h.sleep_minutes > 0) ?? null;
  const yHealth = data?.health.find((h) => h.day === yesterday) ?? null;
  const score = night
    ? sleepScore({
        minutes: night.sleep_minutes,
        deep: night.sleep_deep_minutes,
        rem: night.sleep_rem_minutes,
        awake: night.sleep_awake_minutes,
        restingHr: night.resting_hr,
      })
    : null;
  const p = store.profile;
  const food = data?.yesterdayFood;
  const firstName = p?.name?.split(" ")[0];

  return (
    <Screen title={`${greeting(tz)}${firstName ? `, ${firstName}` : ""}`} subtitle={formatLongDate(today)}>
      {/* Hero: last night's sleep */}
      <section className="mt-6 overflow-hidden rounded-3xl border border-line bg-linear-to-b from-surface-2 to-surface p-5">
        {score && night ? (
          <div className="flex items-center gap-5">
            <Ring value={score.score} size={148}>
              <div className="text-5xl font-semibold tracking-tight tabular-nums">{score.score}</div>
              <div className="mt-0.5 text-xs text-text-2">{score.rating}</div>
            </Ring>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <div className="text-xs text-text-3">{night.day === today ? "Last night" : `Sleep, ${shortDay(night.day)}`}</div>
                <div className="text-2xl font-semibold tabular-nums">{hm(night.sleep_minutes)}</div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-text-3">
                <div>
                  Bed
                  <div className="text-sm font-medium text-text-1">{time(night.sleep_start)}</div>
                </div>
                <div>
                  Woke
                  <div className="text-sm font-medium text-text-1">{time(night.sleep_end)}</div>
                </div>
                <div>
                  Deep + REM
                  <div className="text-sm font-medium text-text-1">{Math.round(score.restorativeShare * 100)}%</div>
                </div>
                <div>
                  Resting HR
                  <div className="text-sm font-medium text-text-1">{night.resting_hr ?? "–"}</div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => goTo("profile", "google-health")}
            className="flex w-full items-center gap-5 text-left"
          >
            <Ring value={0} size={124}>
              <Moon className="size-6 text-text-2" />
            </Ring>
            <div className="min-w-0">
              <div className="text-lg font-semibold">Sleep score</div>
              <p className="mt-1 text-sm text-text-2">
                {data ? "Connect Google Health to see last night's sleep here." : "Loading last night…"}
              </p>
              {data && <span className="mt-2 inline-block text-sm text-text-1 underline underline-offset-4">Connect</span>}
            </div>
          </button>
        )}
      </section>

      {data?.tasks.kind !== "hidden" && (
        <Section
          title="Today"
          action={
            data?.tasks.kind === "ready" && todayList.length > 0 ? (
              <span className="text-xs text-text-3 tabular-nums">
                {doneCount}/{todayList.length} done
              </span>
            ) : undefined
          }
        >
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
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {todayList.map((t) => {
                const carried = !t.routine && t.due !== null && t.due < today;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => toggle(t)}
                      disabled={busy === t.id}
                      aria-pressed={t.done}
                      className="flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors active:bg-surface-2"
                    >
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-200",
                          t.done ? "border-text-1 bg-text-1 text-bg" : "border-text-3",
                        )}
                      >
                        {t.done && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block text-sm", t.done && "text-text-3 line-through")}>{t.title}</span>
                        <span className="block text-xs text-text-3">
                          {[carried ? `From ${shortDay(t.due!)}` : t.routine ? "Daily" : null, t.area].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      {t.priority && (
                        <span
                          className={cn(
                            "shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] tabular-nums",
                            t.priority === "P1" ? "border-text-1 text-text-1" : "border-line text-text-3",
                          )}
                        >
                          {t.priority}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      )}

      <Section title="Yesterday">
        <div className="rounded-2xl border border-line bg-surface p-4">
          {food ? (
            <div className="space-y-3">
              <MiniBar label="Calories" value={food.kcal} target={p?.target_kcal ?? null} unit="kcal" />
              <MiniBar label="Protein" value={Math.round(Number(food.protein_g))} target={p?.target_protein_g ?? null} unit="g" />
              <MiniBar label="Water" value={food.water_ml} target={p?.target_water_ml ?? null} unit="ml" />
            </div>
          ) : (
            <p className="text-sm text-text-2">No food logged yesterday.</p>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          {data?.tasks.kind === "ready" && (
            <Tile
              label="Tasks"
              value={yTasks.length ? `${yDone} done` : "–"}
              sub={yTasks.length ? `${yTasks.length - yDone} left` : "None were due"}
            />
          )}
          <Tile
            label="Workout"
            value={
              data?.workout && data.workout.day === yesterday
                ? data.workout.display_name || prettyType(data.workout.exercise_type)
                : "Rest"
            }
            sub={
              data?.workout && data.workout.day === yesterday
                ? data.workout.active_minutes != null
                  ? `${Math.round(Number(data.workout.active_minutes))} min`
                  : undefined
                : data?.workout
                  ? `Last: ${shortDay(data.workout.day)}`
                  : "None recorded"
            }
          />
          {yHealth && (yHealth.steps != null || yHealth.resting_hr != null) && (
            <Tile
              label="Steps"
              value={yHealth.steps != null ? yHealth.steps.toLocaleString("en-IN") : "–"}
              sub={yHealth.resting_hr != null ? `Resting HR ${yHealth.resting_hr}` : undefined}
            />
          )}
        </div>
      </Section>
    </Screen>
  );
}
