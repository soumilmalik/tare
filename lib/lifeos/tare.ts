import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { addDays } from "@/lib/lifeos/time";

/** Reads one person's Tare data (meals, Fitbit sleep and workouts, weight). Never anyone else's. */

export type DaySummary = { date: string; kcal: number; protein: number; water: number };
export type Meal = { at: string; title: string; kcal: number; protein: number };
export type HealthDay = {
  day: string;
  sleep: number | null;
  deep: number | null;
  rem: number | null;
  light: number | null;
  awake: number | null;
  sleepStart: string | null;
  sleepEnd: string | null;
  rhr: number | null;
  hrv: number | null;
  steps: number | null;
};
export type Workout = { day: string; start: string; end: string | null; name: string; type: string | null; minutes: number };
export type Targets = { kcal: number; protein: number; water: number; weight: number | null; goalWeight: number | null; dayStartHour: number };

export type TareData = {
  targets: Targets;
  days: DaySummary[];
  meals: Meal[];
  health: HealthDay[];
  workouts: Workout[];
  weights: { date: string; kg: number }[];
  healthSync: { lastSynced: string | null; expires: string | null; error: string | null } | null;
};

export async function loadTare(today: string, foodToday: string, span = 30): Promise<TareData> {
  // Soumil's own Tare account, whichever allowed email he signs in with.
  const uid = process.env.LIFEOS_TARE_USER_ID || "48f14596-5c66-44dc-8e92-6f7c5786dd87";
  const db = createAdminClient();
  const since = addDays(today, -span);

  const [profile, days, meals, health, workouts, weights, token] = await Promise.all([
    db.from("profiles").select("target_kcal,target_protein_g,target_water_ml,weight_kg,goal_weight_kg,day_start_hour").eq("user_id", uid).maybeSingle(),
    db.from("daily_summary").select("logical_date,kcal,protein_g,water_ml").eq("user_id", uid).gte("logical_date", since).order("logical_date"),
    db.from("meal_logs").select("logged_at,title,total_kcal,total_protein").eq("user_id", uid).eq("logical_date", foodToday).is("deleted_at", null).order("logged_at"),
    db.from("health_daily").select("*").eq("user_id", uid).gte("day", since).order("day"),
    db.from("health_workouts").select("day,start_time,end_time,display_name,exercise_type,active_minutes").eq("user_id", uid).gte("day", since).order("start_time"),
    db.from("weight_logs").select("logged_on,weight_kg").eq("user_id", uid).order("logged_on"),
    db.from("google_health_tokens").select("last_synced_at,refresh_expires_at,last_error").eq("user_id", uid).maybeSingle(),
  ]);

  const p = profile.data;
  return {
    targets: {
      kcal: p?.target_kcal ?? 2700,
      protein: p?.target_protein_g ?? 105,
      water: p?.target_water_ml ?? 2250,
      weight: p?.weight_kg != null ? Number(p.weight_kg) : null,
      goalWeight: p?.goal_weight_kg != null ? Number(p.goal_weight_kg) : null,
      dayStartHour: p?.day_start_hour ?? 3,
    },
    days: (days.data ?? []).map((d) => ({ date: d.logical_date, kcal: d.kcal ?? 0, protein: Number(d.protein_g ?? 0), water: d.water_ml ?? 0 })),
    meals: (meals.data ?? []).map((m) => ({ at: m.logged_at, title: m.title, kcal: m.total_kcal ?? 0, protein: Number(m.total_protein ?? 0) })),
    health: (health.data ?? []).map((h) => {
      const sleep = h.sleep_minutes ?? null;
      const light = h.sleep_light_minutes ?? (sleep != null ? Math.max(0, sleep - (h.sleep_deep_minutes ?? 0) - (h.sleep_rem_minutes ?? 0)) : null);
      return {
        day: h.day,
        sleep,
        deep: h.sleep_deep_minutes ?? null,
        rem: h.sleep_rem_minutes ?? null,
        light,
        awake: h.sleep_awake_minutes ?? null,
        sleepStart: h.sleep_start ?? null,
        sleepEnd: h.sleep_end ?? null,
        rhr: h.resting_hr ?? null,
        hrv: h.hrv_ms != null ? Number(h.hrv_ms) : null,
        steps: h.steps ?? null,
      };
    }),
    workouts: (workouts.data ?? []).map((w) => ({
      day: w.day,
      start: w.start_time,
      end: w.end_time,
      name: w.display_name ?? "Workout",
      type: w.exercise_type,
      minutes: Number(w.active_minutes ?? 0),
    })),
    weights: (weights.data ?? []).map((w) => ({ date: w.logged_on, kg: Number(w.weight_kg) })),
    healthSync: token.data
      ? { lastSynced: token.data.last_synced_at, expires: token.data.refresh_expires_at, error: token.data.last_error }
      : null,
  };
}
