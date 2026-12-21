import { loadTasks, type Task } from "@/lib/lifeos/notion";
import { loadTare } from "@/lib/lifeos/tare";
import { minsPerPoint } from "@/lib/lifeos/training";
import { buildTraining } from "@/lib/lifeos/training-model";
import { addDays, foodDay, istToday } from "@/lib/lifeos/time";

export const dynamic = "force-dynamic";

const SCALE = 150; // the gauge runs to 150 so a really hard day still fits

export default async function Strain() {
  const now = new Date();
  const today = istToday(now);
  const [tare, tasks] = await Promise.all([loadTare(today, foodDay(now)), loadTasks(today, today, addDays(today, 7)).catch(() => [] as Task[])]);
  const m = buildTraining(tare, tasks, today);
  const pct = (v: number) => `${(Math.min(v, SCALE) / SCALE) * 100}%`;
  const maxBar = Math.max(100, ...m.days.map((d) => d.strain));

  return (
    <>
      <section className="in" style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 18px" }}>
        <h1 className="display" style={{ margin: 0, fontSize: 64, lineHeight: 0.9 }}>
          STRAIN <span style={{ color: "var(--sky)", fontSize: 30, fontWeight: 700 }}>{m.session.label?.toUpperCase() ?? "FREE DAY"}</span>
        </h1>
        <a href="/os/recovery" className="label" style={{ color: "var(--muted)", textDecoration: "none" }}>RECOVERY {m.rec ?? "–"} →</a>
      </section>

      <div className="row">
        <section className="card in" style={{ flex: "4 1 320px", display: "flex", flexDirection: "column", gap: 14, background: "radial-gradient(120% 100% at 100% 0%, rgba(90,200,250,.18), rgba(14,14,18,0) 60%), var(--card)" }}>
          <div className="label" style={{ color: "var(--sky-2)" }}>TODAY</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
            <span className="display" style={{ fontSize: 96, lineHeight: 0.85 }}>{m.strain}</span>
            <span className="mono" style={{ fontSize: 14, color: "var(--muted)" }}>TARGET {m.target}</span>
          </div>
          <div style={{ position: "relative", height: 14, borderRadius: 7, background: "rgba(255,255,255,.08)" }} role="img" aria-label={`Strain ${m.strain} of a target ${m.target}`}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct(m.strain), borderRadius: 7, background: m.strain > m.target + 15 ? "var(--coral)" : "var(--sky)" }} />
            <div style={{ position: "absolute", left: pct(m.target), top: -5, bottom: -5, width: 2, background: "var(--text)" }} />
          </div>
          <div className="mono" style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "var(--dim)" }}>
            <span>0</span><span>50</span><span>100</span><span>150</span>
          </div>
          <div className="sub">
            {m.zoneInfo.word} · recovery {m.rec ?? "–"}. Target is the usual strain of {m.session.label ?? "a free day"}, {m.zone === "green" ? "raised" : m.zone === "unknown" ? "unchanged" : "lowered"} for today’s recovery.
          </div>
        </section>

        <section className="card in" style={{ flex: "5 1 360px", display: "flex", flexDirection: "column", gap: 12, animationDelay: ".06s" }}>
          <div className="label" style={{ color: "var(--green-2)" }}>WHAT YOU CAN DO TODAY</div>
          <h2 style={{ margin: 0, fontSize: 26 }}>{m.advice.headline}</h2>
          <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 8, fontSize: 15, lineHeight: 1.45 }}>
            {m.advice.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          {m.runs[0]?.ok && (
            <div style={{ marginTop: 4, padding: 14, borderRadius: 12, background: "rgba(255,255,255,.04)", fontSize: 14, lineHeight: 1.45 }}>
              <b style={{ color: m.runs[0].status === "yes" ? "var(--green-2)" : "var(--muted)" }}>{m.runs[0].status === "yes" ? "Add a run: " : "Run add-on waits for green recovery: "}</b>
              {m.runs[0].run}. {m.runs[0].why}
            </div>
          )}
        </section>
      </div>

      <div className="row">
        <section className="card in" style={{ flex: "7 1 520px", animationDelay: ".12s" }}>
          <div className="head">
            <h2>Last 14 days</h2>
            <span className="label" style={{ color: "var(--muted)" }}>7-DAY AVG {m.avg7} · {m.hard} HARD DAY{m.hard === 1 ? "" : "S"} (80+)</span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 170, marginTop: 14 }}>
            {m.days.map((d, i) => (
              <div key={d.d} title={`${d.label}: strain ${d.strain}, ${d.what}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end" }}>
                <span className="mono" style={{ fontSize: 10, color: "var(--text-2)" }}>{d.strain || ""}</span>
                <div className="gr" style={{ width: "100%", maxWidth: 26, height: `${Math.max(2, (d.strain / maxBar) * 120)}px`, borderRadius: 6, background: d.strain >= 100 ? "var(--coral)" : d.strain >= 80 ? "var(--sky)" : "rgba(90,200,250,.45)", animationDelay: `${i * 0.03}s` }} />
                <span className="mono" style={{ fontSize: 9.5, color: d.rec == null ? "var(--dim)" : d.rec >= 67 ? "var(--green)" : d.rec >= 34 ? "var(--amber)" : "var(--coral)" }}>{d.rec ?? "–"}</span>
                <span className="mono" style={{ fontSize: 9.5, color: "var(--dim)" }}>{d.label.split(" ")[1] ?? d.label}</span>
              </div>
            ))}
          </div>
          <div className="sub" style={{ marginTop: 10, color: "var(--dim)" }}>Bars are strain; the coloured number under each is that morning’s recovery.</div>
        </section>

        <section className="card in" style={{ flex: "3 1 260px", display: "flex", flexDirection: "column", gap: 10, animationDelay: ".16s" }}>
          <h2>How strain works</h2>
          <p className="sub" style={{ margin: 0 }}>Our own estimate. A full, hard day is about 100; a long run or a race goes past it.</p>
          <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6, fontSize: 13.5, color: "var(--text-2)" }}>
            <li>10 strain ≈ {Math.round(10 * minsPerPoint.gym)} min of gym</li>
            <li>10 strain ≈ {Math.round(10 * minsPerPoint.run)} min of running</li>
            <li>10 strain ≈ {Math.round(10 * minsPerPoint.walk)} min of walking, or 4,500 steps</li>
            <li>Target: green recovery +10, middling −10, low −30 from the session’s usual strain</li>
          </ul>
        </section>
      </div>
    </>
  );
}
