import type { HomeModel } from "@/lib/lifeos/metrics";
import { hm } from "@/lib/lifeos/time";

const fmt = (n: number) => Math.round(n).toLocaleString("en-IN");

const pct = (v: number) => Math.max(0, Math.min(100, v));

/** One continuous meter; a small tick marks the target where there is one. */
function Bar({ value, color, tick }: { value: number; color: string; tick?: number }) {
  return (
    <div className="bar" aria-hidden="true">
      <div style={{ width: `${pct(value)}%`, background: color }} />
      {tick != null && <span className="tick" style={{ left: `${pct(tick)}%` }} />}
    </div>
  );
}

function Ring({ value, color }: { value: number; color: string }) {
  const c = 53.4;
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <circle cx="11" cy="11" r="8.5" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="3" />
      <circle cx="11" cy="11" r="8.5" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct(value) / 100)} transform="rotate(-90 11 11)" />
    </svg>
  );
}

type TileProps = { href: string; label: string; lc: string; v: string; u?: string; sub: string; meter: React.ReactNode; aside?: React.ReactNode; i: number };

function Tile({ href, label, lc, v, u, sub, meter, aside, i }: TileProps) {
  return (
    <a href={href} className="vital in" style={{ animationDelay: `${i * 0.04}s` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 22 }}>
        <span className="label" style={{ color: lc }}>{label}</span>
        {aside}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
        <span className="v">{v}</span>
        {u && <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>{u}</span>}
      </div>
      {meter}
      <div className="vsub">{sub}</div>
    </a>
  );
}

export function Vitals({ m }: { m: HomeModel }) {
  const { day, targets: tg } = m;
  const doneCount = m.tasks.filter((t) => t.done).length;
  const n = m.night;
  const scale = Math.max(100, m.strain, m.target);
  const weeksLeft = Math.ceil(m.daysTo10k / 7);
  const kcalLeft = tg.kcal - day.kcal;
  const protLeft = Math.round(tg.protein - day.protein);

  return (
    <section className="groups" aria-label="Today at a glance">
      <div className="group g-body">
        <div className="label glabel">Body</div>
        <div className="tiles" style={{ "--n": 4 } as React.CSSProperties}>
          <Tile
            i={0}
            href="/os/recovery"
            label="Recovery"
            lc="var(--amber-2)"
            v={m.rec != null ? String(m.rec) : "–"}
            u="%"
            aside={m.rec != null ? <Ring value={m.rec} color="#FFB547" /> : undefined}
            meter={<Bar value={m.rec ?? 0} color="var(--amber)" />}
            sub={m.rec != null ? `HRV ${m.hrv != null ? Math.round(m.hrv) : "–"} · RHR ${m.rhr ?? "–"}${m.recFrom && m.recFrom !== "last night" ? ` · from ${m.recFrom}` : ""}` : "Waiting for Fitbit"}
          />
          <Tile
            i={1}
            href="/os/strain"
            label="Strain"
            lc="var(--sky-2)"
            v={String(m.strain)}
            u={`/ ${m.target}`}
            meter={<Bar value={(m.strain / scale) * 100} color="linear-gradient(90deg, #5AC8FA, #B4E6FF)" tick={(m.target / scale) * 100} />}
            sub={m.advice.headline}
          />
          <Tile
            i={2}
            href="/os/recovery#sleep"
            label="Sleep"
            lc="var(--pink-2)"
            v={n ? hm(n.mins) : "–"}
            u={n?.score != null ? `score ${n.score}` : undefined}
            meter={
              <div className="stack" aria-hidden="true">
                {n ? (
                  <>
                    <div style={{ flex: n.deep, background: "#7C3AED" }} />
                    <div style={{ flex: n.rem, background: "#E0569B" }} />
                    <div style={{ flex: n.light, background: "#6B4A6A" }} />
                    <div style={{ flex: Math.max(0, 450 - n.mins), background: "rgba(255,255,255,.08)" }} />
                  </>
                ) : (
                  <div style={{ flex: 1, background: "rgba(255,255,255,.08)" }} />
                )}
              </div>
            }
            sub={n ? (n.mins >= 450 ? `Bed ${n.bed ?? "–"} · up ${n.up ?? "–"}` : `${hm(450 - n.mins)} short of 7h30`) : "No night synced yet"}
          />
          <Tile
            i={3}
            href="#today"
            label="Tasks"
            lc="var(--violet-2)"
            v={String(doneCount)}
            u={`of ${m.tasks.length}`}
            meter={<Bar value={m.tasks.length ? (doneCount / m.tasks.length) * 100 : 0} color="var(--violet)" />}
            sub={m.carried ? `${m.carried} carried over` : "Nothing carried over"}
          />
        </div>
      </div>

      <div className="group">
        <div className="label glabel">Fuel</div>
        <a href="/os/body#fuel" className="fuel in" style={{ animationDelay: ".16s" }}>
          <div className="frow">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 22 }}>
              <span className="label" style={{ color: "var(--green-2)" }}>Kcal</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>{kcalLeft > 0 ? `${fmt(kcalLeft)} to go` : `+${fmt(-kcalLeft)}`}</span>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <span className="v">{fmt(day.kcal)}</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>/ {fmt(tg.kcal)}</span>
            </div>
            <Bar value={(day.kcal / tg.kcal) * 100} color="var(--green)" />
          </div>
          <div className="fdiv" />
          <div className="frow">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 22 }}>
              <span className="label" style={{ color: "var(--amber-2)" }}>Protein</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>{protLeft > 0 ? `${protLeft} g to go` : m.proteinStreak >= 2 ? `${m.proteinStreak} days in a row` : "Target hit"}</span>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <span className="v">{Math.round(day.protein)}</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>g / {tg.protein}</span>
            </div>
            <Bar value={(day.protein / tg.protein) * 100} color="var(--amber)" />
          </div>
        </a>
      </div>

      <div className="group">
        <div className="label glabel">Life</div>
        <div className="tiles" style={{ "--n": 2 } as React.CSSProperties}>
          <Tile
            i={6}
            href="/os/body#run"
            label="10K race"
            lc="var(--coral-2)"
            v={String(m.daysTo10k)}
            u="days"
            meter={
              <div className="weeks" aria-hidden="true">
                {Array.from({ length: 7 }, (_, j) => (
                  <div key={j} style={{ background: j < 7 - weeksLeft ? "var(--coral)" : "rgba(255,122,89,.22)" }} />
                ))}
              </div>
            }
            sub="Sun 7 Feb"
          />
          <Tile
            i={7}
            href="/os/money"
            label="Pocket money"
            lc="var(--green-2)"
            v={m.money ? `₹${fmt(m.money.pocketLeft)}` : "–"}
            meter={<Bar value={m.money ? (m.money.pocketLeft / 2500) * 100 : 0} color="var(--green)" />}
            sub={m.money ? `Cash ₹${fmt(m.money.pocketCash)} · Online ₹${fmt(m.money.pocketOnline)}` : "Notion Money not connected"}
          />
        </div>
      </div>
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
      <svg viewBox="0 0 420 262" style={{ width: "100%", height: "auto" }} role="img" aria-label="3D bars of calories for the last 7 days, with every training session under each day">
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
            {b.ws.map((w, j) => (
              <text key={j} x={b.lx} y={239 + j * 13} fill={w.c} fontFamily="var(--font-geist-mono)" fontSize={w.t.length > 6 ? 8.5 : 10} textAnchor="middle">{w.t}</text>
            ))}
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
