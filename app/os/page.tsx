import { DayDial, IsoWeek, Momentum, NeedsYou, SleepStages, Vitals } from "@/components/lifeos/Home";
import { TaskList } from "@/components/lifeos/TaskList";
import { buildHome } from "@/lib/lifeos/metrics";
import { moneySummary } from "@/lib/lifeos/money";
import { loadMoney, loadTasks, type Task } from "@/lib/lifeos/notion";
import { loadTare } from "@/lib/lifeos/tare";
import { addDays, foodDay, istClock, istToday, shortDate } from "@/lib/lifeos/time";

export const dynamic = "force-dynamic";

export default async function Home() {
  const now = new Date();
  const today = istToday(now);
  const food = foodDay(now);
  const [tare, tasks, money] = await Promise.all([
    loadTare(today, food),
    loadTasks(today, addDays(today, -1), addDays(today, 1)).catch(() => [] as Task[]),
    loadMoney().catch(() => null),
  ]);
  const m = buildHome(tare, tasks, today, food, now.toISOString(), money ? moneySummary(money, today) : null);

  return (
    <>
      <section className="in" style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 18px", padding: "2px 2px 0" }}>
        <span className="label" style={{ fontSize: 12, color: "var(--muted)" }}>
          {shortDate(today)} · {istClock(now.toISOString())}
        </span>
        <span style={{ fontSize: 17, color: "#E4E3E8" }}>
          {m.summary.map((s, i) => (
            <span key={i} style={i === m.summary.length - 1 && /Asleep after/.test(s) ? { color: "var(--pink-2)" } : undefined}>
              {s}{" "}
            </span>
          ))}
        </span>
      </section>

      <Vitals m={m} />

      <div className="row" style={{ alignItems: "stretch" }}>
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
