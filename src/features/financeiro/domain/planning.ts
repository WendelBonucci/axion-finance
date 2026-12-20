import { type Entry, period } from "./ledger";
export type Card = { issuer?: string; id: string; name: string; limit: number; close: number; due: number; account: string };
export type Purchase = { id: string; card: string; date: string; title: string; cents: number; count: number; category: string };
export function indexOfMonth(date: string) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
}
export function dayOf(month: number, day: number) {
  const end = new Date(Math.floor(month / 12), (month % 12) + 1, 0).getDate();
  return `${period(month)}-${String(Math.min(day, end)).padStart(2, "0")}`;
}
export function series(row: Entry, count: number, split: boolean) {
  if (!Number.isInteger(count) || count < 1 || count > 120 || (split && Math.abs(row.cents) < count))
    throw Error("Confira a quantidade e o valor das parcelas.");
  const first = row.due || row.date;
  return Array.from({ length: count }, (_, i) => {
    const due = dayOf(indexOfMonth(first) + i, Number(first.slice(-2)));
    if (due.length !== 10 || due > "2999-12-31") throw Error("Data fora do intervalo.");
    return {
      ...row,
      id: `${row.id}-${i}`,
      due,
      date: due,
      title: `${row.title} · ${i + 1}/${count}`,
      cents: split ? Math.trunc(row.cents / count) + Math.sign(row.cents) * Number(i < Math.abs(row.cents % count)) : row.cents,
    };
  });
}
export function invoices(card: Card, purchases: Purchase[]) {
  const groups = new Map<string, { due: string; close: string; items: Entry[]; cents: number }>();
  for (const p of purchases.filter((p) => p.card === card.id)) {
    const m = indexOfMonth(p.date);
    const start = m + Number(p.date > dayOf(m, card.close));
    const parts = series({ id: p.id, title: p.title, date: p.date, cents: -p.cents, category: p.category }, p.count, true);
    parts.forEach((part, i) => {
      const close = dayOf(start + i, card.close);
      const same = dayOf(start + i, card.due);
      const due = same > close ? same : dayOf(start + i + 1, card.due);
      const id = `invoice-${card.id}-${close}`;
      const g = groups.get(id) ?? { due, close, items: [] as Entry[], cents: 0 };
      g.items.push(part);
      g.cents += part.cents;
      groups.set(id, g);
    });
  }
  return Array.from(groups, ([id, g]) => ({ ...g, id })).sort((a, b) => a.close.localeCompare(b.close));
}
export function reconcile(entries: Entry[], card: Card, purchases: Purchase[]) {
  const next = entries.filter((e) => e.card !== card.id);
  const bills = invoices(card, purchases);
  for (const paid of entries.filter((e) => e.card === card.id && e.settled)) {
    if (!bills.some((b) => b.id === paid.id && b.cents === paid.cents && b.due === paid.due))
      throw Error("Esta operação alteraria uma fatura paga. Desfaça a baixa primeiro.");
  }
  let used = 0;
  for (const b of bills) {
    const old = entries.find((e) => e.id === b.id);
    if (old?.settled) {
      next.push(old);
      continue;
    }
    used -= b.cents;
    next.push({
      id: b.id,
      card: card.id,
      date: b.due,
      due: b.due,
      cents: b.cents,
      category: "Fatura de cartão",
      title: `Fatura · ${card.name} · ${b.close.slice(0, 7)}`,
      account: card.account,
      settled: false,
    });
  }
  if (used > card.limit) throw Error("A compra ultrapassa o limite disponível.");
  return next;
}
