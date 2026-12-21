/**
 * Sem 2 at DTU (Jan–May 2027), from the Notion Sem 2 and Syllabus pages.
 * Course pages stay the place for notes; this only lists them and links back.
 * The break plan is Soumil's own order from 21 Dec; edit it here when it changes.
 */
const page = (id: string) => `https://www.notion.so/${id}`;

export const SEM_START = "2027-01-01";
export const CGPA_TARGET = "9+";
export const SYLLABUS_URL = page("43dc3cb8d49681748507d81505460a9a");
export const SEM_URL = page("43dc3cb8d49681c1992bce261d576fcb");

export const COURSES = [
  { code: "MC102", name: "Discrete Mathematics", cr: 4, color: "#6FA8FF", url: page("43dc3cb8d49681c4bd20edcc14ceae14"), units: ["Set theory", "Logic", "Combinatorics and algebraic structures", "Lattices and Boolean algebra", "Graph theory"] },
  { code: "CO102", name: "Programming Fundamentals (C)", cr: 4, color: "#9BE564", url: page("43dc3cb8d49681f99927c5caa0ce041d"), units: ["Basics, data types, I/O", "Control flow, functions, recursion", "Arrays, strings, structures", "Pointers, memory, sorting and searching", "Files, intro to OOP"] },
  { code: "AM102", name: "Mathematics-II", cr: 4, color: "#FFB547", url: page("43dc3cb8d49681b8b1dfcee0049aa6c9"), units: ["Matrices", "ODEs", "Special functions", "Laplace transforms", "Fourier series"] },
  { code: "MC104", name: "Complex Analysis", cr: 4, color: "#E0569B", url: page("43dc3cb8d4968133aafcdb622d98c775"), units: ["Complex numbers", "Analytic functions", "Transformations", "Complex integration", "Series and residues"] },
  { code: "MC106", name: "MATLAB Programming", cr: 2, color: "#5AC8FA", url: page("43dc3cb8d49681c48f31c350905a99f6"), units: ["Basics", "Arrays and strings", "Conditions, loops, plots", "Polynomials, fitting, calculus"] },
  { code: "AEC19", name: "Technical Communication", cr: 2, color: "#A78BFA", url: page("43dc3cb8d49681309337e3cc866981e4"), units: [] as string[] },
];

export const BREAK_PLAN = [
  { from: "2026-12-21", to: "2026-12-31", what: "C, Units 1–4, plus Discrete (Rosen ch. 2, sets first)" },
  { from: "2027-01-01", to: "2027-01-04", what: "Sem 2 starts. Keep C and Discrete going" },
  { from: "2027-01-05", to: "2027-01-18", what: "C++ for DSA, from the basics. MATLAB is learnt in class" },
  { from: "2027-01-19", to: "2027-05-31", what: "Email professors for an internship, from Tue 19 Jan" },
];
