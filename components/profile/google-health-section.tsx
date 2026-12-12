"use client";

import { useCallback, useEffect, useState } from "react";
import { useAppNav } from "@/components/app-context";
import { Section } from "@/components/profile/sections";
import { primaryButton, secondaryButton } from "@/components/ui/fields";
import { createClient } from "@/lib/supabase/client";

type Status = {
  connected: boolean;
  configured: boolean;
  needsReconnect: boolean;
  expiresAt: string | null;
  lastSyncedAt: string | null;
};
type Day = {
  day: string;
  sleep_minutes: number | null;
  sleep_deep_minutes: number | null;
  sleep_rem_minutes: number | null;
  resting_hr: number | null;
  hrv_ms: number | null;
  steps: number | null;
};
type Workout = { id: string; day: string; display_name: string | null; exercise_type: string | null; active_minutes: number | null };

const hm = (m: number | null) => (m == null ? "–" : `${Math.floor(m / 60)}h ${Math.round(m % 60)}m`);
const shortDate = (s: string) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(new Date(s));
const prettyType = (t: string | null) => (t ? t.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "Workout");

type HealthData = { status: Status | null; days: Day[]; workouts: Workout[] };

/** Loads connection status plus the latest 7 days and 3 workouts. */
async function fetchHealth(): Promise<HealthData> {
  const res = await fetch("/api/google-health/status").catch(() => null);
  const status = res?.ok ? ((await res.json()) as Status) : null;
  const supabase = createClient();
  const [d, w] = await Promise.all([
    supabase
      .from("health_daily")
      .select("day, sleep_minutes, sleep_deep_minutes, sleep_rem_minutes, resting_hr, hrv_ms, steps")
      .order("day", { ascending: false })
      .limit(7),
    supabase
      .from("health_workouts")
      .select("id, day, display_name, exercise_type, active_minutes")
      .order("start_time", { ascending: false })
      .limit(3),
  ]);
  return { status, days: (d.data as Day[]) ?? [], workouts: (w.data as Workout[]) ?? [] };
}

/** Profile section: connect Google Health (Fitbit) and see the latest sleep, heart and workout data. */
export function GoogleHealthSection({ active }: { active: boolean }) {
  const { goTo } = useAppNav();
  const [status, setStatus] = useState<Status | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const apply = useCallback((r: HealthData) => {
    if (r.status) setStatus(r.status);
    setDays(r.days);
    setWorkouts(r.workouts);
  }, []);

  // Coming back from Google: show the result and jump to this section.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("health");
    if (!result) return;
    // Browser-only check; run after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNote(result === "connected" ? "Connected. Your Fitbit data will now sync every hour." : result);
    window.history.replaceState(null, "", "/");
    goTo("profile", "google-health");
  }, [goTo]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    void (async () => {
      const r = await fetchHealth();
      if (!cancelled) apply(r);
    })();
    return () => {
      cancelled = true;
    };
  }, [active, apply]);

  async function syncNow() {
    setSyncing(true);
    setNote(null);
    const res = await fetch("/api/google-health/sync", { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSyncing(false);
    if (!res?.ok) setNote(data?.error ?? "Couldn't sync. Try again.");
    else if (data?.problems?.length) setNote("Synced, but some data wasn't available yet.");
    apply(await fetchHealth());
  }

  const latest = days[0];
  const lastNight = days.find((d) => d.sleep_minutes != null);

  return (
    <Section id="google-health" title="Google Health (Fitbit)">
      {note && <p className="mb-3 text-sm text-text-2">{note}</p>}

      {status && !status.configured && (
        <p className="text-sm text-text-3">Add the Google Health keys in Vercel to turn this on.</p>
      )}

      {status?.configured && !status.connected && (
        <div className="space-y-2">
          {status.needsReconnect && (
            <p className="text-sm text-text-2">Your Google sign-in expired. Connect again to keep syncing.</p>
          )}
          <a href="/api/google-health/connect" className={`${primaryButton} flex items-center justify-center`}>
            {status.needsReconnect ? "Reconnect Google Health" : "Connect Google Health"}
          </a>
        </div>
      )}

      {status?.connected && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Sleep" value={hm(lastNight?.sleep_minutes ?? null)}
              hint={lastNight ? `Deep ${hm(lastNight.sleep_deep_minutes)} · REM ${hm(lastNight.sleep_rem_minutes)}` : "No sleep yet"} />
            <Stat label="Resting HR" value={latest?.resting_hr != null ? `${latest.resting_hr} bpm` : "–"} />
            <Stat label="HRV" value={latest?.hrv_ms != null ? `${latest.hrv_ms} ms` : "–"} />
            <Stat label="Steps" value={latest?.steps != null ? latest.steps.toLocaleString("en-IN") : "–"} />
          </div>

          {workouts.length > 0 && (
            <ul className="space-y-1 text-sm">
              {workouts.map((w) => (
                <li key={w.id} className="flex justify-between text-text-1">
                  <span>{w.display_name || prettyType(w.exercise_type)}</span>
                  <span className="text-text-3">
                    {shortDate(w.day)}{w.active_minutes != null ? ` · ${Math.round(w.active_minutes)} min` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <button type="button" onClick={syncNow} disabled={syncing} className={secondaryButton}>
            {syncing ? "Syncing…" : "Sync now"}
          </button>
          <p className="text-xs text-text-3">
            {status.lastSyncedAt ? `Last synced ${new Date(status.lastSyncedAt).toLocaleString("en-IN")}. ` : ""}
            {status.expiresAt ? `Sign-in lasts until ${shortDate(status.expiresAt)}. ` : ""}
            <a href="/api/google-health/connect" className="underline underline-offset-4">Reconnect</a>
          </p>
        </div>
      )}
    </Section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <div className="text-xs text-text-3">{label}</div>
      <div className="mt-1 text-lg text-text-1">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-text-3">{hint}</div>}
    </div>
  );
}
