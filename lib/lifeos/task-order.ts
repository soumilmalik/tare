import type { Task } from "@/lib/lifeos/notion";

/**
 * How the Today list is ordered: open things first, real errands before daily
 * habits (a bank visit beats a bulking shake), then P1 → P2 → P3, then the
 * longest-overdue first, then quick ones first.
 */
const PRIORITY: Record<string, number> = { P1: 0, P2: 1, P3: 2 };
const EFFORT: Record<string, number> = { Low: 0, Medium: 1, High: 2 };

/** Daily habits: routines, plus Health items with no Type set (like the bulking shake). */
export const isHabit = (t: Task) => t.routine || (t.area === "Health" && !t.kind);

export function byImportance(a: Task, b: Task) {
  return (
    Number(a.done) - Number(b.done) ||
    Number(isHabit(a)) - Number(isHabit(b)) ||
    (PRIORITY[a.priority ?? ""] ?? 3) - (PRIORITY[b.priority ?? ""] ?? 3) ||
    (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
    (EFFORT[a.effort ?? ""] ?? 1) - (EFFORT[b.effort ?? ""] ?? 1)
  );
}
