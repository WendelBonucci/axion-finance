import { type Entry, freezeOpenings, type Opening } from "./ledger";
import type { Card, Purchase } from "./planning";
export const defaults = {
  account: ["Mercado Pago", "Inter", "Nubank", "Carteira"],
  income: ["Salário", "Serviços", "Investimentos", "Outros"],
  expense: ["Moradia", "Transporte", "Alimentação", "Saúde", "Lazer", "Outros"],
};
export type Group = keyof typeof defaults;
export type Catalog = typeof defaults & {
  openings?: Opening[];
  cards?: Card[];
  purchases?: Purchase[];
  budgets?: { category: string; cents: number; month?: string }[];
};
export function field(e: Entry, g: Group) {
  return g === "account" ? e.account : (e.cents > 0 ? "income" : "expense") === g ? e.category : undefined;
}
export function catalogFor(entries: Entry[], saved: Catalog = defaults) {
  const result = { ...saved, openings: freezeOpenings(entries, saved.openings ?? []) };
  for (const g of Object.keys(defaults) as Group[]) {
    const names = new Set(saved[g]);
    for (const entry of entries) {
      const value = field(entry, g);
      if (value) names.add(value);
    }
    result[g] = [...names].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }
  return result;
}
export function revise(entries: Entry[], catalog: Catalog, g: Group, old: string, name: string) {
  if (
    old &&
    !name &&
    (g === "account"
      ? catalog.cards?.some((c) => c.account === old)
      : g === "expense" && (catalog.budgets?.some((b) => b.category === old) || catalog.purchases?.some((p) => p.category === old)))
  )
    throw Error("Em uso no planejamento.");
  const used = old && entries.some((e) => field(e, g) === old);
  const openings = catalog.openings ?? [];
  if (g === "account" && old && !name && openings.some((o) => o.account === old)) throw Error("Remova os saldos iniciais desta conta antes de excluí-la.");
  if (used && !name) throw Error("Em uso. Reclassifique os lançamentos antes de excluir.");
  if (name && catalog[g].some((n) => n !== old && n.localeCompare(name, "pt-BR", { sensitivity: "base" }) === 0)) throw Error("Esse nome já existe.");
  if (g === "account" && name.toLowerCase() === "sem conta") throw Error("Nome reservado para lançamentos sem conta.");
  const list = catalog[g].filter((n) => n !== old);
  if (name) list.push(name);
  const next = entries.map((e) => (old && field(e, g) === old ? { ...e, [g === "account" ? "account" : "category"]: name } : e));
  return {
    entries: next,
    catalog: catalogFor(next, {
      ...catalog,
      cards: catalog.cards?.map((c) => (g === "account" && c.account === old ? { ...c, account: name } : c)),
      budgets: catalog.budgets?.map((b) => (g === "expense" && b.category === old ? { ...b, category: name } : b)),
      purchases: catalog.purchases?.map((p) => (g === "expense" && p.category === old ? { ...p, category: name } : p)),
      [g]: list,
      openings: g === "account" && old ? openings.map((o) => (o.account === old ? { ...o, account: name } : o)) : openings,
    }),
  };
}
