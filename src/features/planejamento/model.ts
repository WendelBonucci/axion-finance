import { z } from "zod";

const base = z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(90) });
const amount = base.extend({ cents: z.number().int().positive() });
export const wealth = amount.extend({ kind: z.enum(["Investimento", "Reserva", "Bem", "Dívida"]) });
export const subscription = amount.extend({ first: z.iso.date(), cycle: z.union([z.literal(1), z.literal(12)]), active: z.boolean() });
export const note = base.extend({
  created: z.string().optional(),
  formatted: z.boolean().optional(),
  body: z.string().max(5000),
  pinned: z.boolean(),
  updated: z.string(),
});
export type Subscription = z.infer<typeof subscription>;
export function billingDate(item: Subscription, month: string) {
  if (!item.active || month < item.first.slice(0, 7) || (item.cycle === 12 && month.slice(5) !== item.first.slice(5, 7))) return "";
  const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
  return `${month}-${String(Math.min(last, Number(item.first.slice(-2)))).padStart(2, "0")}`;
}
export function nextDue(item: Subscription, today: string) {
  if (!item.active) return "";
  if (item.first >= today) return item.first;
  for (let i = 0; i <= 12; i++) {
    const month = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + i, 1)).toISOString().slice(0, 7);
    const value = billingDate(item, month);
    if (value >= today) return value;
  }
  return "";
}
export function netWorth(items: z.infer<typeof wealth>[], balance: number) {
  const assets = items.filter((i) => i.kind !== "Dívida").reduce((n, i) => n + i.cents, 0);
  const debts = items.filter((i) => i.kind === "Dívida").reduce((n, i) => n + i.cents, 0);
  return { assets, debts, net: assets + balance - debts };
}
export function toggleLine(body: string, index: number) {
  return body
    .split("\n")
    .map((s, i) => (i === index ? s.replace(/^\[([ x])\] /i, (_, x) => (x === " " ? "[x] " : "[ ] ")) : s))
    .join("\n");
}
