import { loadTasks, type Task } from "@/lib/lifeos/notion";
import { loadTare } from "@/lib/lifeos/tare";
import { buildTraining } from "@/lib/lifeos/training-model";
import { addDays, foodDay, istToday } from "@/lib/lifeos/time";

export const dynamic = "force-dynamic";

const STATUS = {
  yes: ["ADD IT TODAY", "var(--green-2)"],
  "not today": ["NOT TODAY · RECOVERY UNDER 67", "var(--amber-2)"],
  "if green": ["IF RECOVERY IS 67+", "var(--sky-2)"],
  no: ["—", "var(--dim)"],
} as const;

export default async function Recovery() {
  const now = new Date();
  const today = istToday(now);
  const [tare, tasks] = await Promise.all([loadTare(today, foodDay(now)), loadTasks(today, today, addDays(today, 7)).catch(() => [] as Task[])]);
  const m = buildTraining(tare, tasks, today);
  const p = m.parts;
  const n = m.night;
  const recs = m.days.map((d) => d.rec);
  const xs = (i: number) => 20 + i * (560 / 13);
  const ys = (v: number) => 150 - (v / 100) * 130;
  let path = "";
  recs.forEach((r, i) => { if (r != null) path += `${path && recs[i - 1] != null ? " L" : " M"}${xs(i).toFixed(0)} ${ys(r).toFixed(0)}`; });

  const parts = [
    { k: "HRV", v: p?.hrv != null ? `${Math.round(p.hrv)} ms` : "–", s: p?.hrvPct != null ? `${p.hrvPct >= 0 ? "+" : ""}${p.hrvPct}% vs your 7-night avg` : "No average yet", good: (p?.hrvPct ?? 0) >= 0, w: "40%" },
    { k: "RESTING HR", v: p?.rhr != null ? `${p.rhr} bpm` : "–", s: p?.rhrDiff != null ? `${p.rhrDiff > 0 ? "+" : ""}${p.rhrDiff} vs your 7-night avg` : "No average yet", good: (p?.rhrDiff ?? 0) <= 0, w: "30%" },
    { k: "SLEEP", v: p?.sleepText ?? "–", s: p?.sleep != null ? (p.sleep >= 450 ? "Met 7h30" : `${Math.round(450 - p.sleep)} min short of 7h30`) : "No night synced", good: (p?.sleep ?? 0) >= 450, w: "30%" },
  ];

  return (
    <>
      <section className="in" style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 18px" }}>
        <h1 className="display" style={{ margin: 0, fontSize: 64, lineHeight: 0.9 }}>
          RECOVERY <span style={{ color: m.zoneInfo.c, fontSize: 30, fontWeight: 700 }}>{m.zoneInfo.word.toUpperCase()}</span>
        </h1>
        <a href="/os/strain" className="label" style={{ color: "var(--muted)", textDecoration: "none" }}>TARGET STRAIN {m.target} →</a>
      </section>

      <div className="row">
        <section className="card in" style={{ flex: "3 1 260px", display: "flex", flexDirection: "column", gap: 10, background: `radial-gradient(120% 100% at 100% 0%, ${m.zoneInfo.c}2e, rgba(14,14,18,0) 60%), var(--card)` }}>
          <div className="label" style={{ color: m.zoneInfo.c }}>{m.recFrom ? `FROM ${m.recFrom.toUpperCase()}` : "NO DATA"}</div>
          <span className="display" style={{ fontSize: 110, lineHeight: 0.85, color: m.zoneInfo.c }}>{m.rec ?? "–"}</span>
          <p className="sub" style={{ margin: 0, fontSize: 15 }}>{m.zoneInfo.say}</p>
          <p className="sub" style={{ margin: 0 }}>Today: {m.session.label ?? "free day"}, target strain {m.target}. {m.advice.headline}.</p>
        </section>

        <section className="card in" style={{ flex: "5 1 380px", display: "flex", flexDirection: "column", gap: 12, animationDelay: ".06s" }}>
          <div className="head">
            <h2>What made it</h2>
            <span className="label" style={{ color: "var(--muted)" }}>OUR ESTIMATE</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
            {parts.map((x) => (
              <div key={x.k} style={{ background: "rgba(255,255,255,.04)", borderRadius: 14, padding: 14 }}>
                <div className="label" style={{ color: "var(--muted)" }}>{x.k} · {x.w}</div>
                <div className="display" style={{ fontSize: 34 }}>{x.v}</div>
                <div style={{ fontSize: 12.5, color: x.good ? "var(--green-2)" : "var(--amber-2)" }}>{x.s}</div>
              </div>
            ))}
          </div>
          <svg viewBox="0 0 600 170" style={{ width: "100%", height: "auto" }} role="img" aria-label="Recovery over the last 14 days">
            <rect x="0" y={ys(100)} width="600" height={ys(67) - ys(100)} fill="rgba(155,229,100,.06)" />
            <rect x="0" y={ys(33)} width="600" height={ys(0) - ys(33)} fill="rgba(255,122,89,.06)" />
            {path && <path className="ln" d={path} fill="none" stroke={m.zoneInfo.c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
            {recs.map((r, i) => r != null && <circle key={i} cx={xs(i)} cy={ys(r)} r="4" fill="#08080A" stroke={m.zoneInfo.c} strokeWidth="2" />)}
            {m.days.map((d, i) => (i % 2 === 1 || i === 13) && <text key={d.d} x={xs(i)} y="166" fill="#8A8A93" fontSize="10" textAnchor="middle" fontFamily="var(--font-geist-mono)">{d.label.split(" ")[1] ?? d.label}</text>)}
          </svg>
        </section>
      </div>

      <div className="row">
        <section className="card in" style={{ flex: "6 1 460px", animationDelay: ".12s" }}>
          <div className="head">
            <h2>Add a run this week</h2>
            <span className="label" style={{ color: "var(--muted)" }}>ONLY ON 67+ MORNINGS</span>
          </div>
          <p className="sub" style={{ margin: "6px 0 10px" }}>
            A run on top of the gym builds your base for the 10K. Each easy 30 minutes burns about 250–300 kcal, so add a shake that day to keep the bulk on track.
          </p>
          {m.runs.map((r) => (
            <div key={r.day} className="task" style={{ display: "grid", gridTemplateColumns: "72px 1fr", gap: "2px 12px", padding: "11px 0", borderTop: "1px solid rgba(255,255,255,.06)" }}>
              <span className="mono" style={{ fontSize: 12, color: r.name === "Today" ? "var(--text)" : "var(--muted)" }}>{r.name.toUpperCase()}</span>
              <span style={{ fontSize: 14 }}>
                {r.session} {r.ok ? <b style={{ color: "var(--sky-2)" }}>+ {r.run}</b> : <span style={{ color: "var(--dim)" }}>· {r.run}</span>}
              </span>
              <span />
              <span style={{ fontSize: 12.5, color: "var(--text-2)" }}>
                {r.why} {r.ok && <span className="mono" style={{ fontSize: 10.5, color: STATUS[r.status as keyof typeof STATUS][1] }}>{STATUS[r.status as keyof typeof STATUS][0]}</span>}
              </span>
            </div>
          ))}
        </section>

        <section id="sleep" className="card in" style={{ flex: "4 1 300px", display: "flex", flexDirection: "column", gap: 10, animationDelay: ".16s" }}>
          <div className="head">
            <h2>Last night</h2>
            <span className="label" style={{ color: "var(--pink-2)" }}>SLEEP {n?.score ?? "–"}</span>
          </div>
          {n ? (
            <>
              <span className="display" style={{ fontSize: 56, lineHeight: 0.9 }}>{p?.sleepText}</span>
              <div className="mono" style={{ fontSize: 12, color: "var(--text-2)" }}>BED {n.bed ?? "–"} · UP {n.up ?? "–"}</div>
              <div style={{ display: "flex", height: 12, borderRadius: 6, overflow: "hidden" }} role="img" aria-label="Sleep stages">
                <div style={{ flex: n.deep ?? 0, background: "#7C3AED" }} />
                <div style={{ flex: n.rem ?? 0, background: "#E0569B" }} />
                <div style={{ flex: Math.max(0, n.mins - (n.deep ?? 0) - (n.rem ?? 0)), background: "#6B4A6A" }} />
                <div style={{ flex: n.awake ?? 0, background: "rgba(255,255,255,.15)" }} />
              </div>
              <div className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>DEEP {n.deep ?? "–"}m · REM {n.rem ?? "–"}m · AWAKE {n.awake ?? "–"}m</div>
              <p className="sub" style={{ margin: 0 }}>{n.mins >= 450 ? "Enough sleep for a hard day." : "Short night: lights out by 12:30 tonight gets you 7 hours before an 8 AM start."}</p>
            </>
          ) : (
            <p className="sub">No night synced yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
