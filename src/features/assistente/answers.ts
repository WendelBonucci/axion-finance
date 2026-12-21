import { dayKey, type EventItem, key } from "../agenda/model";
import { budgetRows } from "../financeiro/domain/budget";
import { accountLedger, period } from "../financeiro/domain/ledger";
import { lookup, normalize } from "../financeiro/domain/lookup";
import { indexOfMonth } from "../financeiro/domain/planning";
import { readLedger } from "../financeiro/domain/proposals";
import { type Goal, progress as goalProgress } from "../objetivos/model";
import { type Task, progress as taskProgress } from "../tarefas/model";
import type { Question } from "./context";

type Source = { keys: () => string[]; getItem: (key: string) => string | null };
export function answer(raw: string, q: Question, store: Source, language: string, today = dayKey(new Date())) {
  const t = (pt: string, en: string, es: string) => (language === "en" ? en : language === "es" ? es : pt);
  const cash = new Intl.NumberFormat(language, { style: "currency", currency: "BRL" });
  const money = (n: number) => cash.format(n / 100);
  const display = (s: string) => s.split("-").reverse().join("/");
  const result = (summary: string, lines: string[] = []) => ({ summary, lines });
  const empty = () => result(t("Não encontrei registros com esses filtros.", "No matching records.", "No encontré registros con esos filtros."));
  const { from, to, kind } = q;
  const valid = (d: string) => !d || (/^(19|2\d)\d\d-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d);
  if (!valid(from) || !valid(to) || (from && to && from > to)) return result(t("Confira as datas do período.", "Check your dates.", "Revisa las fechas."));
  const matches = (v: string) => normalize(v).includes(normalize(q.search));
  const inRange = (d: string) => (!from || d >= from) && (!to || d <= to);
  const status = (done: boolean) => q.status === "all" || done === (q.status === "done");
  const scope = [from && display(from), to !== from && to && display(to)].filter(Boolean).join(" – ");
  if (kind === "agenda" || kind === "tasks") {
    const items: { date: string; text: string }[] = [];
    if (kind === "agenda") {
      const events: EventItem[] = JSON.parse(store.getItem(key) || "[]");
      for (const e of events) {
        const d = new Date(e.starts);
        if ((["meeting", "reminder"].includes(q.category) && e.kind !== q.category) || !inRange(dayKey(d)) || !status(e.done) || !matches(e.title)) continue;
        items.push({
          date: e.starts,
          text: [d.toLocaleString(language, { dateStyle: "short", timeStyle: "short" }), e.title, e.done ? "✓" : ""].filter(Boolean).join(" · "),
        });
      }
    } else {
      for (const k of store.keys()) {
        const m = /^vt-board-(\d+)(?:-extra-(.+))?$/.exec(k);
        if (!m) continue;
        const tasks: Task[] = JSON.parse(store.getItem(k) || "[]");
        for (const task of tasks) {
          const date = `${period(+m[1])}-${String(task.day).padStart(2, "0")}`;
          const percent = taskProgress(task);
          if (!inRange(date) || !status(percent === 100) || !matches(task.title) || (q.category && normalize(task.category || "") !== normalize(q.category)))
            continue;
          items.push({ date, text: [display(date), task.title, m[2], `${percent}%`].filter(Boolean).join(" · ") });
        }
      }
    }
    const title = kind === "agenda" ? t("Agenda", "Calendar", "Agenda") : t("Tarefas", "Tasks", "Tareas");
    return items.length
      ? result(
          [
            language === "pt-BR"
              ? `Encontrei ${items.length} ${kind === "agenda" ? (items.length === 1 ? "evento" : "eventos") : items.length === 1 ? "tarefa" : "tarefas"}.`
              : `${title} · ${items.length}`,
            scope,
          ]
            .filter(Boolean)
            .join(" · "),
          items.sort((a, b) => a.date.localeCompare(b.date)).map((i) => i.text),
        )
      : empty();
  }
  if (kind === "goals") {
    const goals: Goal[] = JSON.parse(store.getItem("ax-goals") || "[]");
    const lines = goals
      .filter((g) => matches(g.name))
      .map((g) => {
        const p = goalProgress(g);
        return [g.name, `${p.percent}%`, `${money(p.saved)} / ${money(g.target)}`, p.left ? t("Faltam ", "Remaining ", "Faltan ") + money(p.left) : "✓"].join(
          " · ",
        );
      });
    return lines.length ? result(t("Seu progresso nas metas", "Your goal progress", "Progreso de tus metas"), lines) : empty();
  }
  const { entries, catalog } = readLedger(raw);
  if (kind === "cards") {
    const cards = (catalog.cards ?? []).filter(
      (c) =>
        matches([c.name, c.issuer, c.account].join(" ")) && (!q.account || normalize([c.name, c.issuer, c.account].join(" ")).includes(normalize(q.account))),
    );
    return cards.length
      ? result(
          t("Seus cartões", "Your cards", "Tus tarjetas"),
          cards.map((c) => {
            const open = entries.filter((e) => e.card === c.id && e.due && !e.settled);
            const available = c.limit + open.reduce((n, e) => n + e.cents, 0);
            const invoices = open.filter((e) => inRange(e.due || "")).sort((a, b) => String(a.due).localeCompare(String(b.due)));
            return [
              c.name,
              t("Disponível ", "Available ", "Disponible ") + money(available),
              ...invoices.map((e) => `${display(e.due || "")} · ${money(-e.cents)}`),
            ].join("\n");
          }),
        )
      : empty();
  }
  const month = (from || to || today).slice(0, 7);
  if (kind === "budget") {
    if (q.account || (from && to && from.slice(0, 7) !== to.slice(0, 7)))
      return result(
        t(
          "O orçamento reúne todas as contas. Qual mês você quer consultar?",
          "Budgets cover all accounts. Which month?",
          "El presupuesto incluye todas las cuentas. ¿Qué mes?",
        ),
      );
    const rows = budgetRows(entries, catalog.budgets ?? [], month).filter(
      (b) => matches(b.category) && (!q.category || normalize(b.category) === normalize(q.category)),
    );
    return rows.length
      ? result(
          t("Orçamento de ", "Budget for ", "Presupuesto de ") + display(month),
          rows.map((b) =>
            [
              b.category,
              `${money(b.spent)} / ${money(b.cents)}`,
              b.left < 0 ? t("Excedeu ", "Over by ", "Exceso ") + money(-b.left) : t("Restam ", "Remaining ", "Quedan ") + money(b.left),
            ].join(" · "),
          ),
        )
      : empty();
  }
  if (kind !== "compare" && kind !== "ranking" && kind !== "savings") return lookup(raw, { ...q, kind }, language);
  const bank = q.account ? [...catalog.account, "Sem conta"].find((a) => normalize(a) === normalize(q.account)) : "";
  if (q.account && !bank) return empty();
  const rows = accountLedger(entries, [], bank || "").entries.filter(
    (e) => !e.transfer && (!q.category || normalize(e.category) === normalize(q.category)) && (matches(e.title) || matches(e.category)),
  );
  if (kind === "compare") {
    const prev = period(indexOfMonth(month) - 1);
    const expense = (m: string) => rows.reduce((n, e) => (e.cents < 0 && e.date.startsWith(m) ? n - e.cents : n), 0);
    const a = expense(month),
      b = expense(prev);
    if (!a && !b) return empty();
    return result(
      [
        `${display(month)} · ${money(a)}`,
        `${display(prev)} · ${money(b)}`,
        a === b
          ? t("Mesmo gasto", "Same spending", "Mismo gasto")
          : money(Math.abs(a - b)) + (a > b ? t(" a mais", " more", " más") : t(" a menos", " less", " menos")),
      ].join("\n"),
    );
  }
  const selected = rows.filter((e) => inRange(e.date));
  if (!selected.length) return empty();
  const range = scope || t("Todas as datas", "All dates", "Todas las fechas");
  if (kind === "savings") {
    const net = selected.reduce((n, e) => n + e.cents, 0);
    return result([range, `${t("Receitas menos despesas", "Income minus expenses", "Ingresos menos gastos")} · ${money(net)}`].join("\n"));
  }
  const totals = new Map<string, number>();
  for (const e of selected) if (e.cents < 0) totals.set(e.category, (totals.get(e.category) ?? 0) - e.cents);
  const ordered = [...totals].sort((a, b) => b[1] - a[1]);
  return ordered.length
    ? result(
        `${t("Seus maiores gastos por categoria", "Top spending categories", "Gastos por categoría")} · ${range}`,
        ordered.map(([c, n]) => `${c} · ${money(n)}`),
      )
    : empty();
}
