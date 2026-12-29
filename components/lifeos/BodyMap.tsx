import { BACK, CENTRE, FRONT, SHOE, SOLE, type Part } from "@/lib/lifeos/anatomy";
import { runNotes, trainingName, type TrainingToday } from "@/lib/lifeos/muscles";

const C = {
  base: "#1d1d24",
  plain: "#15151b",
  line: "#3a3a45",
  gym: ["#A78BFA", "#D4C8FF"],
  run: ["#FF7A59", "#FFB39E"],
} as const;

/** One figure: the left half, its mirror, then head and neck on the centre line. */
function Figure({ parts, x, lit, fill, shoes }: { parts: Part[]; x: number; lit: Set<string>; fill: readonly [string, string]; shoes: boolean }) {
  const half = parts.map((p, i) => {
    if (p.foot && shoes)
      return (
        <g key={i}>
          <path d={SHOE} fill={C.run[0]} stroke={C.run[1]} strokeWidth=".9" strokeLinejoin="round" />
          <path d={SOLE} stroke="#FFE3DA" strokeWidth="1.6" />
        </g>
      );
    const on = p.m != null && lit.has(p.m);
    return <path key={i} d={p.d} fill={on ? fill[0] : p.m ? C.base : C.plain} stroke={on ? fill[1] : C.line} strokeWidth=".9" strokeLinejoin="round" />;
  });
  return (
    <g transform={`translate(${x} 0)`}>
      {half}
      <g transform="translate(120 0) scale(-1 1)">{half}</g>
      {CENTRE.map((p, i) => (
        <path key={i} d={p.d} fill={C.plain} stroke={C.line} strokeWidth=".9" />
      ))}
    </g>
  );
}

/** Today's training on a body outline: gym muscles filled in violet, run days in coral with trainers on. */
export function BodyMap({ t, tomorrow, style }: { t: TrainingToday; tomorrow?: TrainingToday; style?: React.CSSProperties }) {
  const runOnly = t.run && !t.gym;
  const fill = runOnly ? C.run : C.gym;
  const lit = new Set<string>(t.muscles);
  const title = runOnly ? "Run day" : t.gym ? t.groups.join(" + ") : trainingName(t);
  const runs = runNotes(t);
  const detail = t.rest ? "Walk only. Muscles grow on rest days." : runs.length ? runs.join(" · ") : !t.labels.length ? "Nothing planned in Notion" : null;

  return (
    <a href="/os/body#training" className="card in bodymap" style={{ textDecoration: "none", ...style }} aria-label={`Training today: ${title}.${detail ? ` ${detail}` : ""}`}>
      <div className="bm-text">
        <div className="head" style={{ alignItems: "center" }}>
          <span className="label" style={{ color: runOnly ? "var(--coral-2)" : "var(--violet-2)" }}>Training today</span>
          <span className="mono bm-chips">
            {t.run && t.gym && <span style={{ color: "var(--coral-2)", background: "rgba(255,122,89,.12)" }}>+ Run</span>}
            {t.done && <span style={{ color: "var(--green-2)", background: "rgba(155,229,100,.12)" }}>Done</span>}
          </span>
        </div>
        <h2 style={{ color: t.rest || !t.labels.length ? "var(--text-2)" : undefined }}>{title}</h2>
        {detail && <div className="sub">{detail}</div>}
        {tomorrow && (
          <div className="label" style={{ color: "var(--dim)", marginTop: 2 }}>
            Tomorrow · {trainingName(tomorrow)}
          </div>
        )}
      </div>
      <svg viewBox="0 0 250 272" className="bm-fig" aria-hidden="true">
        <Figure parts={FRONT} x={0} lit={lit} fill={fill} shoes={t.run} />
        <Figure parts={BACK} x={130} lit={lit} fill={fill} shoes={t.run} />
        <g fill="#8A8A93" fontSize="8" letterSpacing="1.4" textAnchor="middle" fontFamily="var(--font-geist-mono), monospace">
          <text x="60" y="268">FRONT</text>
          <text x="190" y="268">BACK</text>
        </g>
      </svg>
    </a>
  );
}
