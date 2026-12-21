import type { HomeModel } from "@/lib/lifeos/metrics";
import { hm } from "@/lib/lifeos/time";

const OFF = "rgba(255,255,255,.08)";
const segs = (n: number, filled: number, on: string, off = OFF) => Array.from({ length: n }, (_, i) => ({ f: 1, c: i < filled ? on : off }));
const fmt = (n: number) => Math.round(n).toLocaleString("en-IN");

export function Vitals({ m }: { m: HomeModel }) {
  const { day, targets: tg } = m;
  // 20 segments of 5 strain each; the segment holding the target is marked.
  const sv = Math.min(m.strain, 100) / 5, tv = Math.min(m.target, 100) / 5;
  const strainSegs = segs(20, sv, "#5AC8FA").map((s, i) => (i < sv && i >= tv ? { f: 1, c: "#B4E6FF" } : i >= sv && Math.ceil(tv) - 1 === i ? { f: 1, c: "rgba(90,200,250,.45)" } : s));
  const doneCount = m.tasks.filter((t) => t.done).length;
  const n = m.night;
  const tiles = [
    { label: "RECOVERY", lc: "#FFC874", v: m.rec != null ? String(m.rec) : "–", u: "%", sub: m.rec != null ? `${m.recFrom === "last night" ? "Last night" : `From ${m.recFrom}`} · HRV ${m.hrv != null ? Math.round(m.hrv) : "–"} · RHR ${m.rhr ?? "–"}` : "Waiting for Fitbit", bar: segs(10, (m.rec ?? 0) / 10, "#FFB547") },
    { label: "STRAIN", lc: "#7FD4FF", v: String(m.strain), u: `/ ${m.target}`, sub: m.advice.headline, bar: strainSegs },
    { label: "KCAL", lc: "#B9F08E", v: fmt(day.kcal), u: `/ ${fmt(tg.kcal)}`, sub: day.kcal >= tg.kcal ? `+${fmt(day.kcal - tg.kcal)} over · good for the bulk` : `${fmt(tg.kcal - day.kcal)} to go`, bar: segs(10, (day.kcal / tg.kcal) * 10, "#9BE564") },
    { label: "PROTEIN", lc: "#FFC874", v: String(Math.round(day.protein)), u: `g / ${tg.protein}`, sub: m.proteinStreak >= 2 ? `${m.proteinStreak} days in a row` : day.protein >= tg.protein ? "Target hit" : `${Math.round(tg.protein - day.protein)} g to go`, bar: segs(10, (day.protein / tg.protein) * 10, "#FFB547") },
    { label: "SLEEP", lc: "#FF9FC8", v: n ? hm(n.mins) : "–", u: n?.score != null ? `${n.score}` : "", sub: n ? `Bed ${n.bed ?? "–"} · up ${n.up ?? "–"}` : "No night synced yet", bar: n ? [{ f: n.deep, c: "#7C3AED" }, { f: n.rem, c: "#E0569B" }, { f: n.light, c: "#6B4A6A" }, { f: Math.max(0, 480 - n.mins), c: OFF }] : segs(10, 0, "") },
    { label: "TASKS", lc: "#C4B5FD", v: `${doneCount}/${m.tasks.length}`, u: "", sub: m.carried ? `${m.carried} carried over` : "Nothing carried over", bar: segs(Math.max(1, m.tasks.length), doneCount, "#A78BFA") },
    { label: "10K RACE", lc: "#FFB39E", v: String(m.daysTo10k), u: "days", sub: "Sun 7 Feb", bar: segs(7, 7 - Math.ceil(m.daysTo10k / 7), "#FF7A59", "rgba(255,122,89,.25)") },
    { label: "POCKET MONEY", lc: "#B9F08E", v: m.money ? `₹${fmt(m.money.pocketLeft)}` : "–", u: "", sub: m.money ? `Spent ₹${fmt(m.money.spentMonth)} this month` : "Notion Money not connected", bar: segs(10, m.money ? Math.min(10, (m.money.pocketLeft / 2500) * 10) : 0, "#9BE564") },
  ];
  const href = ["/os/recovery", "/os/strain", "/os/body#fuel", "/os/body#fuel", "/os/recovery#sleep", "#today", "/os/body#run", "/os/money"];
  return (
    <section className="vitals" aria-label="Today at a glance">
      {tiles.map((t, i) => (
        <a key={t.label} href={href[i]} className="vital in" style={{ animationDelay: `${i * 0.04}s` }}>
          <div className="label" style={{ color: t.lc }}>{t.label}</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
            <span className="v">{t.v}</span>
            <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>{t.u}</span>
          </div>
          <div className="segs" aria-hidden="true">
            {t.bar.map((s, j) => (
              <div key={j} style={{ flex: s.f, background: s.c }} />
            ))}
          </div>
          <div className="ellip" style={{ fontSize: 12, color: "var(--muted)" }}>{t.sub}</div>
        </a>
      ))}
    </section>
  );
}

export function DayDial({ m }: { m: HomeModel }) {
  const d = m.dial;
  const rec = m.rec ?? 0;
  return (
    <section className="card in fd" style={{ flex: "0 1 360px", display: "flex", flexDirection: "column", gap: 6, animationDelay: ".15s" }}>
      <div className="head">
        <h2>Your day</h2>
        <span className="label" style={{ color: "var(--muted)" }}>24H</span>
      </div>
      <svg viewBox="0 0 400 400" style={{ width: "100%", maxWidth: 330, margin: "0 auto", display: "block" }} role="img" aria-label={`Your day on a 24-hour dial, recovery ${m.rec ?? "unknown"} percent`}>
        <circle cx="200" cy="200" r="182" fill="none" stroke="rgba(255,255,255,.08)" />
        {d.ticks.map((t, i) => (
          <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={t.c} strokeWidth={t.w} />
        ))}
        {d.labels.map((l) => (
          <text key={l.t} x={l.x} y={l.y} fill="#8A8A93" fontFamily="var(--font-geist-mono)" fontSize="11" textAnchor="middle" dominantBaseline="middle">{l.t}</text>
        ))}
        <circle cx="200" cy="200" r="150" fill="none" stroke="rgba(255,255,255,.05)" strokeWidth="16" />
        <path d={d.target} fill="none" stroke="rgba(224,86,155,.45)" strokeWidth="2" strokeDasharray="3 5" />
        {d.sleepArc && <path className="ln" d={d.sleepArc} fill="none" stroke="#E0569B" strokeWidth="16" />}
        {d.gyms.map((g, i) => (
          <path key={i} className="ln" style={{ animationDelay: ".5s" }} d={g} fill="none" stroke="#A78BFA" strokeWidth="16" />
        ))}
        {d.meals.map((ml, i) => (
          <circle key={i} cx={ml.x} cy={ml.y} r={ml.r} fill="#9BE564" fillOpacity=".9" stroke="#08080A" strokeWidth="2" />
        ))}
        <line x1="200" y1="200" x2={d.now.x} y2={d.now.y} stroke="#F2F1EE" strokeWidth="1.5" />
        <circle cx={d.now.x} cy={d.now.y} r="4" fill="#F2F1EE" />
        <circle cx="200" cy="200" r="96" fill="#0E0E12" stroke="rgba(255,255,255,.08)" />
        <circle cx="200" cy="200" r="84" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="6" />
        <circle className="rg" cx="200" cy="200" r="84" fill="none" stroke="#FFB547" strokeWidth="6" strokeLinecap="round" strokeDasharray="528" strokeDashoffset={Math.round(528 * (1 - rec / 100))} transform="rotate(-90 200 200)" />
        <text x="200" y="196" fill="#F2F1EE" fontFamily="var(--font-display)" fontWeight="800" fontSize="78" textAnchor="middle" style={{ fontVariationSettings: '"opsz" 72' }}>{m.rec ?? "–"}</text>
        <text x="200" y="230" fill="#FFC874" fontFamily="var(--font-geist-mono)" fontSize="11" letterSpacing="2" textAnchor="middle">RECOVERY %</text>
      </svg>
      <div className="mono" style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center", fontSize: 10, color: "var(--text-2)" }}>
        <span><span style={{ display: "inline-block", width: 10, height: 4, background: "#E0569B" }} /> SLEEP</span>
        <span><span style={{ display: "inline-block", width: 10, height: 4, background: "#A78BFA" }} /> TRAINING</span>
        <span><span style={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: "#9BE564" }} /> MEALS</span>
      </div>
      <details style={{ fontSize: 12, color: "var(--muted)" }}>
        <summary style={{ minHeight: 28, color: "var(--text-2)" }}>Recovery and strain are our estimate · how</summary>
        <div style={{ lineHeight: 1.55, paddingTop: 4 }}>
          Recovery: 40% HRV and 30% resting heart rate against your own 7-night average, 30% sleep against 7h 30m. Strain (0–100, past 100 on a really hard day) grows with workout minutes, weighted by how hard each kind is, and steps. Target strain is the planned session, lowered when recovery is under 67 and raised above it. Not Fitbit’s or Bevel’s number.
        </div>
      </details>
    </section>
  );
}

export function Momentum({ m }: { m: HomeModel }) {
  const g = m.momentum;
  return (
    <section className="card in" style={{ flex: "1 1 560px", animationDelay: ".2s" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
          <h2>Momentum</h2>
          {g.change != null && (
            <span className="sub">
              Calories <span style={{ color: g.change >= 0 ? "var(--green)" : "var(--pink-2)" }}>{g.change >= 0 ? "+" : ""}{g.change}%</span> on the week before
            </span>
          )}
        </div>
        <div className="mono" style={{ display: "flex", gap: 14, fontSize: 11, letterSpacing: ".1em", color: "var(--text-2)", flexWrap: "wrap" }}>
          <span><span style={{ display: "inline-block", width: 14, height: 3, background: "#9BE564", verticalAlign: "middle" }} /> KCAL</span>
          <span><span style={{ display: "inline-block", width: 14, height: 3, background: "#FFB547", verticalAlign: "middle" }} /> PROTEIN</span>
          <span><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: "#E0569B", verticalAlign: "middle" }} /> RECOVERY</span>
        </div>
      </div>
      <svg viewBox="0 0 1300 300" style={{ width: "100%", height: "auto", marginTop: 8 }} role="img" aria-label="Calories and protein over the last 16 days, with recovery underneath">
        <defs>
          <linearGradient id="kfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9BE564" stopOpacity=".28" />
            <stop offset="1" stopColor="#9BE564" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="50" y={g.band.y} width="1230" height={g.band.h} fill="rgba(155,229,100,.06)" />
        <line x1="50" y1={g.band.ty} x2="1280" y2={g.band.ty} stroke="rgba(155,229,100,.5)" strokeDasharray="4 6" />
        <text x="1280" y={g.band.ty - 6} fill="#B9F08E" fontFamily="var(--font-geist-mono)" fontSize="11" textAnchor="end">TARGET {fmt(g.target)}</text>
        <g fontFamily="var(--font-geist-mono)" fontSize="10" fill="#8A8A93">
          <text x="0" y="34">3,500</text>
          <text x="0" y="214">0</text>
        </g>
        {g.kArea && <path className="fd" d={g.kArea} fill="url(#kfill)" />}
        {g.kLine && <path className="ln" d={g.kLine} fill="none" stroke="#9BE564" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
        {g.pLine && <path className="ln" style={{ animationDelay: ".4s" }} d={g.pLine} fill="none" stroke="#FFB547" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
        {g.pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#08080A" stroke="#9BE564" strokeWidth="2" />
        ))}
        {g.last && (
          <>
            <circle cx={g.last.x} cy={g.last.y} r="9" fill="none" stroke="#9BE564" strokeOpacity=".5" />
            <circle cx={g.last.x} cy={g.last.y} r="4" fill="#9BE564" />
            <text x={g.last.x - 6} y={g.last.y - 16} fill="#F2F1EE" fontFamily="var(--font-display)" fontWeight="700" fontSize="24" textAnchor="end">{fmt(g.last.kcal)}</text>
          </>
        )}
        {g.gaps.map((x, i) => (
          <rect key={i} x={x} y="206" width="8" height="8" fill="none" stroke="rgba(255,255,255,.3)" />
        ))}
        <line x1="50" y1="240" x2="1280" y2="240" stroke="rgba(255,255,255,.06)" />
        {g.rec.map((r, i) => (
          <circle key={i} cx={r.x} cy="252" r={r.v / 10} fill="#E0569B" fillOpacity={0.35 + r.v / 160} />
        ))}
        {g.labels.map((l, i) => (
          <text key={i} x={l.x} y="292" fill={l.on ? "#F2F1EE" : "#8A8A93"} fontFamily="var(--font-geist-mono)" fontSize="11" textAnchor="middle">{l.t}</text>
        ))}
      </svg>
      <div className="label" style={{ color: "var(--dim)", fontSize: 10 }}>Hollow squares = no food logged · dot size = recovery</div>
    </section>
  );
}

export function IsoWeek({ m }: { m: HomeModel }) {
  const w = m.week;
  return (
    <section className="card in" style={{ flex: "4 1 320px", display: "flex", flexDirection: "column", gap: 6, animationDelay: ".3s" }}>
      <div className="head">
        <h2>This week</h2>
        <span className="label" style={{ color: "var(--muted)" }}>KCAL · TRAINING</span>
      </div>
      <svg viewBox="0 0 420 250" style={{ width: "100%", height: "auto" }} role="img" aria-label="3D bars of calories for the last 7 days, with training under each day">
        <path d="M20 200 L400 200 L420 188 L40 188 Z" fill="rgba(255,255,255,.03)" />
        <line x1="20" y1={w.targetY} x2="410" y2={w.targetY} stroke="rgba(155,229,100,.45)" strokeDasharray="3 5" />
        {w.bars.map((b, i) => (
          <g key={i}>
            <g className="gr" style={{ animationDelay: b.delay }}>
              <polygon points={b.side} fill={b.cs} stroke={b.st} strokeDasharray={b.dash} />
              <polygon points={b.front} fill={b.cf} stroke={b.st} strokeDasharray={b.dash} />
              <polygon points={b.top} fill={b.ct} stroke={b.st} strokeDasharray={b.dash} />
            </g>
            <text x={b.lx} y="222" fill="#A1A1AA" fontFamily="var(--font-geist-mono)" fontSize="11" textAnchor="middle">{b.d}</text>
            <text x={b.lx} y="240" fill={b.wc} fontFamily="var(--font-geist-mono)" fontSize="10" textAnchor="middle">{b.w}</text>
          </g>
        ))}
      </svg>
      <div className="sub">
        {w.sessions} training session{w.sessions === 1 ? "" : "s"} in 7 days. Food logged on {w.logged} of 7.
      </div>
    </section>
  );
}

export function SleepStages({ m }: { m: HomeModel }) {
  return (
    <section className="card in" style={{ flex: "4 1 320px", display: "flex", flexDirection: "column", gap: 10, animationDelay: ".36s" }}>
      <div className="head">
        <h2>Sleep</h2>
        <span className="label" style={{ color: "var(--muted)" }}>AVG {hm(m.sleepAvg)}</span>
      </div>
      {m.sleepRows.length === 0 && <p className="sub">No nights synced from Fitbit yet.</p>}
      {m.sleepRows.map((n, i) => (
        <div key={i} className="mono" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 11 }}>
          <span style={{ width: 28, color: "var(--muted)" }}>{n.d}</span>
          <span style={{ width: 38, color: n.late ? "var(--pink-2)" : "var(--text-2)" }}>{n.bed}</span>
          <div style={{ flex: 1, display: "flex", height: 12, borderRadius: 3, overflow: "hidden", background: "rgba(255,255,255,.04)" }}>
            <div style={{ width: n.deep, background: "#7C3AED" }} />
            <div style={{ width: n.rem, background: "#E0569B" }} />
            <div style={{ width: n.light, background: "#6B4A6A" }} />
            <div style={{ width: n.awake, background: "#FFB547" }} />
          </div>
          <span style={{ width: 40, textAlign: "right", color: "#E4E3E8" }}>{n.t}</span>
        </div>
      ))}
      <div className="mono" style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 10, color: "var(--muted)" }}>
        {[["#7C3AED", "DEEP"], ["#E0569B", "REM"], ["#6B4A6A", "LIGHT"], ["#FFB547", "AWAKE"]].map(([c, l]) => (
          <span key={l}><span style={{ display: "inline-block", width: 8, height: 8, background: c }} /> {l}</span>
        ))}
      </div>
    </section>
  );
}

export function NeedsYou({ m }: { m: HomeModel }) {
  return (
    <section className="card in" style={{ flex: "5 1 360px", animationDelay: ".42s" }}>
      <h2 style={{ marginBottom: 10 }}>Needs you</h2>
      {m.alerts.length === 0 && <p className="sub">Nothing needs you right now.</p>}
      {m.alerts.map((a, i) => (
        <div key={i} style={{ display: "flex", gap: 14, padding: "10px 0", borderTop: "1px solid rgba(255,255,255,.06)" }}>
          <span className="mono" style={{ flex: "none", fontSize: 11, width: 74, color: a.c }}>{a.k}</span>
          <div>
            <div style={{ fontSize: 14 }}>{a.t}</div>
            <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{a.s}</div>
          </div>
        </div>
      ))}
    </section>
  );
}
