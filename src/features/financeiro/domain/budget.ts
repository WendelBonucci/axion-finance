import type { Catalog } from "./catalog";
import type { Entry } from "./ledger";

export type Limit = NonNullable<Catalog["budgets"]>[number];
export function budgetRows(entries: Entry[], limits: Limit[], month: string) {
  const selected = new Map<string, Limit>();
  for (const limit of limits)
    if (!limit.month || limit.month === month) {
      if (limit.month || !selected.has(limit.category)) selected.set(limit.category, limit);
    }
  const spending = new Map<string, number>();
  for (const e of entries)
    if (!e.transfer && (!e.due || e.settled) && e.cents < 0 && e.date.startsWith(`${month}-`))
      spending.set(e.category, (spending.get(e.category) ?? 0) - e.cents);
  return Array.from(selected.values(), (limit) => {
    const spent = spending.get(limit.category) ?? 0;
    return { ...limit, spent, left: limit.cents - spent, percent: Math.floor((spent * 100) / limit.cents) };
  }).sort((a, b) => b.percent - a.percent);
}
