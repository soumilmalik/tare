import type { Task } from "@/lib/lifeos/notion";

/**
 * How the Today list is ordered: by what actually matters, not just Notion's
 * Priority (which is set loosely). Lower score = higher on the list.
 *
 * 1. Today's workout, and anything with a deadline today.
 * 2. Study (Academics).
 * 3. Projects and outside commitments (Extracurricular, e.g. SNS).
 * 4. Other one-off errands.
 * 5. Small personal or health habits (journal, reading, prep, weigh-in), then
 *    the daily shake/routine leftovers.
 * Notion's P1/P3 nudge within a band; ties go to the oldest due date, then the
 * quickest. Ticked items always sink to the bottom.
 */
const NUDGE: Record<string, number> = { P1: -5, P2: 0, P3: 5 };
const EFFORT: Record<string, number> = { Low: 0, Medium: 1, High: 2 };

/** Daily habits: routines, plus Health items with no Type set (like the bulking shake). */
export const isHabit = (t: Task) => t.routine || (t.area === "Health" && !t.kind);

const isWorkout = (t: Task) => t.routine && t.area === "Health" && !/rest day/i.test(t.title);

export function importance(t: Task, today: string) {
  let s: number;
  if (isWorkout(t) && t.due === today) s = 5;
  else if (t.area === "Health" && !t.kind) s = 60; // template leftovers like "bulking shake"
  else if (t.routine) s = 50;
  else if (t.effort === "Low" && (t.area === "Personal" || t.area === "Health")) s = 50; // small habits
  else if (t.area === "Academics") s = 20;
  else if (t.area === "Extracurricular") s = 28;
  else s = 40;
  if (!t.routine && t.due === today) s -= 20; // deadline today
  return s + (NUDGE[t.priority ?? ""] ?? 0);
}

export function byImportance(today: string) {
  return (a: Task, b: Task) =>
    Number(a.done) - Number(b.done) ||
    importance(a, today) - importance(b, today) ||
    (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
    (EFFORT[a.effort ?? ""] ?? 1) - (EFFORT[b.effort ?? ""] ?? 1);
}
