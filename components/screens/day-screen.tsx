"use client";

import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { ArrowUpRight, Dumbbell } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppNav } from "@/components/app-context";
import { DEFAULT_TZ, formatLongDate } from "@/lib/dates";
import { type Night, sleepScore, sleepVerdict } from "@/lib/sleep-score";
import { useStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";
import type { DailySummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Screen } from "./screen";

/* ---------- Data ---------- */

export type Task = {
  id: string;
  title: string;
  done: boolean;
  due: string | null;
  priority: string | null;
  area: string | null;
  routine: boolean;
};
type TasksState =
  | { kind: "hidden" }
  | { kind: "setup" }
  | { kind: "error"; message: string }
  | { kind: "ready"; tasks: Task[] };
export type Health = Night & {
  day: string;
  sleep_light_minutes: number | null;
  sleep_start: string | null;
  sleep_end: string | null;
  steps: number | null;
};
type Workout = { day: string; display_name: string | null; exercise_type: string | null; active_minutes: number | null };
export type Data = {
  tasks: TasksState;
  health: Health[];
  workout: Workout | null;
  food: Pick<DailySummary, "kcal" | "protein_g" | "water_ml"> | null;
};

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function fetchTasks(today: string, yesterday: string): Promise<TasksState> {
  const res = await fetch(`/api/today/tasks?today=${today}&yesterday=${yesterday}`).catch(() => null);
  if (!res) return { kind: "error", message: "Couldn't reach Notion. Check your internet." };
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { kind: "error", message: data.error ?? "Couldn't load your tasks." };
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
      .select(
        "day, sleep_minutes, sleep_deep_minutes, sleep_rem_minutes, sleep_light_minutes, sleep_awake_minutes, sleep_start, sleep_end, resting_hr, steps",
      )
      .gte("day", addDays(today, -8))
      .lte("day", today)
      .order("day", { ascending: false }),
    supabase
      .from("health_workouts")
      .select("day, display_name, exercise_type, active_minutes")
      .gte("day", addDays(today, -7))
      .order("start_time", { ascending: false })
      .limit(1),
    supabase.from("daily_summary").select("kcal, protein_g, water_ml").eq("logical_date", yesterday).maybeSingle(),
  ]);
  return {
    tasks,
    health: (h.data as Health[] | null) ?? [],
    workout: ((w.data as Workout[] | null) ?? [])[0] ?? null,
    food: s.data ?? null,
  };
}

/* ---------- Small pieces ---------- */

const PRIORITY_RANK: Record<string, number> = { P1: 0, P2: 1, P3: 2 };
const hm = (m: number | null) => (m == null ? "–" : `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, "0")}m`);
const shortDay = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
const prettyType = (t: string | null) =>
  t ? t.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "Workout";
const ease = [0.22, 1, 0.36, 1] as const;

/** A number that counts up to its value. */
function CountUp({ value, className }: { value: number; className?: string }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString("en-IN"));
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.9, ease });
    return () => c.stop();
  }, [mv, value]);
  return <motion.span className={className}>{text}</motion.span>;
}

function Ring({
  pct,
  size,
  stroke,
  shade = "#ffffff",
  glow = false,
  children,
  label,
}: {
  pct: number;
  size: number;
  stroke: number;
  shade?: string;
  glow?: boolean;
  children?: React.ReactNode;
  label: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1f1f1f" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={shade}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(1, Math.max(0, pct))), opacity: pct > 0 ? 1 : 0 }}
          transition={{ duration: 1.1, ease }}
          style={glow ? { filter: "drop-shadow(0 0 6px rgba(255,255,255,0.55))" } : undefined}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/** A soft burst of white specks, for clearing the day. */
function Burst({ id }: { id: number }) {
  const specks = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const d = 46 + (i % 3) * 12;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, delay: (i % 4) * 0.025 };
  });
  return (
    <div key={id} aria-hidden className="pointer-events-none absolute top-1/2 left-1/2">
      {specks.map((s, i) => (
        <motion.span
          key={i}
          className="absolute size-1.5 rounded-full bg-text-1"
          initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
          animate={{ x: s.x, y: s.y, scale: [0, 1.2, 0], opacity: [1, 1, 0] }}
          transition={{ duration: 0.8, delay: s.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

function CheckCircle({ done }: { done: boolean }) {
  return (
    <motion.span
      className="flex size-[22px] shrink-0 items-center justify-center rounded-full border"
      initial={false}
      animate={{
        backgroundColor: done ? "#ffffff" : "rgba(255,255,255,0)",
        borderColor: done ? "#ffffff" : "#525252",
        scale: done ? [1, 1.18, 1] : 1,
      }}
      transition={{ duration: 0.35, ease }}
    >
      <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden>
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="#000"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={{ duration: 0.3, delay: done ? 0.08 : 0, ease }}
        />
      </svg>
    </motion.span>
  );
}

function PriorityMark({ priority }: { priority: string | null }) {
  if (!priority) return null;
  const style =
    priority === "P1"
      ? "bg-text-1 shadow-[0_0_8px_rgba(255,255,255,0.6)]"
      : priority === "P2"
        ? "bg-text-2"
        : "border border-text-3";
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-text-3">
      <span className={cn("size-1.5 rounded-full", style)} aria-hidden />
      {priority}
    </span>
  );
}

function Tile({
  label,
  children,
  className,
  onClick,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <div className="text-xs text-text-3">{label}</div>
      {children}
    </>
  );
  const base = cn("rounded-2xl border border-line bg-surface p-4 text-left", className);
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(base, "active:bg-surface-2")}>
      {inner}
    </button>
  ) : (
    <div className={base}>{inner}</div>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-surface-2", className)} />;
}

const rise = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay: 0.06 * i, ease },
});

/* ---------- Screen ---------- */

/** "Day" tab: today's tasks first, then yesterday at a glance (tasks, sleep, food). */
export function DayScreen() {
  const store = useStore();
  const { tab, goTo } = useAppNav();
  const active = tab === "day";
  const today = store.today;
  const tz = store.profile?.timezone ?? DEFAULT_TZ;
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const loading = useRef(false);

  // Load when the tab opens, and again whenever the app comes back to the front.
  useEffect(() => {
    if (!active || !today) return;
    let cancelled = false;
    const load = async () => {
      if (loading.current) return;
      loading.current = true;
      const d = await fetchData(today);
      loading.current = false;
      if (!cancelled) setData(d);
    };
    const onShow = () => {
      if (document.visibilityState === "visible") void load();
    };
    void load();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [active, today]);

  const toggle = useCallback(async (task: Task, lastOpen: boolean) => {
    setBusy(task.id);
    const flip = (done: boolean) =>
      setData((d) =>
        d && d.tasks.kind === "ready"
          ? { ...d, tasks: { kind: "ready", tasks: d.tasks.tasks.map((t) => (t.id === task.id ? { ...t, done } : t)) } }
          : d,
      );
    flip(!task.done);
    if (!task.done && lastOpen) setBurst((n) => n + 1);
    navigator.vibrate?.(8);
    const res = await fetch("/api/today/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, done: !task.done }),
    }).catch(() => null);
    if (!res?.ok) flip(task.done);
    setBusy(null);
  }, []);

  if (!today) return <Screen title="Day" />;
  return (
    <DayView
      today={today}
      tz={tz}
      data={data}
      busy={busy}
      burst={burst}
      targetKcal={store.profile?.target_kcal ?? null}
      onToggle={toggle}
      onConnect={() => goTo("profile", "google-health")}
    />
  );
}

/** The Day tab's layout, kept apart from loading so it can be previewed with sample data. */
export function DayView({
  today,
  tz,
  data,
  busy,
  burst,
  targetKcal,
  onToggle,
  onConnect,
}: {
  today: string;
  tz: string;
  data: Data | null;
  busy: string | null;
  burst: number;
  targetKcal: number | null;
  onToggle: (task: Task, lastOpen: boolean) => void;
  onConnect: () => void;
}) {
  const yesterday = addDays(today, -1);
  const clock = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(iso)) : "–";

  // Tasks
  const tasks = data?.tasks.kind === "ready" ? data.tasks.tasks : [];
  const todayList = tasks
    .filter((t) => t.due && (t.due === today || (!t.routine && t.due < today && !t.done)))
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        (PRIORITY_RANK[a.priority ?? ""] ?? 3) - (PRIORITY_RANK[b.priority ?? ""] ?? 3) ||
        (a.due ?? "").localeCompare(b.due ?? ""),
    );
  const doneToday = todayList.filter((t) => t.done).length;
  const openToday = todayList.length - doneToday;
  const carried = todayList.filter((t) => !t.done && !t.routine && t.due! < today).length;
  const allDone = todayList.length > 0 && openToday === 0;
  const yTasks = tasks.filter((t) => t.due === yesterday);
  const yDone = yTasks.filter((t) => t.done).length;

  // Health: the newest night with sleep, scored against the week's resting HR.
  const health = data?.health ?? [];
  const night = health.find((h) => h.day >= yesterday && h.sleep_minutes != null) ?? null;
  const others = health.filter((h) => h !== night && h.resting_hr != null);
  const baseline = others.length >= 3 ? others.reduce((a, h) => a + Number(h.resting_hr), 0) / others.length : null;
  const score = night ? sleepScore(night, baseline) : null;
  const yHealth = health.find((h) => h.day === yesterday) ?? null;
  const food = data?.food;
  const showTasksTile = data?.tasks.kind === "ready";
  const showBody = Boolean(yHealth && (yHealth.steps != null || yHealth.resting_hr != null));

  const stages = night
    ? (
        [
          ["Deep", night.sleep_deep_minutes, "#ffffff"],
          ["REM", night.sleep_rem_minutes, "#a3a3a3"],
          ["Light", night.sleep_light_minutes, "#525252"],
          ["Awake", night.sleep_awake_minutes, "#2a2a2a"],
        ] as const
      ).filter(([, v]) => v != null && v > 0)
    : [];
  const stageTotal = stages.reduce((a, [, v]) => a + Number(v), 0) || 1;

  const woke = night && night.day === today && night.sleep_end ? `Up since ${clock(night.sleep_end)}` : null;
  const headline =
    todayList.length === 0 ? "A clear day." : allDone ? "All clear." : `${openToday} to go.`;
  const sub =
    todayList.length === 0
      ? "Nothing in Notion is due today."
      : allDone
        ? `Every task for today is done.`
        : [doneToday ? `${doneToday} done` : null, carried ? `${carried} carried over` : null].filter(Boolean).join(" · ") ||
          "Let's get the first one.";

  return (
    <Screen
      title="Day"
      subtitle={
        <>
          {formatLongDate(today)}
          {woke && <span className="text-text-3"> · {woke}</span>}
        </>
      }
    >
      {/* ---------- Today ---------- */}
      {data?.tasks.kind !== "hidden" && (
        <motion.section
          {...rise(0)}
          className="relative mt-6 overflow-hidden rounded-3xl border border-line bg-surface p-5"
          aria-labelledby="day-today"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 -left-16 size-64 rounded-full bg-white/[0.06] blur-3xl"
          />
          <h2 id="day-today" className="relative text-xs tracking-[0.18em] text-text-3 uppercase">
            Today
          </h2>

          {!data ? (
            <div className="relative mt-4 flex items-center gap-5">
              <Skeleton className="size-[92px] rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-4 w-40" />
              </div>
            </div>
          ) : data.tasks.kind === "setup" ? (
            <p className="relative mt-3 text-sm text-text-2">
              Add NOTION_TOKEN and NOTION_TASKS_DATA_SOURCE_ID in Vercel to bring your Notion tasks here.
            </p>
          ) : data.tasks.kind === "error" ? (
            <p className="relative mt-3 text-sm text-text-2">{data.tasks.message}</p>
          ) : (
            <>
              <div className="relative mt-4 flex items-center gap-5">
                <div className="relative">
                  <Ring
                    pct={todayList.length ? doneToday / todayList.length : 0}
                    size={92}
                    stroke={7}
                    glow={allDone}
                    label={`${doneToday} of ${todayList.length} tasks done`}
                  >
                    <span className="text-2xl font-semibold tabular-nums">
                      <CountUp value={doneToday} />
                      <span className="text-text-3">/{todayList.length}</span>
                    </span>
                  </Ring>
                  <AnimatePresence>{burst > 0 && <Burst key={burst} id={burst} />}</AnimatePresence>
                </div>
                <div className="min-w-0">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={headline}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.25, ease }}
                      className="text-3xl font-semibold tracking-tight"
                    >
                      {headline}
                    </motion.p>
                  </AnimatePresence>
                  <p className="mt-1 text-sm text-text-2">{sub}</p>
                </div>
              </div>

              {todayList.length > 0 && (
                <ul className="relative mt-5 -mx-2">
                  {todayList.map((t) => {
                    const late = !t.routine && t.due !== null && t.due < today;
                    return (
                      <motion.li key={t.id} layout transition={{ type: "spring", stiffness: 420, damping: 36 }}>
                        <button
                          type="button"
                          onClick={() => onToggle(t, openToday === 1)}
                          disabled={busy === t.id}
                          aria-pressed={t.done}
                          className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors active:bg-surface-2"
                        >
                          <CheckCircle done={t.done} />
                          <span className="min-w-0 flex-1">
                            <span
                              className={cn(
                                "block text-[15px] leading-snug line-through decoration-transparent transition-[color,text-decoration-color] duration-300",
                                t.done && "text-text-3 decoration-text-3",
                              )}
                            >
                              {t.title}
                            </span>
                            {(late || t.area) && !t.done && (
                              <span className="mt-0.5 block text-xs text-text-3">
                                {late ? `From ${shortDay(t.due!)}` : null}
                                {late && t.area ? " · " : null}
                                {t.area}
                              </span>
                            )}
                          </span>
                          {!t.done && <PriorityMark priority={t.priority} />}
                        </button>
                      </motion.li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </motion.section>
      )}

      {/* ---------- Yesterday ---------- */}
      <motion.section {...rise(1)} className="mt-8" aria-labelledby="day-yesterday">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="day-yesterday" className="text-xs tracking-[0.18em] text-text-3 uppercase">
            Yesterday
          </h2>
          <span className="text-xs text-text-3">{shortDay(yesterday)}</span>
        </div>

        {!data ? (
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="col-span-2 h-36 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {/* Sleep */}
            {night ? (
              <motion.div {...rise(2)} className="col-span-2">
                <Tile label={night.day === today ? "Last night" : `Night of ${shortDay(addDays(night.day, -1))}`}>
                  <div className="mt-3 flex items-center gap-4">
                    {score != null && (
                      <Ring pct={score / 100} size={76} stroke={6} label={`Sleep score ${score} out of 100`}>
                        <CountUp value={score} className="text-xl font-semibold tabular-nums" />
                        <span className="-mt-0.5 text-[10px] text-text-3">score</span>
                      </Ring>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-2xl font-semibold tracking-tight tabular-nums">{hm(night.sleep_minutes)}</div>
                      <div className="text-sm text-text-2">
                        {clock(night.sleep_start)} <span className="text-text-3">→</span> {clock(night.sleep_end)}
                      </div>
                      {score != null && <div className="mt-0.5 text-xs text-text-3">{sleepVerdict(score)}</div>}
                    </div>
                  </div>
                  {stages.length > 0 && (
                    <>
                      <div className="mt-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
                        {stages.map(([name, v, shade], i) => (
                          <motion.span
                            key={name}
                            className="h-full first:rounded-l-full last:rounded-r-full"
                            style={{ background: shade, width: `${(Number(v) / stageTotal) * 100}%`, originX: 0 }}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ duration: 0.6, delay: 0.25 + i * 0.08, ease }}
                          />
                        ))}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-text-3">
                        {stages.map(([name, v, shade]) => (
                          <span key={name} className="flex items-center gap-1.5">
                            <span
                              className="size-1.5 rounded-full"
                              style={{ background: shade, boxShadow: shade === "#2a2a2a" ? "inset 0 0 0 1px #525252" : undefined }}
                              aria-hidden
                            />
                            {name} {hm(Number(v))}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </Tile>
              </motion.div>
            ) : (
              <motion.div {...rise(2)} className="col-span-2">
                <Tile label="Sleep" onClick={onConnect} className="w-full">
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-sm text-text-2">Connect your Fitbit to see your sleep score here.</span>
                    <ArrowUpRight className="size-4 shrink-0 text-text-3" aria-hidden />
                  </div>
                </Tile>
              </motion.div>
            )}

            {/* Yesterday's tasks */}
            {showTasksTile && (
              <motion.div {...rise(3)} className={cn(!showBody && "col-span-2")}>
                <Tile label="Tasks" className="h-full">
                  {yTasks.length ? (
                    <>
                      <div className="mt-1.5 text-2xl font-semibold tabular-nums">
                        {yDone}
                        <span className="text-text-3">/{yTasks.length}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1" aria-hidden>
                        {yTasks
                          .slice()
                          .sort((a, b) => Number(b.done) - Number(a.done))
                          .map((t) => (
                            <span key={t.id} className={cn("h-1.5 w-3 rounded-full", t.done ? "bg-text-1" : "bg-line")} />
                          ))}
                      </div>
                      <div className="mt-1.5 text-xs text-text-2">
                        {yDone === yTasks.length ? "All done" : `${yTasks.length - yDone} left`}
                      </div>
                    </>
                  ) : (
                    <div className="mt-1.5 text-sm text-text-2">None were due</div>
                  )}
                </Tile>
              </motion.div>
            )}

            {/* Body */}
            {showBody && yHealth && (
              <motion.div {...rise(4)} className={cn(!showTasksTile && "col-span-2")}>
                <Tile label="Steps" className="h-full">
                  <div className="mt-1.5 text-2xl font-semibold tabular-nums">
                    {yHealth.steps != null ? <CountUp value={yHealth.steps} /> : "–"}
                  </div>
                  {yHealth.resting_hr != null && (
                    <div className="mt-1.5 text-xs text-text-2">Resting heart rate {yHealth.resting_hr}</div>
                  )}
                </Tile>
              </motion.div>
            )}
          </div>
        )}

        {/* Food in one line, and the latest workout */}
        {data && (
          <motion.div {...rise(5)} className="mt-4 space-y-2 px-1 text-sm text-text-2">
            <p>
              {food ? (
                <>
                  <span className="text-text-1">{Number(food.kcal).toLocaleString("en-IN")}</span>
                  {targetKcal ? <span className="text-text-3"> / {targetKcal.toLocaleString("en-IN")}</span> : null}{" "}
                  kcal <span className="text-text-3">·</span>{" "}
                  <span className="text-text-1">{Math.round(Number(food.protein_g))} g</span> protein{" "}
                  <span className="text-text-3">·</span>{" "}
                  <span className="text-text-1">{(Number(food.water_ml) / 1000).toFixed(1)} L</span> water
                </>
              ) : (
                "No food logged yesterday."
              )}
            </p>
            {data.workout && (
              <p className="flex items-center gap-2">
                <Dumbbell className="size-3.5 text-text-3" aria-hidden />
                <span>
                  <span className="text-text-1">{data.workout.display_name || prettyType(data.workout.exercise_type)}</span>
                  {data.workout.active_minutes != null ? `, ${Math.round(Number(data.workout.active_minutes))} min` : ""}
                  <span className="text-text-3"> · {shortDay(data.workout.day)}</span>
                </span>
              </p>
            )}
          </motion.div>
        )}
      </motion.section>
    </Screen>
  );
}
