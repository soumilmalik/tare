import { BodyMap } from "@/components/lifeos/BodyMap";
import { DayDial, IsoWeek, Momentum, NeedsYou, SleepStages, Vitals } from "@/components/lifeos/Home";
import { TaskList } from "@/components/lifeos/TaskList";
import { buildHome } from "@/lib/lifeos/metrics";
import { moneySummary } from "@/lib/lifeos/money";
import { trainingToday } from "@/lib/lifeos/muscles";
import { loadMoney, loadTasks, type Task } from "@/lib/lifeos/notion";
import { loadTare } from "@/lib/lifeos/tare";
import { addDays, foodDay, istClock, istParts, istToday, shortDate } from "@/lib/lifeos/time";

const greeting = (h: number) => (h < 4 ? "Still up" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");

/** Colours the one word in each summary sentence that matters, so the line scans at a glance. */
const tone = (s: string) => (/Asleep after/.test(s) ? "var(--pink-2)" : /protein/.test(s) ? "var(--amber-2)" : /Trained/.test(s) ? "var(--violet-2)" : undefined);

export const dynamic = "force-dynamic";

export default async function Home() {
  const now = new Date();
  const today = istToday(now);
  const food = foodDay(now);
  const [tare, tasks, money] = await Promise.all([
    loadTare(today, food),
    loadTasks(today, addDays(today, -6), addDays(today, 1)).catch(() => [] as Task[]),
    loadMoney().catch(() => null),
  ]);
  // When Fitbit last synced, so a stale sync is obvious (amber after 3 hours).
  const last = tare.healthSync?.lastSynced ?? null;
  const synced = last
    ? { at: istToday(new Date(last)) === today ? istClock(last) : `${shortDate(istToday(new Date(last)))} ${istClock(last)}`, stale: now.getTime() - Date.parse(last) > 3 * 3600 * 1000 }
    : null;
  const m = buildHome(tare, tasks, today, food, now.toISOString(), money ? moneySummary(money, today) : null);

  return (
    <>
      <section className="greet in">
        <span className="label" style={{ fontSize: 11.5, color: "var(--muted)" }}>
          {shortDate(today)} · Updated {istClock(now.toISOString())}
          {synced && (
            <span className={`synced${synced.stale ? " stale" : ""}`}> · Fitbit synced {synced.at}</span>
          )}
        </span>
        <h1>{greeting(istParts(now).h)}, Soumil</h1>
        <p>
          {m.summary.map((s, i) => (
            <span key={i} style={{ color: tone(s) }}>
              {s}{" "}
            </span>
          ))}
        </p>
      </section>

      <Vitals m={m} />

      <div className="row" style={{ alignItems: "stretch" }}>
        <BodyMap t={trainingToday(tasks, today)} tomorrow={trainingToday(tasks, addDays(today, 1))} style={{ flex: "1 1 300px", maxWidth: 560, animationDelay: ".12s" }} />
        <DayDial m={m} />
        <Momentum m={m} />
      </div>

      <div className="row">
        <section id="today" className="card in" style={{ flex: "5 1 360px", padding: "18px 12px 12px", animationDelay: ".26s" }}>
          <div className="head" style={{ padding: "0 10px 8px" }}>
            <h2>Today</h2>
            <span className="label" style={{ color: "var(--muted)" }}>
              SYNCED WITH NOTION{m.tomorrow ? ` · TOMORROW: ${m.tomorrow}` : ""}
            </span>
          </div>
          <TaskList initial={tasks} today={today} from={addDays(today, -1)} to={addDays(today, 1)} />
        </section>
        <IsoWeek m={m} />
        <SleepStages m={m} />
      </div>

      <div className="row">
        <NeedsYou m={m} />
      </div>
    </>
  );
}
