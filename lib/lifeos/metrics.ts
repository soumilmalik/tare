import type { HealthDay, TareData, Workout } from "@/lib/lifeos/tare";
import type { Task } from "@/lib/lifeos/notion";
import { sessionOn, strainOf, targetFor, todayAdvice } from "@/lib/lifeos/training";
import { byImportance } from "@/lib/lifeos/task-order";
import { addDays, dayMonth, dayName, daysBetween, dow, hm, istClock, istHour } from "@/lib/lifeos/time";

/**
 * Our own recovery and strain estimates (not Fitbit's or Bevel's):
 * - Recovery 0–100: 40% HRV and 30% resting HR against your own average of the
 *   7 nights before, 30% sleep against 7h 30m.
 * - Strain 0–100, past 100 on a really hard day: see training.ts.
 * - Target strain: the planned session's usual strain, moved by recovery.
 */

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const SLEEP_NEED = 450;

export function recoveryAt(health: HealthDay[], i: number): number | null {
  const h = health[i];
  if (!h || h.sleep == null) return null;
  const prev = health.slice(Math.max(0, i - 7), i);
  const hrvBase = mean(prev.map((p) => p.hrv).filter((x): x is number => x != null));
  const rhrBase = mean(prev.map((p) => p.rhr).filter((x): x is number => x != null));
  const hrvS = h.hrv != null && hrvBase ? clamp(0.5 + (h.hrv / hrvBase - 1) * 2.5) : 0.5;
  const rhrS = h.rhr != null && rhrBase ? clamp(0.5 - (h.rhr / rhrBase - 1) * 5) : 0.5;
  const sleepS = clamp(h.sleep / SLEEP_NEED);
  return Math.round((0.4 * hrvS + 0.3 * rhrS + 0.3 * sleepS) * 100);
}

export function activeMinutes(workouts: Workout[], day: string) {
  return workouts.filter((w) => w.day === day).reduce((a, w) => a + w.minutes, 0);
}

export function sleepScore(h: HealthDay, baseRhr: number | null) {
  if (!h.sleep) return null;
  const part = (v: number | null, w: number, f: (x: number) => number) => (v == null ? (w * 2) / 3 : clamp(f(v)) * w);
  const s =
    clamp(h.sleep / 480) * 40 +
    part(h.deep, 15, (d) => d / (h.sleep! * 0.15)) +
    part(h.rem, 15, (r) => r / (h.sleep! * 0.2)) +
    part(h.awake, 15, (a) => 1 - (a - 20) / 60) +
    part(h.rhr, 15, (r) => (baseRhr != null ? 1 - (r - baseRhr) / 5 : (75 - r) / 15));
  return Math.round(s);
}

/** Hour of the evening/night someone fell asleep, as hours after 6 PM (so 1 AM = 7). */
const bedtimeLateness = (iso: string) => {
  const h = istHour(iso);
  return h < 18 ? h + 6 : h - 18;
};

export type HomeModel = ReturnType<typeof buildHome>;

export function buildHome(t: TareData, tasks: Task[], today: string, foodToday: string, nowIso: string, money: { pocketLeft: number; pocketCash: number; pocketOnline: number; spentMonth: number } | null) {
  const health = t.health;
  const lastIdx = (() => {
    for (let i = health.length - 1; i >= 0; i--) if (health[i].sleep != null && health[i].day <= today) return i;
    return -1;
  })();
  const night = lastIdx >= 0 ? health[lastIdx] : null;
  const rec = lastIdx >= 0 ? recoveryAt(health, lastIdx) : null;
  const prevRhr = mean(health.slice(Math.max(0, lastIdx - 7), lastIdx).map((h) => h.rhr).filter((x): x is number => x != null));
  const prevHrv = mean(health.slice(Math.max(0, lastIdx - 7), lastIdx).map((h) => h.hrv).filter((x): x is number => x != null));

  const todayHealth = health.find((h) => h.day === today) ?? null;
  const mins = activeMinutes(t.workouts, today);
  const strain = strainOf(t.workouts, today, todayHealth?.steps ?? null);
  const plan = sessionOn(tasks, today);
  const tomorrowPlan = sessionOn(tasks, addDays(today, 1));
  const target = targetFor(plan.kind, rec);
  const advice = todayAdvice(plan, rec, strain, target);

  const day = t.days.find((d) => d.date === foodToday) ?? { date: foodToday, kcal: 0, protein: 0, water: 0 };

  // Protein streak counts back from the latest food day.
  let proteinStreak = 0;
  for (let d = foodToday, i = 0; i < 60; i++, d = addDays(d, -1)) {
    const row = t.days.find((x) => x.date === d);
    if (row && row.protein >= t.targets.protein) proteinStreak++;
    else if (d === foodToday && !row) continue;
    else break;
  }

  // Tasks for the Today list: today's items plus open one-offs carried over.
  const todays = tasks
    .filter((x) => x.due === today || (!x.done && !x.routine && x.due != null && x.due < today))
    .sort(byImportance(today));
  const carried = todays.filter((x) => x.due !== today).length;

  // Last 7 nights' bedtimes.
  const nights = health.filter((h) => h.sleep != null && h.day <= today).slice(-7);
  const late = nights.filter((h) => h.sleepStart && bedtimeLateness(h.sleepStart) >= 7).length;

  const daysTo10k = daysBetween(today, "2027-02-07");

  // One plain line with what matters.
  const bits: string[] = [];
  if (proteinStreak >= 2) bits.push(`${proteinStreak} days over ${t.targets.protein} g protein.`);
  else if (day.protein >= t.targets.protein) bits.push(`Protein hit at ${Math.round(day.protein)} g.`);
  else if (day.kcal > 0) bits.push(`${Math.max(0, Math.round(t.targets.protein - day.protein))} g protein to go.`);
  else bits.push("No food logged yet today.");
  if (mins > 0) bits.push(`Trained ${Math.round(mins)} minutes.`);
  else if (plan.label) bits.push(`${plan.label} today.`);
  const lastBed = night?.sleepStart ? bedtimeLateness(night.sleepStart) : null;
  const lateLine = lastBed != null && lastBed >= 7 ? `Asleep after ${Math.floor(lastBed - 6) || 1} AM again.` : null;

  // Things that need attention, most pressing first.
  const alerts: { k: string; c: string; t: string; s: string }[] = [];
  if (t.healthSync?.expires) {
    const left = daysBetween(today, t.healthSync.expires.slice(0, 10));
    if (left <= 2) alerts.push({ k: "FITBIT", c: "#FFB547", t: left < 0 ? "Fitbit stopped syncing" : `Fitbit sign-in runs out in ${left} day${left === 1 ? "" : "s"}`, s: "Sign in to Google Health again on Tare’s Profile page." });
  }
  if (late >= 3) alerts.push({ k: "SLEEP", c: "#E0569B", t: `Bedtime after 1 AM on ${late} of the last ${nights.length} nights`, s: "Lights out by 12:30 gets you 7 hours before an 8 AM start." });
  const p1 = todays.filter((x) => !x.done && x.priority === "P1" && x.area !== "Health");
  for (const x of p1.slice(0, 2)) alerts.push({ k: (x.area ?? "TASK").toUpperCase().slice(0, 8), c: "#6FA8FF", t: `${x.title} is still open`, s: x.due === today ? "P1 for today." : `P1, due ${dayName(x.due!)}.` });
  const lastW = t.weights[t.weights.length - 1];
  if (!lastW || daysBetween(lastW.date, today) > 10) alerts.push({ k: "WEIGHT", c: "#A78BFA", t: lastW ? `Last weigh-in ${dayMonth(lastW.date)}, ${lastW.kg} kg` : "No weigh-in logged yet", s: "A Sunday weigh-in shows if the bulk is landing." });
  const week = Array.from({ length: 7 }, (_, i) => addDays(foodToday, i - 6));
  if (!t.days.some((d) => week.includes(d.date) && d.water > 0)) alerts.push({ k: "WATER", c: "#5AC8FA", t: "No water logged this week", s: "Tell Claude “2 glasses” and it’s logged in Tare." });
  const missed = week.filter((d) => d !== foodToday && !t.days.some((x) => x.date === d && x.kcal > 0));
  if (missed.length) alerts.push({ k: "FOOD", c: "#8A8A93", t: `No food logged on ${missed.map(dayName).join(", ")}`, s: "Gaps pull your weekly average down." });

  return {
    today,
    rec,
    recFrom: night ? (night.day === today ? "last night" : dayName(night.day)) : null,
    hrv: night?.hrv ?? null,
    rhr: night?.rhr ?? null,
    hrvDelta: night?.hrv != null && prevHrv ? Math.round((night.hrv / prevHrv - 1) * 100) : null,
    rhrDelta: night?.rhr != null && prevRhr ? Math.round(night.rhr - prevRhr) : null,
    strain,
    target,
    mins: Math.round(mins),
    steps: todayHealth?.steps ?? null,
    planLabel: plan.label,
    tomorrow: tomorrowPlan.label,
    advice,
    day,
    targets: t.targets,
    proteinStreak,
    night: night
      ? { mins: night.sleep!, deep: night.deep ?? 0, rem: night.rem ?? 0, light: night.light ?? 0, awake: night.awake ?? 0, bed: night.sleepStart ? istClock(night.sleepStart) : null, up: night.sleepEnd ? istClock(night.sleepEnd) : null, score: sleepScore(night, prevRhr) }
      : null,
    tasks: todays,
    carried,
    daysTo10k,
    money,
    summary: [...bits, ...(lateLine ? [lateLine] : [])],
    alerts: alerts.slice(0, 5),
    dial: dial(t, today, foodToday, nowIso),
    momentum: momentum(t, foodToday),
    week: isoWeek(t, foodToday, tasks),
    sleepRows: sleepRows(nights),
    sleepAvg: mean(nights.map((n) => n.sleep!)) ?? 0,
    recSeries: health.map((h, i) => ({ day: h.day, rec: recoveryAt(health, i) })),
  };
}

/* ---------- 24-hour dial ---------- */

function dial(t: TareData, today: string, foodToday: string, nowIso: string) {
  const C = 200;
  const P = (deg: number, r: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [+(C + r * Math.cos(a)).toFixed(1), +(C + r * Math.sin(a)).toFixed(1)] as const;
  };
  const deg = (h: number) => (h / 24) * 360;
  const arc = (h0: number, h1: number, r: number) => {
    if (h1 < h0) h1 += 24;
    const [x0, y0] = P(deg(h0), r);
    const [x1, y1] = P(deg(h1), r);
    return `M${x0} ${y0} A${r} ${r} 0 ${h1 - h0 > 12 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const big = i % 12 === 0, mid = i % 2 === 0;
    const [x1, y1] = P(i * 7.5, 182);
    const [x2, y2] = P(i * 7.5, big ? 166 : mid ? 172 : 176);
    return { x1, y1, x2, y2, c: big ? "#F2F1EE" : "rgba(255,255,255,.28)", w: big ? 2 : 1 };
  });
  const labels = [0, 6, 12, 18].map((h) => {
    const [x, y] = P(deg(h), 196);
    return { x, y, t: String(h).padStart(2, "0") };
  });
  const night = t.health.find((h) => h.day === today && h.sleepStart && h.sleepEnd);
  const sleepArc = night ? arc(istHour(night.sleepStart!), istHour(night.sleepEnd!), 150) : null;
  const gyms = t.workouts.filter((w) => w.day === today && w.end).map((w) => arc(istHour(w.start), istHour(w.end!), 150));
  const meals = t.meals.map((m) => {
    const [x, y] = P(deg(istHour(m.at)), 124);
    return { x, y, r: Math.max(4, Math.round(Math.sqrt(m.kcal) / 3.2)) };
  });
  const [nx, ny] = P(deg(istHour(nowIso)), 150);
  void foodToday;
  return { ticks, labels, sleepArc, gyms, meals, now: { x: nx, y: ny }, target: arc(23.5, 7.5, 168) };
}

/* ---------- Momentum (16 food days) ---------- */

function smooth(a: [number, number][]) {
  if (!a.length) return "";
  let s = `M${a[0][0]} ${a[0][1].toFixed(1)}`;
  for (let i = 0; i < a.length - 1; i++) {
    const p0 = a[i - 1] ?? a[i], p1 = a[i], p2 = a[i + 1], p3 = a[i + 2] ?? p2;
    s += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0]} ${p2[1].toFixed(1)}`;
  }
  return s;
}

function momentum(t: TareData, foodToday: string) {
  const N = 16;
  const dates = Array.from({ length: N }, (_, i) => addDays(foodToday, i - (N - 1)));
  const X = (i: number) => 60 + i * 80;
  const Yk = (k: number) => 210 - (Math.min(k, 3500) / 3500) * 180;
  const Yp = (p: number) => 210 - (Math.min(p, 180) / 180) * 180;
  const rows = dates.map((d, i) => ({ i, d, row: t.days.find((x) => x.date === d && x.kcal > 0) }));
  const have = rows.filter((r) => r.row);
  const kp = have.map((r) => [X(r.i), Yk(r.row!.kcal)] as [number, number]);
  const kLine = smooth(kp);
  const kArea = kp.length ? `${kLine} L${kp[kp.length - 1][0]} 210 L${kp[0][0]} 210 Z` : "";
  const pLine = smooth(have.map((r) => [X(r.i), Yp(r.row!.protein)] as [number, number]));
  const last = have[have.length - 1];
  const recMap = new Map(t.health.map((h, i) => [h.day, recoveryAt(t.health, i)]));
  const half = (from: number) => {
    const xs = rows.slice(from, from + 7).filter((r) => r.row).map((r) => r.row!.kcal);
    return mean(xs);
  };
  const thisWk = half(N - 7), lastWk = half(N - 14);
  return {
    kLine,
    kArea,
    pLine,
    pts: kp.slice(0, -1).map(([x, y]) => ({ x, y: +y.toFixed(1) })),
    last: last ? { x: X(last.i), y: +Yk(last.row!.kcal).toFixed(1), kcal: last.row!.kcal } : null,
    gaps: rows.filter((r) => !r.row).map((r) => X(r.i) - 4),
    rec: rows.map((r) => ({ x: X(r.i), v: recMap.get(r.d) ?? null })).filter((r) => r.v != null) as { x: number; v: number }[],
    labels: rows.map((r) => ({ x: X(r.i), t: String(Number(r.d.slice(8))), on: r.d === foodToday })),
    band: { y: Yk(t.targets.kcal + 300), h: Yk(t.targets.kcal - 300) - Yk(t.targets.kcal + 300), ty: Yk(t.targets.kcal) },
    change: thisWk && lastWk ? Math.round((thisWk / lastWk - 1) * 100) : null,
    target: t.targets.kcal,
  };
}

/* ---------- 3D week ---------- */

/** "Chest + triceps" → "CHEST/TRI", from the ticked Notion workout task. */
function bodyPart(title: string) {
  const t = title.toLowerCase();
  const parts = [
    [/chest/, "CHEST"], [/back/, "BACK"], [/shoulder/, "DELTS"], [/leg/, "LEGS"],
    [/tricep|\btri\b/, "TRI"], [/bicep|\bbi\b/, "BI"], [/forearm/, "FORE"],
  ] as const;
  const hit = parts.filter(([re]) => re.test(t)).map(([, n]) => n);
  return hit.length ? hit.join("/") : null;
}

const KIND_COLOR = { RUN: "#FFB39E", WALK: "#7FD4FF", GYM: "#C4B5FD" } as const;

function isoWeek(t: TareData, foodToday: string, tasks: Task[]) {
  const dates = Array.from({ length: 7 }, (_, i) => addDays(foodToday, i - 6));
  const top = Math.max(3300, ...t.days.map((d) => d.kcal));
  let sessions = 0;
  const bars = dates.map((d, i) => {
    const k = t.days.find((x) => x.date === d)?.kcal ?? 0;
    const x = 30 + i * 54, y = 200, bw = 30, dx = 12, dy = 9, h = k ? (k / top) * 160 : 4;
    const pt = (a: number, b: number) => `${a.toFixed(1)},${b.toFixed(1)}`;
    const hit = k >= t.targets.kcal, none = !k;
    // Every session of the day, in time order; gym shows the body part from Notion.
    const part = tasks.filter((x) => x.done && x.due === d && x.area === "Health").map((x) => bodyPart(x.title)).find(Boolean) ?? null;
    const ws = t.workouts.filter((w) => w.day === d && w.minutes >= 15).sort((a, b) => (a.start < b.start ? -1 : 1));
    const kinds: { t: string; c: string }[] = [];
    for (const w of ws) {
      const kind = /RUN/i.test(w.type ?? "") ? "RUN" : /STRENGTH|WORKOUT|WEIGHT/i.test(w.type ?? "") ? "GYM" : "WALK";
      if (kind !== "WALK") sessions++;
      const label = kind === "GYM" ? part ?? "GYM" : kind;
      if (!kinds.some((q) => q.t === label)) kinds.push({ t: label, c: KIND_COLOR[kind] });
    }
    return {
      d: dow(d),
      ws: kinds.slice(0, 2),
      front: [pt(x, y), pt(x + bw, y), pt(x + bw, y - h), pt(x, y - h)].join(" "),
      side: [pt(x + bw, y), pt(x + bw + dx, y - dy), pt(x + bw + dx, y - h - dy), pt(x + bw, y - h)].join(" "),
      top: [pt(x, y - h), pt(x + bw, y - h), pt(x + bw + dx, y - h - dy), pt(x + dx, y - h - dy)].join(" "),
      lx: x + bw / 2 + 4,
      delay: `${(i * 0.07).toFixed(2)}s`,
      cf: none ? "transparent" : hit ? "#7DCB47" : "#3E6B2A",
      cs: none ? "transparent" : hit ? "#4E8F25" : "#2A4A1C",
      ct: none ? "transparent" : hit ? "#C8F7A3" : "#5E9441",
      st: none ? "rgba(255,255,255,.3)" : "none",
      dash: none ? "3 3" : "none",
    };
  });
  const logged = dates.filter((d) => t.days.some((x) => x.date === d && x.kcal > 0)).length;
  return { bars, targetY: +(200 - (t.targets.kcal / top) * 160 - 4).toFixed(1), sessions, logged };
}

/* ---------- Sleep stages ---------- */

function sleepRows(nights: HealthDay[]) {
  const pc = (m: number) => `${((m / 600) * 100).toFixed(1)}%`;
  return nights.map((n) => {
    const bed = n.sleepStart ? istClock(n.sleepStart) : "--:--";
    return {
      d: dow(n.day),
      bed,
      late: n.sleepStart ? bedtimeLateness(n.sleepStart) >= 8.5 : false,
      deep: pc(n.deep ?? 0),
      rem: pc(n.rem ?? 0),
      light: pc(n.light ?? 0),
      awake: pc(n.awake ?? 0),
      t: hm(n.sleep ?? 0),
    };
  });
}
