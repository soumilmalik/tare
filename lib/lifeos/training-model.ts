import { recoveryAt, sleepScore } from "@/lib/lifeos/metrics";
import type { Task } from "@/lib/lifeos/notion";
import type { TareData } from "@/lib/lifeos/tare";
import { recoveryParts, runWeek, sessionOn, strainOf, targetFor, todayAdvice, zoneOf } from "@/lib/lifeos/training";
import { addDays, dayName, hm, istClock } from "@/lib/lifeos/time";

const ZONE = {
  green: { c: "#9BE564", word: "Ready to push", say: "Your body has bounced back. A hard session today pays off." },
  amber: { c: "#FFB547", word: "Train, don’t max out", say: "Do the planned work at normal effort; skip the extra sets." },
  red: { c: "#FF7A59", word: "Recover today", say: "Your body is still catching up. Keep today light." },
  unknown: { c: "#8A8A93", word: "No night synced", say: "Recovery shows once Fitbit syncs a night of sleep." },
} as const;

/** Everything the Strain and Recovery pages show. */
export function buildTraining(t: TareData, tasks: Task[], today: string) {
  const health = t.health;
  let idx = -1;
  for (let i = health.length - 1; i >= 0; i--) if (health[i].sleep != null && health[i].day <= today) { idx = i; break; }
  const night = idx >= 0 ? health[idx] : null;
  const rec = idx >= 0 ? recoveryAt(health, idx) : null;
  const zone = zoneOf(rec) as keyof typeof ZONE;
  const steps = (d: string) => health.find((h) => h.day === d)?.steps ?? null;

  const session = sessionOn(tasks, today);
  const strain = strainOf(t.workouts, today, steps(today));
  const target = targetFor(session.kind, rec);
  const advice = todayAdvice(session, rec, strain, target);

  // 14 days of strain next to that day's recovery.
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)).map((d) => {
    const hi = health.findIndex((h) => h.day === d);
    const w = t.workouts.filter((x) => x.day === d);
    return { d, label: d === today ? "Today" : dayName(d), strain: strainOf(t.workouts, d, steps(d)), rec: hi >= 0 ? recoveryAt(health, hi) : null, what: w.map((x) => `${x.name} ${Math.round(x.minutes)}m`).join(" + ") || (steps(d) ? `${Math.round(steps(d)! / 100) / 10}k steps` : "—") };
  });
  const past = days.filter((d) => d.d !== today);
  const avg7 = Math.round(past.slice(-7).reduce((a, d) => a + d.strain, 0) / Math.max(1, past.slice(-7).length));
  const hard = past.slice(-7).filter((d) => d.strain >= 80).length;

  const parts = idx >= 0 ? recoveryParts(health, idx) : null;
  const prevRhr = parts?.rhrBase ?? null;

  return {
    today, rec, zone, zoneInfo: ZONE[zone], recFrom: night ? (night.day === today ? "last night" : dayName(night.day)) : null,
    session, strain, target, advice, days, avg7, hard,
    parts: parts && {
      ...parts,
      hrvPct: parts.hrv != null && parts.hrvBase ? Math.round((parts.hrv / parts.hrvBase - 1) * 100) : null,
      rhrDiff: parts.rhr != null && parts.rhrBase ? Math.round(parts.rhr - parts.rhrBase) : null,
      sleepText: parts.sleep != null ? hm(parts.sleep) : "–",
    },
    night: night && { mins: night.sleep!, bed: night.sleepStart ? istClock(night.sleepStart) : null, up: night.sleepEnd ? istClock(night.sleepEnd) : null, deep: night.deep, rem: night.rem, awake: night.awake, score: sleepScore(night, prevRhr) },
    runs: runWeek(tasks, today, rec),
  };
}
