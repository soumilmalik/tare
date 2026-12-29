import type { Muscle } from "@/lib/lifeos/anatomy";
import type { Task } from "@/lib/lifeos/notion";
import { kindOf, sessionOn } from "@/lib/lifeos/training";

/** The body parts his workout names use, and the muscles each one lights up. */
const GROUPS = {
  Chest: ["chest"],
  Shoulders: ["delts"],
  Triceps: ["triceps"],
  Back: ["traps", "lats", "midBack", "lowerBack"],
  Biceps: ["biceps"],
  Forearms: ["forearms"],
  Legs: ["glutes", "quads", "hamstrings", "calves"],
  Core: ["abs", "obliques"],
} satisfies Record<string, Muscle[]>;
type Group = keyof typeof GROUPS;

const RULES: [RegExp, Group[]][] = [
  [/full body/, ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Legs", "Core"]],
  [/upper/, ["Chest", "Back", "Shoulders", "Biceps", "Triceps"]],
  [/push/, ["Chest", "Shoulders", "Triceps"]],
  [/pull/, ["Back", "Biceps"]],
  [/chest|pec/, ["Chest"]],
  [/shoulder|delt/, ["Shoulders"]],
  [/\btri/, ["Triceps"]],
  [/\bbi\b|bicep/, ["Biceps"]],
  [/forearm|grip/, ["Forearms"]],
  [/back|\blats?\b/, ["Back"]],
  [/leg|squat|quad|hamstring|glute|calf|calves|lower body/, ["Legs"]],
  [/\babs\b|core/, ["Core"]],
];

const RUN = /\brun|jog|interval|\b5k\b|\b10k\b|race/i;
const isRun = (title: string) => RUN.test(title);
const notWorkout = /shake|protein|water|sleep|weigh|creatine|stretch reminder/i;

export type TrainingToday = {
  /** Today's workout names, as written in Notion (or the weekly plan if Notion has none). */
  labels: string[];
  groups: Group[];
  muscles: Muscle[];
  /** A gym session today (as opposed to only a run or a rest day). */
  gym: boolean;
  run: boolean;
  rest: boolean;
  done: boolean;
  fromNotion: boolean;
};

/** What he's training today, read from Notion's Health routine tasks due today (IST date). */
export function trainingToday(tasks: Task[], day: string): TrainingToday {
  let items = tasks.filter((t) => t.routine && t.area === "Health" && t.due === day && !notWorkout.test(t.title));
  const fromNotion = items.length > 0;
  if (!fromNotion) {
    const s = sessionOn([], day);
    items = s.label ? [{ id: "plan", title: s.label, done: false, due: day, priority: null, effort: null, area: "Health", routine: true, kind: "Routine" }] : [];
  }

  const groups = new Set<Group>();
  let run = false;
  let rest = false;
  for (const t of items) {
    const n = t.title.toLowerCase();
    if (isRun(n)) run = true;
    else if (kindOf(t.title) === "rest") rest = true;
    else for (const [re, gs] of RULES) if (re.test(n)) gs.forEach((g) => groups.add(g));
  }
  // A run works the legs; on a gym + run day the gym muscles lead and the shoes show the run.
  const gym = groups.size > 0;
  if (run && !gym) groups.add("Legs");
  const order = Object.keys(GROUPS) as Group[];
  const gs = order.filter((g) => groups.has(g));

  return {
    labels: items.map((t) => t.title),
    groups: gs,
    muscles: gs.flatMap((g) => GROUPS[g]),
    gym,
    run,
    rest: rest && !run && !gym,
    done: items.length > 0 && items.every((t) => t.done),
    fromNotion,
  };
}

/** A short name for a day's training, e.g. "Chest + Triceps", "Run", "Rest day". */
export const trainingName = (t: TrainingToday) =>
  t.rest ? "Rest day" : t.run && !t.gym ? "Run" : t.gym ? `${t.groups.join(" + ")}${t.run ? " + run" : ""}` : t.labels[0] ?? "Free day";

/** Notion titles for the runs (the gym part is already in the name), without the "Run:" prefix. */
export const runNotes = (t: TrainingToday) =>
  t.labels.filter((l) => RUN.test(l)).map((l) => {
    const x = l.replace(/^run:\s*/i, "");
    return x.charAt(0).toUpperCase() + x.slice(1);
  });
