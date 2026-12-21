"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Task } from "@/lib/lifeos/notion";

const AREA: Record<string, string> = { Health: "#6EE7A0", Academics: "#6FA8FF", Extracurricular: "#B18CFF", Personal: "#FF9F5A" };

/**
 * Today's Notion tasks. Ticking here writes to Notion straight away; ticks made
 * in Notion show up here within about 15 seconds (and instantly on refocus).
 */
export function TaskList({ initial, today, from, to, filter = "today", area, compact = false }: { initial: Task[]; today: string; from: string; to: string; filter?: "today" | "health" | "area"; area?: string; compact?: boolean }) {
  const [tasks, setTasks] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(new Set<string>());

  const pull = useCallback(async () => {
    try {
      const res = await fetch(`/api/os/tasks?today=${today}&from=${from}&to=${to}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { tasks: Task[] };
      setTasks((old) => data.tasks.map((t) => (pending.current.has(t.id) ? old.find((o) => o.id === t.id) ?? t : t)));
    } catch {
      /* offline: keep what we have */
    }
  }, [today, from, to]);

  useEffect(() => {
    const id = setInterval(pull, 15000);
    const onVis = () => document.visibilityState === "visible" && pull();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [pull]);

  async function toggle(t: Task) {
    const done = !t.done;
    pending.current.add(t.id);
    setTasks((ts) => ts.map((x) => (x.id === t.id ? { ...x, done } : x)));
    setError(null);
    const res = await fetch("/api/os/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: t.id, done }) }).catch(() => null);
    pending.current.delete(t.id);
    if (!res?.ok) {
      setTasks((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: !done } : x)));
      setError("Couldn't save that tick to Notion. Try again.");
    }
  }

  const shown =
    filter === "health"
      ? tasks.filter((t) => t.area === "Health" && t.routine && t.due && t.due >= from && t.due <= to).sort((a, b) => (a.due! < b.due! ? -1 : 1))
      : filter === "area"
      ? tasks
          .filter((t) => t.area === area && t.due != null && ((t.due >= from && t.due <= to) || (!t.done && !t.routine && t.due < today)))
          .sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : 0))
      : tasks
          .filter((t) => t.due === today || (!t.done && !t.routine && t.due != null && t.due < today))
          .sort((a, b) => Number(a.due !== today) - Number(b.due !== today) || (a.priority ?? "P9").localeCompare(b.priority ?? "P9"));
  const list = compact ? shown.slice(0, 5) : shown;
  const done = shown.filter((t) => t.done).length;

  return (
    <div>
      {filter === "today" && (
        <div style={{ height: 3, margin: "0 10px 8px", background: "rgba(255,255,255,.07)" }}>
          <div style={{ height: 3, width: `${shown.length ? (done / shown.length) * 100 : 0}%`, background: "var(--green)", transition: "width .4s" }} />
        </div>
      )}
      {list.length === 0 && <p className="sub" style={{ padding: "6px 10px", margin: 0 }}>Nothing due. Add tasks in Notion or tell Claude.</p>}
      {list.map((t) => {
        const late = t.due != null && t.due < today && !t.routine;
        const tag = late ? `+${Math.round((Date.parse(today) - Date.parse(t.due!)) / 86400000)}D` : filter !== "today" ? `${t.priority ? t.priority + " · " : ""}${Number(t.due!.slice(8))}/${Number(t.due!.slice(5, 7))}` : t.priority ?? "";
        return (
          <button key={t.id} className="task" onClick={() => toggle(t)} aria-pressed={t.done}>
            <span className={`box ${t.done ? "on" : ""}`}>
              <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2 6.5l2.5 2.5L10 3" fill="none" stroke={t.done ? "#08080A" : "transparent"} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span style={{ flex: "none", width: 3, height: 18, borderRadius: 2, background: AREA[t.area ?? ""] ?? "#8A8A93" }} />
            <span className="ellip" style={{ flex: 1, minWidth: 0, fontSize: 14, color: t.done ? "var(--dim)" : "var(--text)", textDecoration: t.done ? "line-through" : "none" }}>{t.title}</span>
            <span className="mono" style={{ flex: "none", fontSize: 11, color: late ? "var(--coral-2)" : "var(--dim)" }}>{tag}</span>
          </button>
        );
      })}
      {compact && shown.length > list.length && <div className="mono" style={{ fontSize: 11, color: "var(--dim)", padding: "6px 10px 0" }}>+{shown.length - list.length} MORE</div>}
      {error && <p role="alert" style={{ color: "var(--pink-2)", fontSize: 13, margin: "8px 10px 0" }}>{error}</p>}
    </div>
  );
}
