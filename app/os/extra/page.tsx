import { TaskList } from "@/components/lifeos/TaskList";
import { loadIdeas, loadTasks, type Idea, type Task } from "@/lib/lifeos/notion";
import { addDays, dayName, istToday } from "@/lib/lifeos/time";

export const dynamic = "force-dynamic";

// The SNS Outreach Desk is a Claude page shared with Sukhman's Claude; Life OS links to it.
const OUTREACH_DESK = "https://claude.ai/artifact/Q7gK6ZBwtLYK6UQ5VCq6uR";

export default async function Extra() {
  const today = istToday();
  const [tasks, ideas] = await Promise.all([
    loadTasks(today, addDays(today, -7), addDays(today, 60)).catch(() => [] as Task[]),
    loadIdeas().catch(() => [] as Idea[]),
  ]);
  const ex = tasks.filter((t) => t.area === "Extracurricular");
  const sns = ex.filter((t) => /\bsns\b/i.test(t.title));
  const hack = ex.filter((t) => /hackathon/i.test(t.title)).sort((a, b) => ((a.due ?? "") < (b.due ?? "") ? -1 : 1));
  const nextHack = hack.find((t) => !t.done) ?? null;
  const exIdeas = ideas.filter((i) => i.area === "Extracurricular" && i.status !== "Done" && i.status !== "Dropped");

  return (
    <>
      <section className="in" style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 18px" }}>
        <h1 className="display" style={{ margin: 0, fontSize: 64, lineHeight: 0.9 }}>
          EXTRA <span style={{ color: "#B18CFF", fontSize: 30, fontWeight: 700 }}>SNS · HACKATHON · INTERNSHIP</span>
        </h1>
      </section>

      <div className="row">
        <section className="card in" style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 10, background: "radial-gradient(120% 100% at 100% 0%, rgba(167,139,250,.2), rgba(14,14,18,0) 60%), var(--card)" }}>
          <div className="label" style={{ color: "var(--violet-2)" }}>SNS COLLECTIVE</div>
          <div className="display" style={{ fontSize: 44, lineHeight: 0.9 }}>{sns.filter((t) => !t.done).length} OPEN</div>
          <div className="sub">SNS tasks in Notion. Pitches, replies and follow-ups live on the Outreach Desk.</div>
          <a href={OUTREACH_DESK} target="_blank" rel="noreferrer" className="mono" style={{ marginTop: "auto", fontSize: 12, padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,.06)", textDecoration: "none", textAlign: "center" }}>
            OPEN OUTREACH DESK ↗
          </a>
        </section>

        <section className="card in" style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 10, animationDelay: ".06s", background: "radial-gradient(120% 100% at 100% 0%, rgba(90,200,250,.16), rgba(14,14,18,0) 60%), var(--card)" }}>
          <div className="label" style={{ color: "var(--sky-2)" }}>EHACKS · HACKATHON FINAL</div>
          <div className="display" style={{ fontSize: 44, lineHeight: 0.9 }}>{nextHack?.due ? dayName(nextHack.due).toUpperCase() : "DATE TBC"}</div>
          <div className="sub">{nextHack ? nextHack.title : "No hackathon task in Notion yet."} The final moved to January; the date isn’t confirmed yet.</div>
        </section>

        <section className="card in" style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 10, animationDelay: ".12s" }}>
          <div className="label" style={{ color: "var(--amber-2)" }}>INTERNSHIP</div>
          <div className="display" style={{ fontSize: 44, lineHeight: 0.9 }}>BY MAY</div>
          <div className="sub">Goal: an internship by the end of Sem 2. Professor emails start Tue 19 Jan.</div>
        </section>
      </div>

      <div className="row">
        <section className="card in" style={{ flex: "5 1 360px", padding: "18px 12px 12px", animationDelay: ".16s" }}>
          <div className="head" style={{ padding: "0 10px 6px" }}>
            <h2>Tasks</h2>
            <span className="label" style={{ color: "var(--muted)" }}>EXTRACURRICULAR · NOTION</span>
          </div>
          <TaskList initial={tasks} today={today} from={today} to={addDays(today, 60)} filter="area" area="Extracurricular" />
        </section>
        <section className="card in" style={{ flex: "4 1 300px", animationDelay: ".2s" }}>
          <div className="head" style={{ marginBottom: 8 }}>
            <h2>Ideas</h2>
            <a href="/os/ideas" className="label" style={{ color: "var(--muted)", textDecoration: "none" }}>ALL IDEAS →</a>
          </div>
          {exIdeas.length === 0 && <p className="sub">No open extracurricular ideas.</p>}
          {exIdeas.slice(0, 8).map((i) => (
            <div key={i.id} style={{ padding: "9px 0", borderTop: "1px solid rgba(255,255,255,.05)", fontSize: 14, display: "flex", justifyContent: "space-between", gap: 10 }}>
              <span>{i.idea}</span>
              <span className="mono" style={{ fontSize: 10, color: i.status === "Planned" ? "var(--amber-2)" : "var(--dim)" }}>{(i.status ?? "Someday").toUpperCase()}</span>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
