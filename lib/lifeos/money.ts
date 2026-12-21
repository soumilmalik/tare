import type { MoneyRow } from "@/lib/lifeos/notion";

/** Pocket money balance and this month's spending, from the signed Notion amounts. */
export function moneySummary(rows: MoneyRow[], today: string) {
  const pocket = rows.filter((r) => r.from === "Pocket money");
  const pocketLeft = pocket.reduce((a, r) => a + r.amount, 0);
  const month = today.slice(0, 7);
  const spent = rows.filter((r) => r.amount < 0 && r.date?.startsWith(month));
  const spentMonth = -spent.reduce((a, r) => a + r.amount, 0);
  const byCat = new Map<string, number>();
  for (const r of spent) byCat.set(r.category ?? "Other", (byCat.get(r.category ?? "Other") ?? 0) - r.amount);
  const owed = rows.filter((r) => r.reimburse && !r.reimbursed).reduce((a, r) => a - r.amount, 0);
  return { pocketLeft, spentMonth, byCat: [...byCat.entries()].sort((a, b) => b[1] - a[1]), owed };
}
