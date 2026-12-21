"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Idea } from "@/lib/lifeos/notion";

const STATUS = ["Someday", "Planned", "Done", "Dropped"];
const SC: Record<string, string> = { Someday: "#A1A1AA", Planned: "#FFB547", Done: "#9BE564", Dropped: "#8A8A93" };
const AREAS = ["Health", "Academics", "Extracurricular", "Personal"];
const AC: Record<string, string> = { Health: "#6EE7A0", Academics: "#6FA8FF", Extracurricular: "#B18CFF", Personal: "#FF9F5A" };

export function Ideas({ initial }: { initial: Idea[] }) {
  const router = useRouter();
  const [ideas, setIdeas] = useState(initial);
  const [text, setText] = useState("");
  const [area, setArea] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function setStatus(id: string, status: string) {
    const before = ideas;
    setIdeas((xs) => xs.map((x) => (x.id === id ? { ...x, status } : x)));
    const res = await fetch("/api/os/ideas", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) }).catch(() => null);
    if (!res?.ok) {
      setIdeas(before);
      setError("Couldn't save that to Notion.");
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/os/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idea: text, area: area || null }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError("Couldn't add that to Notion.");
    setText("");
    router.refresh();
  }

  const groups = STATUS.map((s) => ({ s, items: ideas.filter((i) => (i.status ?? "Someday") === s) }));

  return (
    <>
      <form onSubmit={add} className="card in" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <label htmlFor="idea" className="label" style={{ color: "var(--muted)", width: "100%" }}>New idea</label>
        <input id="idea" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type an idea" style={{ flex: "1 1 260px", minHeight: 44, borderRadius: 10, border: "1px solid rgba(255,255,255,.12)", background: "#08080a", color: "var(--text)", padding: "0 14px", fontSize: 15 }} />
        <select aria-label="Area" value={area} onChange={(e) => setArea(e.target.value)} style={{ minHeight: 44, borderRadius: 10, border: "1px solid rgba(255,255,255,.12)", background: "#08080a", color: "var(--text)", padding: "0 10px" }}>
          <option value="">Area</option>
          {AREAS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <button disabled={busy} style={{ minHeight: 44, borderRadius: 10, border: 0, background: "var(--text)", color: "var(--bg)", padding: "0 18px", fontWeight: 600, cursor: "pointer" }}>{busy ? "Adding…" : "Add to Notion"}</button>
        {error && <p role="alert" style={{ color: "var(--pink-2)", margin: 0, fontSize: 13, width: "100%" }}>{error}</p>}
      </form>
      <div className="row">
        {groups.map((g) => (
          <section key={g.s} className="card in" style={{ flex: "1 1 260px" }}>
            <div className="head" style={{ marginBottom: 8 }}>
              <h2 style={{ color: SC[g.s] }}>{g.s}</h2>
              <span className="mono" style={{ fontSize: 12, color: "var(--muted)" }}>{g.items.length}</span>
            </div>
            {g.items.map((i) => (
              <div key={i.id} style={{ padding: "10px 0", borderTop: "1px solid rgba(255,255,255,.05)", display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                  {i.area && <span style={{ flex: "none", width: 3, height: 14, borderRadius: 2, background: AC[i.area] ?? "#8A8A93" }} />}
                  <span style={{ fontSize: 14 }}>{i.idea}</span>
                </div>
                {i.nudge && <span className="mono" style={{ fontSize: 10, color: "var(--amber-2)" }}>NUDGE {i.nudge.slice(8)}/{i.nudge.slice(5, 7)}</span>}
                <select aria-label={`Status of ${i.idea}`} value={i.status ?? "Someday"} onChange={(e) => setStatus(i.id, e.target.value)} style={{ alignSelf: "flex-start", minHeight: 32, borderRadius: 8, border: "1px solid rgba(255,255,255,.12)", background: "#08080a", color: "var(--text-2)", fontSize: 12, padding: "0 8px" }}>
                  {STATUS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
