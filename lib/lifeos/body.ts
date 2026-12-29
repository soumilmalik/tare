import type { TareData } from "@/lib/lifeos/tare";
import { activeMinutes, recoveryAt } from "@/lib/lifeos/metrics";
import { strainOf } from "@/lib/lifeos/training";
import { addDays, dayName, daysBetween, hm, istClock, istToday } from "@/lib/lifeos/time";

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const fmt = (n: number) => Math.round(n).toLocaleString("en-IN");

export const RUN_PLAN = [
  { date: "2026-12-28", km: 5 },
  { date: "2027-01-04", km: 6 },
  { date: "2027-01-11", km: 7 },
  { date: "2027-01-18", km: 8 },
  { date: "2027-01-25", km: 9 },
  { date: "2027-02-01", km: 6 },
  { date: "2027-02-07", km: 10, race: true },
];

export function buildBody(t: TareData, today: string, foodToday: string) {
  const tg = t.targets;

  // Calories, 14 food days.
  const kDates = Array.from({ length: 14 }, (_, i) => addDays(foodToday, i - 13));
  const top = Math.max(3300, ...t.days.map((d) => d.kcal));
  const kcal = kDates.map((d) => {
    const k = t.days.find((x) => x.date === d)?.kcal ?? 0;
    return { d: String(Number(d.slice(8))), k, h: k ? Math.round((k / top) * 150) : 28, hit: k >= tg.kcal };
  });
  const logged = kcal.filter((k) => k.k > 0);
  const avgK = mean(logged.map((k) => k.k));
  const targetY = Math.round((tg.kcal / top) * 150);

  const day = t.days.find((d) => d.date === foodToday) ?? { kcal: 0, protein: 0, water: 0 };
  const fuel = [
    { n: "Calories", v: `${fmt(day.kcal)} / ${fmt(tg.kcal)}`, w: Math.min(100, (day.kcal / tg.kcal) * 100), c: "#9BE564" },
    { n: "Protein", v: `${Math.round(day.protein)} / ${tg.protein} g`, w: Math.min(100, (day.protein / tg.protein) * 100), c: "#FFB547" },
    { n: "Water", v: `${(day.water / 1000).toFixed(1)} / ${(tg.water / 1000).toFixed(2)} L`, w: Math.min(100, (day.water / tg.water) * 100), c: "#5AC8FA" },
  ];

  // Weight.
  const lastW = t.weights[t.weights.length - 1] ?? null;
  const startW = t.weights[0]?.kg ?? tg.weight ?? null;
  const goal = tg.goalWeight ?? 62;
  const nowW = lastW?.kg ?? tg.weight;
  const weight = {
    now: nowW,
    goal,
    gained: nowW != null && startW != null ? nowW - startW : 0,
    pct: nowW != null && startW != null && goal > startW ? Math.max(2, ((nowW - startW) / (goal - startW)) * 100) : 2,
    last: lastW ? { date: lastW.date, ago: daysBetween(lastW.date, today) } : null,
  };

  // Load vs recovery, 14 days of Fitbit.
  const lrDates = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const xc = (i: number) => 52 + i * 39;
  const recMap = new Map(t.health.map((h, i) => [h.day, recoveryAt(t.health, i)]));
  const ry = (v: number) => Math.round(170 - (v / 100) * 150);
  const load = lrDates.map((d, i) => {
    const m = activeMinutes(t.workouts, d);
    const st = strainOf(t.workouts, d, t.health.find((x) => x.day === d)?.steps ?? null);
    const h = st ? Math.max(3, Math.round((Math.min(st, 100) / 100) * 150)) : 0;
    return { d: String(Number(d.slice(8))), h, y: 170 - h, x: xc(i) - 11, tx: xc(i), m: Math.round(m), st };
  });
  let recPath = "";
  let pen = false;
  const recDots: { x: number; y: number }[] = [];
  lrDates.forEach((d, i) => {
    const r = recMap.get(d);
    if (r == null) return void (pen = false);
    recPath += `${pen ? " L" : " M"}${xc(i)} ${ry(r)}`;
    pen = true;
    recDots.push({ x: xc(i), y: ry(r) });
  });
  const pairs = lrDates.map((d) => ({ d, m: activeMinutes(t.workouts, d), r: recMap.get(d) ?? null })).filter((p) => p.r != null && p.m > 0);
  const best = [...pairs].sort((a, b) => b.r! + b.m / 2 - (a.r! + a.m / 2))[0];
  const risky = [...pairs].filter((p) => p.r! < 50).sort((a, b) => b.m - a.m)[0];

  // Recovery stats over the last 7 nights against the 7 before.
  const nights = t.health.filter((h) => h.sleep != null && h.day <= today);
  const last7 = nights.slice(-7), prev7 = nights.slice(-14, -7);
  const avg = (xs: typeof nights, k: "sleep" | "rhr" | "hrv") => mean(xs.map((x) => x[k]).filter((v): v is number => v != null));
  const stats = {
    sleep: avg(last7, "sleep"),
    rhr: nights[nights.length - 1]?.rhr ?? null,
    rhrPrev: avg(prev7.length ? prev7 : last7, "rhr"),
    hrv: nights[nights.length - 1]?.hrv ?? null,
    hrvPrev: avg(prev7.length ? prev7 : last7, "hrv"),
  };
  const sleepBars = nights.slice(-11).map((n, i) => {
    const h = Math.round(((n.sleep ?? 0) / 540) * 80);
    return { d: String(Number(n.day.slice(8))), h, y: 92 - h, x: 30 + i * 35, tx: 43 + i * 35, short: (n.sleep ?? 0) < 420 };
  });

  // Fitbit activity log, one row per IST day: "Run + Walk", total minutes, per-type minutes.
  const kindOf = (w: { type: string | null; name: string }) => {
    const t = `${w.type ?? ""} ${w.name}`;
    return /RUN/i.test(t) ? "run" : /WALK/i.test(t) ? "walk" : /STRENGTH|WEIGHT|WORKOUT|GYM/i.test(t) ? "gym" : "other";
  };
  const KIND_ORDER = ["gym", "run", "walk", "other"];
  const KIND_LABEL: Record<string, string> = { gym: "Strength", run: "Run", walk: "Walk" };
  const byDay = new Map<string, Map<string, { label: string; kind: string; min: number; n: number }>>();
  for (const w of t.workouts) {
    if (w.minutes < 8) continue;
    const d = istToday(new Date(w.start));
    const kind = kindOf(w);
    const label = KIND_LABEL[kind] ?? w.name;
    const types = byDay.get(d) ?? new Map();
    const cur = types.get(label) ?? { label, kind, min: 0, n: 0 };
    cur.min += w.minutes;
    cur.n += 1;
    types.set(label, cur);
    byDay.set(d, types);
  }
  const acts = [...byDay.keys()]
    .sort()
    .reverse()
    .slice(0, 7)
    .map((d) => {
      const types = [...byDay.get(d)!.values()].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || b.min - a.min);
      const total = types.reduce((a, x) => a + x.min, 0);
      const main = types[0].kind;
      return {
        n: `${d === today ? "Today" : dayName(d)} · ${types.map((x) => x.label).join(" + ")}`,
        d: types.length > 1 ? types.map((x) => `${x.label} ${Math.round(x.min)}`).join(" · ") + " min" : `${types[0].n} session${types[0].n === 1 ? "" : "s"}`,
        m: `${Math.round(total)} min`,
        kind: main === "other" ? "gym" : main,
        l: types.map((x) => x.label[0].toUpperCase()).join("").slice(0, 3),
      };
    });

  // Improving / slipping / needs attention, from simple rules.
  const improving: string[] = [], slipping: string[] = [], attention: string[] = [];
  const recent = logged.slice(-3), before = logged.slice(-6, -3);
  const ra = mean(recent.map((k) => k.k)), rb = mean(before.map((k) => k.k));
  if (ra && rb) (ra > rb ? improving : slipping).push(`Calories ${ra > rb ? "up" : "down"}: last 3 logged days averaged ${fmt(ra)}, against ${fmt(rb)} the 3 before`);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const gym = week.filter((d) => t.workouts.some((w) => w.day === d && /STRENGTH|WORKOUT/i.test(w.type ?? "") && w.minutes >= 15)).length;
  const runs = week.filter((d) => t.workouts.some((w) => w.day === d && /RUN/i.test(w.type ?? ""))).length;
  if (gym + runs >= 4) improving.push(`${gym} strength session${gym === 1 ? "" : "s"} and ${runs} run${runs === 1 ? "" : "s"} in the last 7 days`);
  else if (gym + runs <= 2) slipping.push(`Only ${gym + runs} training session${gym + runs === 1 ? "" : "s"} in the last 7 days`);
  const pDays = week.filter((d) => (t.days.find((x) => x.date === d)?.protein ?? 0) >= tg.protein).length;
  (pDays >= 4 ? improving : slipping).push(`Protein at ${tg.protein} g or more on ${pDays} of the last 7 days`);
  if (stats.rhr != null && stats.rhrPrev != null && Math.abs(stats.rhr - stats.rhrPrev) >= 2)
    (stats.rhr < stats.rhrPrev ? improving : slipping).push(`Resting heart rate ${stats.rhr < stats.rhrPrev ? "down" : "up"} to ${stats.rhr}, from about ${Math.round(stats.rhrPrev)}`);
  if (stats.hrv != null && stats.hrvPrev != null && Math.abs(stats.hrv - stats.hrvPrev) >= 3)
    (stats.hrv > stats.hrvPrev ? improving : slipping).push(`HRV ${stats.hrv > stats.hrvPrev ? "up" : "down"} to ${Math.round(stats.hrv)} ms, from about ${Math.round(stats.hrvPrev)}`);
  const lateNights = last7.filter((n) => n.sleepStart && (() => { const c = istClock(n.sleepStart!); return c >= "01:00" && c < "12:00"; })()).length;
  if (lateNights >= 3) slipping.push(`Asleep after 1 AM on ${lateNights} of the last ${last7.length} nights`);
  if (!weight.last || weight.last.ago > 10) attention.push(weight.last ? `No weigh-in for ${weight.last.ago} days` : "No weigh-in logged yet");
  const missed = week.filter((d) => d < foodToday && !t.days.some((x) => x.date === d && x.kcal > 0));
  if (missed.length) attention.push(`No food logged on ${missed.map(dayName).join(", ")}`);
  if (!t.days.some((d) => week.includes(d.date) && d.water > 0)) attention.push("No water logged this week");
  if (t.healthSync?.expires && daysBetween(today, t.healthSync.expires.slice(0, 10)) <= 2) attention.push("Fitbit sign-in runs out soon: sign in again on Tare’s Profile");

  const run = RUN_PLAN.map((r, i) => ({ ...r, x: 40 + i * 82, y: Math.round(170 - (r.km / 10) * 140), past: r.date < today }));

  return {
    kcal, avgK, targetY, fuel, weight,
    load, recPath: recPath.trim(), recDots,
    best: best ? `${dayName(best.d)}: ${Math.round(best.m)} active minutes on ${best.r}% recovery` : null,
    risky: risky ? `${dayName(risky.d)}: ${Math.round(risky.m)} minutes on only ${risky.r}% recovery` : null,
    stats: { ...stats, sleepText: stats.sleep != null ? hm(stats.sleep) : "–" },
    sleepBars, acts, improving, slipping, attention, run,
    daysTo10k: daysBetween(today, "2027-02-07"),
  };
}
