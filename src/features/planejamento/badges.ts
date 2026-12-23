import { type EventItem, key } from "../agenda/model";
import type { Catalog } from "../financeiro/domain/catalog";
import type { Entry } from "../financeiro/domain/ledger";
import { realized } from "../financeiro/domain/ledger";

import { type Goal, progress } from "../objetivos/model";
import type { Task } from "../tarefas/model";

export function badgesFor(store: { keys: () => string[]; getItem: (key: string) => string | null }, l: { all: Entry[]; catalog: Catalog }) {
  let tasks = 0,
    goals = 0,
    events = 0;

  for (const k of store.keys())
    if (/^vt-board-\d+(-extra-.+)?$/.test(k)) tasks += JSON.parse(store.getItem(k) || "[]").filter((t: Task) => t.status === 2).length;
  goals = JSON.parse(store.getItem("ax-goals") || "[]").filter((g: Goal) => progress(g).left === 0).length;
  events = JSON.parse(store.getItem(key) || "[]").filter((e: EventItem) => e.done).length;

  const entries = realized(l.all).filter((e) => !e.transfer);
  const days = new Set(entries.map((e) => e.date)).size;
  return [
    ["Primeiro passo", "Registre uma movimentação", entries.length, 1, "/financeiro"],
    ["Ritmo financeiro", "Registre movimentações em sete dias diferentes", days, 7, "/financeiro"],
    ["Dentro do prazo", "Pague cinco contas até o vencimento", entries.filter((e) => e.cents < 0 && e.due && e.date <= e.due).length, 5, "/contas"],
    ["Plano em prática", "Defina limites para três categorias", new Set(l.catalog.budgets?.map((b) => b.category)).size, 3, "/orcamento"],
    ["Meta alcançada", "Complete um objetivo", goals, 1, "/objetivos"],
    ["Foco", "Conclua dez atividades", tasks, 10, "/tarefas"],
    ["Agenda em dia", "Conclua cinco compromissos ou lembretes", events, 5, "/agenda"],
  ] as const;
}
