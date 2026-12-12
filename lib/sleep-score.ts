/**
 * A sleep score out of 100 from one night's Fitbit data, so the Day tab and the
 * morning brief agree. Weights: time asleep 40, deep 15, REM 15, time awake 15,
 * resting heart rate 15. A missing part scores two thirds of its weight so one
 * gap doesn't sink the night.
 */
export type Night = {
  sleep_minutes: number | null;
  sleep_deep_minutes: number | null;
  sleep_rem_minutes: number | null;
  sleep_awake_minutes: number | null;
  resting_hr: number | null;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** `baselineHr` is the average resting HR of recent nights, when known. */
export function sleepScore(n: Night, baselineHr: number | null = null): number | null {
  const mins = Number(n.sleep_minutes) || 0;
  if (mins <= 0) return null;
  const part = (v: number | null, weight: number, f: (x: number) => number) =>
    v == null ? (weight * 2) / 3 : clamp(f(Number(v)), 0, 1) * weight;

  const duration = clamp(mins / 480, 0, 1) * 40;
  const deep = part(n.sleep_deep_minutes, 15, (d) => d / (mins * 0.15));
  const rem = part(n.sleep_rem_minutes, 15, (r) => r / (mins * 0.2));
  // Full marks up to 20 minutes awake, nothing at 80.
  const awake = part(n.sleep_awake_minutes, 15, (a) => 1 - (a - 20) / 60);
  // Full marks at or below the usual resting HR, minus a fifth per bpm above it.
  const hr = part(n.resting_hr, 15, (h) => (baselineHr != null ? 1 - (h - baselineHr) / 5 : (75 - h) / 15));
  return Math.round(duration + deep + rem + awake + hr);
}

export function sleepVerdict(score: number): string {
  if (score >= 85) return "Fully recharged";
  if (score >= 75) return "Well rested";
  if (score >= 60) return "Running a little low";
  return "Go easy today";
}
