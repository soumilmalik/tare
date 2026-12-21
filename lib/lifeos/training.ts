import type { Task } from "@/lib/lifeos/notion";
import type { HealthDay, Workout } from "@/lib/lifeos/tare";
import { addDays, dayName } from "@/lib/lifeos/time";

/**
 * Strain on a 0–100 scale that can go past 100 on a really hard day (our own estimate).
 * Load points: each workout minute times how hard that kind of workout is, plus 2 per
 * 1,000 steps. 90 load points is a full, hard day = 100 strain.
 *   60 min gym + 5k steps ≈ 78, 35 min run + 11k steps ≈ 82, 75 min run + 12k steps ≈ 152.
 */
const FACTOR: Record<string, number> = { RUNNING: 1.5, STRENGTH_TRAINING: 1, WORKOUT: 1, WALKING: 0.3, BIKING: 1.1, SWIMMING: 1.3, HIIT: 1.4 };
const factorOf = (w: Workout) => FACTOR[w.type ?? ""] ?? (/run/i.test(w.name) ? 1.5 : /walk/i.test(w.name) ? 0.3 : 1);
export const FULL_DAY = 90;
export const minsPerPoint = { gym: FULL_DAY / 100, run: FULL_DAY / 100 / 1.5, walk: FULL_DAY / 100 / 0.3 };

export function strainOf(workouts: Workout[], day: string, steps: number | null) {
  const load = workouts.filter((w) => w.day === day).reduce((a, w) => a + w.minutes * factorOf(w), 0) + ((steps ?? 0) / 1000) * 2;
  return Math.round((load / FULL_DAY) * 100);
}

export type Kind = "intervals" | "long" | "legs" | "upper" | "rest" | "none";
export type Session = { day: string; label: string | null; kind: Kind; fromNotion: boolean };

// His weekly cycle from the 10K plan, used when Notion has no workout task that day (0 = Sunday).
const CYCLE: Record<number, [string, Kind]> = {
  0: ["Back + biceps", "upper"],
  1: ["Long easy run", "long"],
  2: ["Shoulders + forearms", "upper"],
  3: ["Legs", "legs"],
  4: ["Rest day walk", "rest"],
  5: ["Chest + triceps", "upper"],
  6: ["Run intervals 6×400 m", "intervals"],
};
export const kindOf = (title: string): Kind => {
  const n = title.toLowerCase();
  if (/interval|400|tempo|5k|race/.test(n)) return "intervals";
  if (/long|10k|easy run|run 3/.test(n)) return "long";
  if (/leg|squat/.test(n)) return "legs";
  if (/rest|walk|mobility/.test(n)) return "rest";
  return "upper";
};

export function sessionOn(tasks: Task[], day: string): Session {
  const t = tasks.find((x) => x.routine && x.area === "Health" && x.due === day && !/shake|protein|water|sleep|weigh/i.test(x.title));
  if (t) return { day, label: t.title, kind: kindOf(t.title), fromNotion: true };
  const [label, kind] = CYCLE[new Date(`${day}T12:00:00Z`).getUTCDay()];
  return { day, label, kind, fromNotion: false };
}

const BASE: Record<Kind, number> = { intervals: 85, long: 90, legs: 80, upper: 70, rest: 35, none: 55 };
export const zoneOf = (rec: number | null) => (rec == null ? "unknown" : rec >= 67 ? "green" : rec >= 34 ? "amber" : "red");

/** Today's target strain (0–100+): the planned session's usual strain, moved by recovery. */
export function targetFor(kind: Kind, rec: number | null) {
  const z = zoneOf(rec);
  const t = BASE[kind] + (z === "green" ? 10 : z === "amber" ? -10 : z === "red" ? -30 : 0);
  return Math.max(25, Math.round(t));
}

/** What he can do with the strain left today, in plain options. */
export function todayAdvice(s: Session, rec: number | null, strain: number, target: number) {
  const z = zoneOf(rec);
  const left = target - strain;
  const lines: string[] = [];
  let headline: string;
  if (z === "red") {
    headline = "Take it easy today";
    lines.push(`Swap ${s.label ?? "the session"} for 20–30 min of walking or mobility.`, "Eat to your targets anyway; the bulk needs it.", "Aim for bed before 12:30 so tomorrow bounces back.");
  } else if (left <= 3) {
    headline = strain >= target + 15 ? "Over today’s target" : "Target reached";
    lines.push("Anything more now comes out of tomorrow’s recovery.", "A 10-minute walk after dinner is fine.");
  } else {
    const gym = Math.round(left * minsPerPoint.gym), run = Math.round(left * minsPerPoint.run), walk = Math.round(left * minsPerPoint.walk);
    headline = strain === 0 ? `Target ${target} today` : `${left} strain left to reach ${target}`;
    if (s.kind === "upper" || s.kind === "legs") lines.push(`About ${gym} min of ${s.label ?? "your session"} gets you there.`);
    if (s.kind === "intervals" || s.kind === "long") lines.push(`About ${run} min of ${s.label ?? "running"} gets you there.`);
    if (s.kind === "rest") lines.push(`About ${Math.min(walk, 90)} min of walking covers it; no hard training today.`);
    if (s.kind !== "rest") lines.push(`Or about ${run} min of easy running, or ${Math.min(walk, 120)} min of walking.`);
    if (z === "green" && s.kind !== "rest") lines.push("Recovery is high, so you can push the last sets or add the run below.");
    if (z === "amber") lines.push(s.kind === "intervals" || s.kind === "long" ? "Recovery is middling: run it, but keep the pace easy." : "Recovery is middling: keep the reps, skip the extra sets.");
  }
  return { headline, lines, left: Math.max(0, left) };
}

/** Whether a run can go with a day's session, and which run. */
export function runPairing(s: Session, next: Session) {
  const hardTomorrow = next.kind === "intervals" || next.kind === "long";
  switch (s.kind) {
    case "intervals":
    case "long":
      return { ok: false, run: "Already a run day", why: s.kind === "long" ? "Keep it at run 3 / walk 1, heart rate under 155." : "The intervals are the run." };
    case "legs":
      return { ok: false, run: "No run", why: "Let your legs recover for the next run." };
    case "rest":
      return hardTomorrow
        ? { ok: true, run: "Easy 20 min run", why: `Run 3 / walk 1, heart rate under 150. Short, since ${next.label} is tomorrow.` }
        : { ok: true, run: "Easy 30 min run", why: "Instead of the walk: run 3 / walk 1, heart rate under 150." };
    default:
      return hardTomorrow
        ? { ok: true, run: "Easy 20 min run", why: `After ${s.label}, heart rate under 150. Short, since ${next.label} is tomorrow.` }
        : { ok: true, run: "Easy 30 min run", why: `After ${s.label}, heart rate under 150 (zone 2).` };
  }
}

/** The next 7 days with the run each can take when that morning's recovery is 67 or more. */
export function runWeek(tasks: Task[], today: string, rec: number | null) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i);
    const s = sessionOn(tasks, day);
    const p = runPairing(s, sessionOn(tasks, addDays(day, 1)));
    const status = !p.ok ? "no" : i === 0 ? (zoneOf(rec) === "green" ? "yes" : "not today") : "if green";
    return { day, name: i === 0 ? "Today" : dayName(day), session: s.label ?? "Free day", ...p, status };
  });
}

/** Recovery parts against his own 7-night average, for the recovery page. */
export function recoveryParts(health: HealthDay[], i: number) {
  const h = health[i];
  const prev = health.slice(Math.max(0, i - 7), i);
  const avg = (k: "hrv" | "rhr") => {
    const xs = prev.map((p) => p[k]).filter((x): x is number => x != null);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  return { hrv: h?.hrv ?? null, hrvBase: avg("hrv"), rhr: h?.rhr ?? null, rhrBase: avg("rhr"), sleep: h?.sleep ?? null };
}
