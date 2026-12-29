import { BodyMap } from "@/components/lifeos/BodyMap";
import { TaskList } from "@/components/lifeos/TaskList";
import { buildBody } from "@/lib/lifeos/body";
import { trainingToday } from "@/lib/lifeos/muscles";
import { loadTasks, type Task } from "@/lib/lifeos/notion";
import { loadTare } from "@/lib/lifeos/tare";
import { addDays, foodDay, istToday } from "@/lib/lifeos/time";

export const dynamic = "force-dynamic";

const ACT = { gym: ["#C4B5FD", "rgba(167,139,250,.14)", "S"], run: ["#FFB39E", "rgba(255,122,89,.14)", "R"], walk: ["#7FD4FF", "rgba(90,200,250,.12)", "W"] } as const;

export default async function Body() {
  const now = new Date();
  const today = istToday(now);
  const food = foodDay(now);
  const [tare, tasks] = await Promise.all([loadTare(today, food), loadTasks(today, today, addDays(today, 6)).catch(() => [] as Task[])]);
  const b = buildBody(tare, today, food);

  return (
    <>
      <section className="in" style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 18px" }}>
        <h1 className="display" style={{ margin: 0, fontSize: 64, lineHeight: 0.9 }}>
          BODY <span style={{ color: "var(--violet)", fontSize: 30, fontWeight: 700 }}>BUILD MODE · {b.weight.now ?? "–"} → {b.weight.goal} KG</span>
        </h1>
        <span className="label" style={{ color: "var(--muted)" }}>GYM · FOOD · RECOVERY</span>
      </section>

      <div className="row">
        <section className="card in" style={{ flex: "3 1 280px", display: "flex", flexDirection: "column", gap: 12, background: "radial-gradient(120% 100% at 100% 100%, rgba(167,139,250,.22), rgba(14,14,18,0) 60%), var(--card)" }}>
          <div className="label" style={{ color: "var(--violet-2)" }}>WEIGHT GOAL</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <span className="display" style={{ fontSize: 88, lineHeight: 0.85 }}>{b.weight.now?.toFixed(1) ?? "–"}</span>
            <span className="sub">kg → {b.weight.goal} kg</span>
          </div>
          <div style={{ marginTop: "auto" }}>
            <div style={{ height: 8, borderRadius: 8, background: "rgba(255,255,255,.08)" }}>
              <div style={{ width: `${Math.min(100, b.weight.pct)}%`, height: 8, borderRadius: 8, background: "var(--violet)" }} />
            </div>
            <div className="sub" style={{ marginTop: 10, color: b.weight.last && b.weight.last.ago <= 10 ? "var(--text-2)" : "var(--amber-2)" }}>
              {b.weight.last ? `Last weigh-in ${b.weight.last.ago} days ago.` : "No weigh-in yet."} Sunday mornings show the trend best.
            </div>
          </div>
        </section>

        <section className="card in" style={{ flex: "5 1 380px", display: "flex", flexDirection: "column", gap: 12, animationDelay: ".06s" }}>
          <div className="head">
            <h2>Calories · 14 days</h2>
            <span className="label" style={{ color: "var(--green-2)" }}>AVG {b.avgK ? Math.round(b.avgK).toLocaleString("en-IN") : "–"} LOGGED DAYS</span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 170, position: "relative" }}>
            <div style={{ position: "absolute", left: 0, right: 0, bottom: b.targetY + 18, borderTop: "1px dashed rgba(155,229,100,.45)" }} />
            {b.kcal.map((k, i) => (
              <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 6, height: "100%" }}>
                <div className="gr" style={{ width: "100%", borderRadius: 5, height: k.h, background: k.k ? (k.hit ? "#9BE564" : "#4F7A33") : "transparent", border: k.k ? "none" : "1.5px dashed rgba(255,255,255,.22)", animationDelay: `${i * 0.03}s` }} title={k.k ? `${k.k} kcal` : "Not logged"} />
                <span className="mono" style={{ fontSize: 10, color: "var(--muted)" }}>{k.d}</span>
              </div>
            ))}
          </div>
        </section>

        <section id="fuel" className="card in" style={{ flex: "3 1 260px", display: "flex", flexDirection: "column", gap: 14, animationDelay: ".12s" }}>
          <h2>Today’s fuel</h2>
          {b.fuel.map((f) => (
            <div key={f.n}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                <span style={{ color: f.c }}>{f.n}</span>
                <span className="mono">{f.v}</span>
              </div>
              <div style={{ height: 8, borderRadius: 8, background: "rgba(255,255,255,.08)", marginTop: 7, overflow: "hidden" }}>
                <div style={{ width: `${f.w}%`, height: 8, borderRadius: 8, background: f.c }} />
              </div>
            </div>
          ))}
        </section>
      </div>

      <div id="training" className="row">
        <BodyMap t={trainingToday(tasks, today)} tomorrow={trainingToday(tasks, addDays(today, 1))} style={{ flex: "2 1 280px", animationDelay: ".14s" }} />
        <section className="card in" style={{ flex: "4 1 320px", padding: "18px 12px 12px", animationDelay: ".16s" }}>
          <div className="head" style={{ padding: "0 10px 6px" }}>
            <h2>Training · next 7 days</h2>
            <span className="label" style={{ color: "var(--muted)" }}>TICK HERE OR IN NOTION</span>
          </div>
          <TaskList initial={tasks} today={today} from={today} to={addDays(today, 6)} filter="health" />
        </section>

        <section className="card in" style={{ flex: "7 1 520px", display: "flex", flexWrap: "wrap", gap: 20, animationDelay: ".2s" }}>
          <div style={{ flex: "3 1 420px", minWidth: 0 }}>
            <div className="head">
              <h2><a href="/os/strain" style={{ color: "inherit", textDecoration: "none" }}>Load vs recovery →</a></h2>
              <div className="mono" style={{ display: "flex", gap: 14, fontSize: 11, color: "var(--text-2)" }}>
                <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#A78BFA" }} /> STRAIN</span>
                <span><span style={{ display: "inline-block", width: 14, height: 3, background: "#FFB547", verticalAlign: "middle" }} /> RECOVERY %</span>
              </div>
            </div>
            <svg viewBox="0 0 600 205" style={{ width: "100%", height: "auto", marginTop: 8 }} role="img" aria-label="Strain as bars and recovery as a line over 14 days, both out of 100">
              <g stroke="rgba(255,255,255,.07)">
                <line x1="30" y1="20" x2="590" y2="20" />
                <line x1="30" y1="95" x2="590" y2="95" />
                <line x1="30" y1="170" x2="590" y2="170" />
              </g>
              <g fill="#A1A1AA" fontSize="10" fontFamily="var(--font-geist-mono)">
                <text x="0" y="24">100</text>
                <text x="8" y="99">50</text>
                <text x="14" y="174">0</text>
              </g>
              {b.load.map((l, i) => (
                <g key={i}>
                  {l.h > 0 && <rect className="gr" x={l.x} y={l.y} width="22" height={l.h} rx="5" fill="#A78BFA" fillOpacity=".75" style={{ animationDelay: `${i * 0.03}s` }} />}
                  <text x={l.tx} y="192" fill="#A1A1AA" fontSize="10" textAnchor="middle" fontFamily="var(--font-geist-mono)">{l.d}</text>
                </g>
              ))}
              {b.recPath && <path className="ln" d={b.recPath} fill="none" stroke="#FFB547" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
              {b.recDots.map((r, i) => (
                <circle key={i} cx={r.x} cy={r.y} r="4" fill="#08080A" stroke="#FFB547" strokeWidth="2" />
              ))}
            </svg>
          </div>
          <div style={{ flex: "1 1 200px", display: "flex", flexDirection: "column", gap: 10, justifyContent: "center" }}>
            {b.best && (
              <div style={{ background: "rgba(255,255,255,.04)", borderRadius: 14, padding: 14 }}>
                <div className="label" style={{ color: "var(--green-2)" }}>BEST BALANCE</div>
                <div style={{ fontSize: 14, marginTop: 4, lineHeight: 1.4 }}>{b.best}</div>
              </div>
            )}
            {b.risky && (
              <div style={{ background: "rgba(255,255,255,.04)", borderRadius: 14, padding: 14 }}>
                <div className="label" style={{ color: "var(--amber-2)" }}>WATCH</div>
                <div style={{ fontSize: 14, marginTop: 4, lineHeight: 1.4 }}>{b.risky}</div>
              </div>
            )}
            <div style={{ fontSize: 12, color: "var(--dim)", lineHeight: 1.5 }}>Recovery is our own estimate from HRV, resting heart rate and sleep.</div>
          </div>
        </section>
      </div>

      <div className="row">
        <section id="run" className="card in" style={{ flex: "5 1 360px", display: "flex", flexDirection: "column", gap: 10, animationDelay: ".24s" }}>
          <div className="head">
            <h2>Road to 10K</h2>
            <span className="display" style={{ fontSize: 30, color: "var(--coral)" }}>{b.daysTo10k} DAYS</span>
          </div>
          <svg viewBox="0 0 560 200" style={{ width: "100%", height: "auto" }} role="img" aria-label="Long run plan building to the 10K on 7 February">
            <g stroke="rgba(255,255,255,.07)">
              <line x1="30" y1="30" x2="550" y2="30" />
              <line x1="30" y1="100" x2="550" y2="100" />
              <line x1="30" y1="170" x2="550" y2="170" />
            </g>
            <path className="ln" d={b.run.map((r, i) => `${i ? "L" : "M"}${r.x} ${r.y}`).join(" ")} fill="none" stroke="#FF7A59" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {b.run.map((r) => (
              <g key={r.date}>
                <circle cx={r.x} cy={r.y} r={r.race ? 8 : 5} fill={r.race || r.past ? "#FF7A59" : "#08080A"} stroke="#FF7A59" strokeWidth="2.5" />
                <text x={r.x} y={r.y - 12} fill="#F2F1EE" fontSize="12" textAnchor="middle" fontFamily="var(--font-geist-mono)">{r.race ? "10K" : r.km}</text>
                <text x={r.x} y="192" fill="#C9C8CF" fontSize="10" textAnchor="middle" fontFamily="var(--font-geist-mono)">{Number(r.date.slice(8))}/{Number(r.date.slice(5, 7))}</text>
              </g>
            ))}
          </svg>
          <div className="mono" style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 11 }}>
            <span style={{ padding: "6px 10px", borderRadius: 999, background: "rgba(255,255,255,.06)" }}>5K TEST SAT 2 JAN · SUB-35</span>
            <span style={{ padding: "6px 10px", borderRadius: 999, background: "rgba(255,255,255,.06)" }}>RACE GOAL 65–70 MIN</span>
          </div>
        </section>

        <section className="card in" style={{ flex: "4 1 320px", display: "flex", flexDirection: "column", gap: 12, animationDelay: ".28s" }}>
          <div className="head">
            <h2>Recovery</h2>
            <span className="label" style={{ color: "var(--muted)" }}>LAST 7 NIGHTS</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
            {[
              ["SLEEP AVG", b.stats.sleepText, "target 7h30"],
              ["RESTING HR", b.stats.rhr ?? "–", b.stats.rhrPrev ? `avg ${Math.round(b.stats.rhrPrev)}` : ""],
              ["HRV", b.stats.hrv != null ? `${Math.round(b.stats.hrv)}` : "–", b.stats.hrvPrev ? `avg ${Math.round(b.stats.hrvPrev)} ms` : ""],
            ].map(([l, v, s]) => (
              <div key={String(l)} style={{ background: "rgba(255,255,255,.04)", borderRadius: 14, padding: 12 }}>
                <div className="label" style={{ color: "var(--muted)", fontSize: 9.5 }}>{l}</div>
                <div className="display" style={{ fontSize: 32, fontWeight: 700 }}>{v}</div>
                <div style={{ fontSize: 11, color: "var(--pink-2)" }}>{s}</div>
              </div>
            ))}
          </div>
          <svg viewBox="0 0 420 110" style={{ width: "100%", height: "auto" }} role="img" aria-label="Sleep per night">
            <line x1="0" y1="25" x2="420" y2="25" stroke="rgba(255,255,255,.07)" />
            <text x="0" y="20" fill="#A1A1AA" fontSize="10">7h30</text>
            {b.sleepBars.map((n, i) => (
              <g key={i}>
                <rect className="gr" x={n.x} y={n.y} width="26" height={n.h} rx="6" fill={n.short ? "#9C3A6B" : "#E0569B"} />
                <text x={n.tx} y="106" fill="#A1A1AA" fontSize="10" textAnchor="middle">{n.d}</text>
              </g>
            ))}
          </svg>
        </section>

        <section className="card in" style={{ flex: "3 1 260px", display: "flex", flexDirection: "column", gap: 6, animationDelay: ".32s" }}>
          <div className="head">
            <h2>Activity</h2>
            <span className="label" style={{ color: "var(--muted)" }}>FITBIT</span>
          </div>
          {b.acts.length === 0 && <p className="sub">No workouts synced yet.</p>}
          {b.acts.map((a, i) => {
            const [c, bg, l] = ACT[a.kind as keyof typeof ACT];
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,.05)" }}>
                <span className="mono" style={{ flex: "none", width: 32, height: 32, borderRadius: 9, background: bg, color: c, display: "flex", alignItems: "center", justifyContent: "center", fontSize: a.l.length > 1 ? 11 : 12, letterSpacing: a.l.length > 1 ? -0.5 : 0 }}>{a.l || l}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14 }}>{a.n}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{a.d}</div>
                </div>
                <span className="mono" style={{ fontSize: 12, color: "var(--text-2)" }}>{a.m}</span>
              </div>
            );
          })}
        </section>
      </div>

      <div className="row">
        {(
          [
            ["Improving", "#B9F08E", "rgba(155,229,100,.22)", b.improving],
            ["Slipping", "#FF9FC8", "rgba(224,86,155,.25)", b.slipping],
            ["Needs attention", "#FFC874", "rgba(255,181,71,.25)", b.attention],
          ] as const
        ).map(([title, c, border, items]) => (
          <section key={title} className="card in" style={{ flex: "1 1 280px", border: `1px solid ${border}`, animationDelay: ".36s" }}>
            <h2 style={{ color: c, fontSize: 24, marginBottom: 10 }}>{title}</h2>
            {items.length === 0 ? (
              <p className="sub" style={{ margin: 0 }}>Nothing here right now.</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 8, fontSize: 14, lineHeight: 1.45, color: "#E4E3E8" }}>
                {items.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
