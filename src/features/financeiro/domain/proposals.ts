import { type Catalog, catalogFor } from "./catalog";
import { type Entry, parseMoney } from "./ledger";

export type Proposal = { kind: "income" | "expense" | "payable"; title: string; amount: string; date: string; category: string; account: string };
export type Draft = Proposal & { id: string; bankRef?: string };
export function readLedger(raw: string) {
  const stored = JSON.parse(raw);
  const entries: Entry[] = Array.isArray(stored) ? stored : stored.entries;
  if (
    !Array.isArray(entries) ||
    !entries.every((e) => Number.isSafeInteger(e.cents) && [e.id, e.title, e.category, e.date].every((v) => typeof v === "string"))
  )
    throw Error();
  return { entries, catalog: catalogFor(entries, stored.catalog) };
}
function match(name: string, names: string[]) {
  const value = name.trim();
  return names.find((n) => n.localeCompare(value, "pt-BR", { sensitivity: "base" }) === 0) ?? value;
}
export function prepare(d: Draft, catalog: Catalog): Entry | null {
  const { kind, date, id } = d;
  const cents = parseMoney(d.amount);
  const title = d.title.trim();
  const category = match(d.category, kind === "income" ? catalog.income : catalog.expense);
  const account = match(d.account, catalog.account);
  if (!["income", "expense", "payable"].includes(kind) || !title || title.length > 100 || !category || category.length > 45 || account.length > 45 || !cents)
    return null;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date < "1900-01-01" ||
    date > "2999-12-31" ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    return null;
  return {
    id,
    ...(d.bankRef ? { bankRef: d.bankRef } : {}),
    title,
    category,
    date,
    cents: kind === "income" ? cents : -cents,
    ...(account && account.toLowerCase() !== "sem conta" ? { account } : {}),
    ...(kind === "payable" ? { due: date, settled: false } : {}),
  };
}
export function duplicate(a: Entry, b: Entry) {
  if (a.bankRef && b.bankRef && a.account === b.account) return a.bankRef === b.bankRef && Math.sign(a.cents) === Math.sign(b.cents);
  return (
    a.date === b.date &&
    a.cents === b.cents &&
    a.title.trim().localeCompare(b.title.trim(), "pt-BR", { sensitivity: "base" }) === 0 &&
    (!a.account || !b.account || a.account === b.account)
  );
}
