import { TaskList } from "@/components/lifeos/TaskList";
import { BREAK_PLAN, CGPA_TARGET, COURSES, SEM_START, SEM_URL, SYLLABUS_URL } from "@/lib/lifeos/academics";
import { loadTasks, type Task } from "@/lib/lifeos/notion";
import { addDays, dayMonth, daysBetween, istToday } from "@/lib/lifeos/time";

export const dynamic = "force-dynamic";

export default async function Academics() {
  const today = istToday();
  const tasks = await loadTasks(today, addDays(today, -7), addDays(today, 21)).catch(() => [] as Task[]);
  const toSem = daysBetween(today, SEM_START);
  const credits = COURSES.reduce((a, c) => a + c.cr, 0);

  return (
    <>
      <section className="in" style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 18px" }}>
        <h1 className="display" style={{ margin: 0, fontSize: 64, lineHeight: 0.9 }}>
          STUDY <span style={{ color: "var(--blue)", fontSize: 30, fontWeight: 700 }}>SEM 2 · M&C · {credits} CREDITS</span>
        </h1>
      </section>

      <div className="vitals">
        {[
          [toSem > 0 ? "SEM 2 STARTS IN" : "SEM 2", toSem > 0 ? `${toSem}` : "ON", toSem > 0 ? "days · Fri 1 Jan" : "since 1 Jan", "#7FD4FF"],
          ["CGPA TARGET", CGPA_TARGET, "this semester", "#B9F08E"],
          ["COURSES", String(COURSES.length), `${credits} credits`, "#C4B5FD"],
          ["STUDY TASKS OPEN", String(tasks.filter((t) => t.area === "Academics" && !t.done && t.due && t.due <= addDays(today, 7)).length), "due in the next 7 days", "#FFC874"],
        ].map(([l, v, s, c], i) => (
          <div key={l} className="vital in" style={{ animationDelay: `${i * 0.04}s` }}>
            <div className="label" style={{ color: c }}>{l}</div>
            <div className="v">{v}</div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: "auto" }}>{s}</div>
          </div>
        ))}
      </div>

      <div className="row">
        <section className="card in" style={{ flex: "5 1 360px", padding: "18px 12px 12px", animationDelay: ".1s" }}>
          <div className="head" style={{ padding: "0 10px 6px" }}>
            <h2>Study tasks</h2>
            <span className="label" style={{ color: "var(--muted)" }}>NEXT 3 WEEKS · NOTION</span>
          </div>
          <TaskList initial={tasks} today={today} from={today} to={addDays(today, 21)} filter="area" area="Academics" />
          <p className="sub" style={{ margin: "8px 10px 0" }}>Tests and deadlines show here when you add them in Notion with Area set to Academics.</p>
        </section>

        <section className="card in" style={{ flex: "4 1 320px", display: "flex", flexDirection: "column", gap: 10, animationDelay: ".14s" }}>
          <h2>Break plan</h2>
          {BREAK_PLAN.map((p) => {
            const now = today >= p.from && today <= p.to;
            const past = today > p.to;
            return (
              <div key={p.from} style={{ display: "flex", gap: 12, alignItems: "flex-start", opacity: past ? 0.5 : 1 }}>
                <span className="mono" style={{ flex: "none", width: 88, fontSize: 11, color: now ? "var(--sky-2)" : "var(--muted)", paddingTop: 2 }}>
                  {dayMonth(p.from).toUpperCase()}
                </span>
                <div style={{ fontSize: 14, lineHeight: 1.4, color: now ? "var(--text)" : "var(--text-2)" }}>
                  {now && <span className="label" style={{ color: "var(--sky-2)", display: "block" }}>NOW</span>}
                  {p.what}
                </div>
              </div>
            );
          })}
        </section>
      </div>

      <section className="in" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, animationDelay: ".18s" }}>
        {COURSES.map((c) => (
          <a key={c.code} href={c.url} target="_blank" rel="noreferrer" className="card" style={{ textDecoration: "none", display: "flex", flexDirection: "column", gap: 8, borderTop: `3px solid ${c.color}` }}>
            <div className="head">
              <span className="mono" style={{ fontSize: 12, color: c.color }}>{c.code}</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>{c.cr} CR</span>
            </div>
            <div className="display" style={{ fontSize: 26, fontWeight: 700, lineHeight: 1 }}>{c.name.toUpperCase()}</div>
            {c.units.length ? (
              <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--text-2)", lineHeight: 1.6, listStyle: "decimal" }}>
                {c.units.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ol>
            ) : (
              <p className="sub" style={{ margin: 0 }}>Syllabus comes after the first class.</p>
            )}
            <span className="label" style={{ color: "var(--dim)", marginTop: "auto" }}>OPEN IN NOTION ↗</span>
          </a>
        ))}
      </section>

      <div className="mono" style={{ fontSize: 11, color: "var(--dim)", display: "flex", gap: 16, flexWrap: "wrap" }}>
        <a href={SEM_URL} target="_blank" rel="noreferrer">SEM 2 PAGE ↗</a>
        <a href={SYLLABUS_URL} target="_blank" rel="noreferrer">FULL SYLLABUS ↗</a>
      </div>
    </>
  );
}
