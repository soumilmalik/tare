/**
 * Sleep score out of 100, Tare's own (Fitbit's score has no public API):
 * time asleep vs 8 h (50), deep + REM share vs 40% (25),
 * resting heart rate 55 bpm best to 75 bpm worst (15),
 * time awake in the night 20 min best to 80 min worst (10).
 */
export type SleepInput = {
  minutes: number | null;
  deep: number | null;
  rem: number | null;
  awake: number | null;
  restingHr: number | null;
};

const clamp = (x: number) => Math.max(0, Math.min(1, x));

export function sleepScore(s: SleepInput) {
  const min = s.minutes ?? 0;
  const restorative = (s.deep ?? 0) + (s.rem ?? 0);
  const parts = [
    { label: "Duration", value: clamp(min / 480) * 50, max: 50 },
    { label: "Deep + REM", value: min ? clamp(restorative / min / 0.4) * 25 : 0, max: 25 },
    { label: "Resting HR", value: s.restingHr ? clamp((75 - s.restingHr) / 20) * 15 : 7.5, max: 15 },
    { label: "Calm night", value: s.awake != null ? clamp((80 - s.awake) / 60) * 10 : 5, max: 10 },
  ];
  const score = Math.round(parts.reduce((a, p) => a + p.value, 0));
  const rating = score >= 85 ? "Optimal" : score >= 70 ? "Good" : score >= 55 ? "Fair" : "Low";
  return { score, rating, parts, restorativeShare: min ? restorative / min : 0 };
}
