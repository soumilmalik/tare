/** Everything is shown in India time. The food day, like Tare's, starts at 3 AM. */
export const TZ = "Asia/Kolkata";
const IST_MS = 5.5 * 3600 * 1000;

export function istParts(d = new Date()) {
  const t = new Date(d.getTime() + IST_MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), day: t.getUTCDate(), h: t.getUTCHours(), min: t.getUTCMinutes(), dow: t.getUTCDay() };
}

export function ymd(y: number, m: number, d: number) {
  return new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
}

/** Calendar date in India, YYYY-MM-DD. */
export function istToday(d = new Date()) {
  const p = istParts(d);
  return ymd(p.y, p.m, p.day);
}

/** Tare's logical food day: before 3 AM still counts as the day before. */
export function foodDay(d = new Date(), startHour = 3) {
  return istToday(new Date(d.getTime() - startHour * 3600 * 1000));
}

export function addDays(date: string, n: number) {
  const t = new Date(date + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
}

const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function dow(date: string) {
  return DOW[new Date(date + "T00:00:00Z").getUTCDay()];
}

export function shortDate(date: string) {
  const t = new Date(date + "T00:00:00Z");
  return `${DOW[t.getUTCDay()]} ${t.getUTCDate()} ${MON[t.getUTCMonth()]}`;
}

/** Hours since midnight India time, e.g. 13.5 for 1:30 PM. */
export function istHour(iso: string) {
  const p = istParts(new Date(iso));
  return p.h + p.min / 60;
}

export function istClock(iso: string) {
  const p = istParts(new Date(iso));
  return `${String(p.h).padStart(2, "0")}:${String(p.min).padStart(2, "0")}`;
}

export function hm(mins: number) {
  return `${Math.floor(mins / 60)}h${String(Math.round(mins % 60)).padStart(2, "0")}`;
}

/** "Thu 17" for use inside sentences. */
export function dayName(date: string) {
  const d = dow(date);
  return `${d[0]}${d.slice(1).toLowerCase()} ${Number(date.slice(8))}`;
}

/** "3 Oct" for use inside sentences. */
export function dayMonth(date: string) {
  const m = MON[Number(date.slice(5, 7)) - 1];
  return `${Number(date.slice(8))} ${m[0]}${m.slice(1).toLowerCase()}`;
}
