/**
 * Our own simple body outline for the "training today" card, drawn on a 120 × 260 grid.
 * Each figure lists the left half only (x ≤ 60); the card mirrors it for the right half.
 * Parts with a muscle id light up when that muscle is trained; parts without one stay plain.
 */
export type Muscle =
  | "chest" | "delts" | "biceps" | "triceps" | "forearms" | "abs" | "obliques"
  | "traps" | "lats" | "midBack" | "lowerBack" | "glutes" | "quads" | "hamstrings" | "calves";

export type Part = { d: string; m?: Muscle; foot?: true };

const oval = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;

/** Head and neck sit on the centre line, so they're drawn once, not mirrored. */
export const CENTRE: Part[] = [{ d: oval(60, 22, 11, 14) }, { d: "M53.5 34 L66.5 34 L67.5 46 L52.5 46 Z" }];

const ARM_UPPER = "M27.5 79 C24.5 87 23.5 95 24.5 102 C27.5 104.5 32 104.5 35 101.5 C37.5 93 38.5 84 38.5 71 C33.5 73 30 75.5 27.5 79 Z";
const FOREARM = "M24.5 106 C21.5 116 19.5 128 19.5 138 L26 139.5 C30.5 129 34 118 35 105 C31 107 27.5 107 24.5 106 Z";
const HAND = oval(22.5, 147, 4.6, 7);
const DELT = "M40 48.5 C31 48.5 24.5 55 23.5 66 C23.5 72 25 76 27.5 78 C31 70.5 35 63.5 42 58 C43.5 54.5 43 51 40 48.5 Z";
/** A trainer in place of the foot on run days, with a sole line. */
export const SHOE = "M41 237.5 L52.5 237.5 C54.5 242.5 55.5 248.5 54 253 L39.5 253 C38.5 248 39 242 41 237.5 Z";
export const SOLE = "M39.6 249.6 L54.6 249.6";
const KNEE = oval(48.5, 187, 6.2, 4.8);
const FOOT = "M43 239.5 L51.5 239.5 C52.5 245 53.5 250 50.5 252.5 L41.5 252.5 C40 248 41 243.5 43 239.5 Z";

export const FRONT: Part[] = [
  { d: "M53.5 41 C50.5 45 46.5 47.5 40.5 49.5 L57 50 Z", m: "traps" },
  { d: DELT, m: "delts" },
  { d: "M59 52 L44 52 C40 56 38 64 39 72 C42 78.5 50.5 80.5 59 78.5 Z", m: "chest" },
  { d: ARM_UPPER, m: "biceps" },
  { d: FOREARM, m: "forearms" },
  { d: HAND },
  { d: "M51 82 L59 82 L59 91.5 L51 91.5 Z", m: "abs" },
  { d: "M51 93.5 L59 93.5 L59 103 L51 103 Z", m: "abs" },
  { d: "M51 105 L59 105 L59 115 L51 115 Z", m: "abs" },
  { d: "M51 117 L59 117 L59 129 C55 127 52.5 123 51 117 Z", m: "abs" },
  { d: "M41 80 C40 92 41 106 45 120 L49.5 121 C48.5 108 48.5 94 49.5 81 C46 80 43.5 80 41 80 Z", m: "obliques" },
  { d: "M45 122 L49.8 122.5 C52 128 55 131.5 59 133 L59 140 L44 131 Z" },
  { d: "M43 131 C39 143 38 161 41 178.5 C44.5 182 50.5 183 55.5 181 C58.5 166 59.5 151 58.5 141 C53 138.5 47.5 135.5 43 131 Z", m: "quads" },
  { d: KNEE },
  { d: "M42.5 193 C40.5 207 41.5 223 44 236.5 L51.5 236.5 C54 222.5 55 207 54 193 C50 194.5 46.5 194.5 42.5 193 Z", m: "calves" },
  { d: FOOT, foot: true },
];

export const BACK: Part[] = [
  { d: "M60 37 C56 42 49.5 46 40.5 49.5 C47.5 53.5 54 62 60 79 Z", m: "traps" },
  { d: DELT, m: "delts" },
  { d: ARM_UPPER, m: "triceps" },
  { d: FOREARM, m: "forearms" },
  { d: HAND },
  { d: "M41.5 56 C39.5 70 41 86 47 102 L54.5 107.5 C53 92 52.5 78 55 66 C51 60.5 46.5 57.5 41.5 56 Z", m: "lats" },
  { d: "M56.5 67 C54 79 54.5 93 56 108 L59 109.5 L59 82 C58.5 76 57.5 71 56.5 67 Z", m: "midBack" },
  { d: "M47.5 104.5 C46 110 46 116 47 121 L59 121 L59 112 C55.5 110.5 51 108 47.5 104.5 Z", m: "lowerBack" },
  { d: "M44.5 123 C40 129 40 139 44 146.5 C50 150.5 55.5 149.5 59 146.5 L59 124.5 C54.5 122.5 50 122 44.5 123 Z", m: "glutes" },
  { d: "M42.5 149 C39.5 161 40 173 43 182.5 C47 185.5 52 185.5 56 182.5 C58 172 58.5 160 57.5 150.5 C52.5 151.5 47.5 151.5 42.5 149 Z", m: "hamstrings" },
  { d: KNEE },
  { d: "M42.5 193 C38 203 39 215 44 227 C46 232.5 48 236 50.5 237 C53.5 228 56 214 55 200 C54.5 196.5 53.5 194 52.5 193 C49 194.5 45.5 194.5 42.5 193 Z", m: "calves" },
  { d: FOOT, foot: true },
];
