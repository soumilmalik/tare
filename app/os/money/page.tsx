import { moneySummary } from "@/lib/lifeos/money";
import { loadMoney } from "@/lib/lifeos/notion";
import { istToday } from "@/lib/lifeos/time";

export const dynamic = "force-dynamic";

const CAT: Record<string, string> = { Fuel: "#FF7A59", Food: "#FFB547", Shopping: "#A78BFA", Other: "#5AC8FA", "Pocket money": "#9BE564" };
const inr = (n: number) => `₹${Math.round(Math.abs(n)).toLocaleString("en-IN")}`;
const sinr = (n: number) => `${n < 0 ? "−" : ""}${inr(n)}`;

export default async function Money() {
  const today = istToday();
  let rows;
  try {
    rows = await loadMoney();
  } catch (e) {
    return (
      <section className="card">
        <h2>Money</h2>
        <p className="sub">Couldn’t read the Notion Money database: {(e as Error).message}. Connect it to your Notion integration.</p>
      </section>
    );
  }
  const s = moneySummary(rows, today);
  const total = s.byCat.reduce((a, [, v]) => a + v, 0) || 1;

  return (
    <>
      <div className="vitals">
        {[
          ["POCKET MONEY LEFT", sinr(s.pocketLeft), "#B9F08E", `Cash ${sinr(s.pocketCash)} · Online ${sinr(s.pocketOnline)}`],
          ["SPENT THIS MONTH", inr(s.spentMonth), "#FFB39E", null],
          ["MOM OWES YOU", inr(s.owed), "#7FD4FF", null],
        ].map(([l, v, c, sub], i) => (
          <div key={l} className="vital in" style={{ animationDelay: `${i * 0.05}s` }}>
            <div className="label" style={{ color: c ?? undefined }}>{l}</div>
            <div className="v">{v}</div>
            {sub && <div className="vsub">{sub}</div>}
          </div>
        ))}
      </div>

      <div className="row">
        <section className="card in" style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 12 }}>
          <h2>Where it went</h2>
          <div style={{ display: "flex", height: 12, gap: 2 }}>
            {s.byCat.map(([c, v]) => (
              <div key={c} style={{ flex: v / total, background: CAT[c] ?? "#8A8A93", borderRadius: 3 }} />
            ))}
          </div>
          {s.byCat.map(([c, v]) => (
            <div key={c} style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
              <span><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: CAT[c] ?? "#8A8A93", marginRight: 8 }} />{c}</span>
              <span className="mono">{inr(v)}</span>
            </div>
          ))}
        </section>

        <section className="card in" style={{ flex: "2 1 460px", animationDelay: ".08s" }}>
          <div className="head" style={{ marginBottom: 8 }}>
            <h2>Log</h2>
            <span className="label" style={{ color: "var(--muted)" }}>LIVE FROM NOTION</span>
          </div>
          {rows.slice(0, 30).map((r) => (
            <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 0", borderTop: "1px solid rgba(255,255,255,.05)" }}>
              <span className="mono" style={{ width: 52, fontSize: 11, color: "var(--muted)" }}>{r.date ? `${Number(r.date.slice(8))}/${Number(r.date.slice(5, 7))}` : "–"}</span>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: CAT[r.category ?? "Other"] ?? "#8A8A93" }} />
              <span className="ellip" style={{ flex: 1, minWidth: 0, fontSize: 14 }}>
                {r.item}
                {r.mode === "Cash" && <span className="mono" style={{ fontSize: 10, marginLeft: 8, color: "var(--amber-2)" }}>CASH</span>}
                {r.reimburse && <span className="mono" style={{ fontSize: 10, marginLeft: 8, color: r.reimbursed ? "var(--dim)" : "var(--sky-2)" }}>{r.reimbursed ? "PAID BACK" : "TO BE PAID BACK"}</span>}
              </span>
              <span className="mono" style={{ fontSize: 13, color: r.amount >= 0 ? "var(--green)" : "var(--text)" }}>{r.amount >= 0 ? "+" : "−"}{inr(r.amount)}</span>
            </div>
          ))}
          <p className="sub" style={{ margin: "10px 0 0" }}>To log a spend, tell Claude or add it in Notion. It shows here on the next refresh.</p>
        </section>
      </div>
    </>
  );
}
