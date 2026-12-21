import { accountLedger, dailyBalances } from "./ledger";
import { readLedger } from "./proposals";

export type Lookup = {
  from: string;
  to: string;
  account: string;
  category: string;
  search: string;
  kind: "all" | "income" | "expense" | "payable" | "receivable" | "balance" | "transfer";
  largest: boolean;
  totalOnly?: boolean;
};
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const dateKey = (date: Date) => date.toISOString().slice(0, 10);
const display = (s: string) => s.split("-").reverse().join("/");
function valid(s: string) {
  return /^(19|2\d)\d\d-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && dateKey(new Date(s)) === s;
}

export function simpleLookup(message: string, today = new Date().toLocaleDateString("sv-SE")): Lookup | null {
  const q = normalize(message).replace(/[?!.]+$/, "");
  if (q.length > 180 || /[\n;$]/.test(q)) return null;
  const match = q.match(/(?:^|\s)(\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}-\d\d-\d\d|hoje|ontem|anteontem|este mes|nesse mes|mes passado|today|yesterday|hoy|ayer)$/);
  if (!match) return null;
  const words = q.slice(0, match.index).trim();
  if (
    !/\b(lancamentos?|movimentac(?:ao|oes)|transacoes|extrato|gastos?|gastei|despesas?|entradas?|saidas?|receitas?|recebi|saldo|transactions|movimientos)\b/.test(
      words,
    )
  )
    return null;
  if (
    words
      .replace(
        /\b(gostaria|saber|todos|todas|me|meu|minhas|meus|minha|qual|quais|o|os|as|que|foi|foram|era|fiz|eu|tive|no|na|do|de|da|em|dia|mostre|mostrar|liste|listar|ver|quero|quanto|total|por favor|lancamentos?|movimentac(?:ao|oes)|transacoes|extrato|gastos?|gastei|despesas?|entradas?|saidas?|receitas?|recebi|saldo|transactions|movimientos|on|my|mis|del|el)\b/g,
        "",
      )
      .trim()
  )
    return null;
  let from = today,
    to = today;
  const value = match[1];
  if (value.includes("mes")) {
    const month = new Date(`${today.slice(0, 7)}-01`);
    if (value === "mes passado") month.setUTCMonth(month.getUTCMonth() - 1);
    from = dateKey(month);
    month.setUTCMonth(month.getUTCMonth() + 1, 0);
    to = dateKey(month);
  } else if (/^\d/.test(value)) {
    const parts = value.split(/[/-]/);
    from = to =
      parts[0].length === 4
        ? value
        : parts
            .reverse()
            .map((n) => n.padStart(2, "0"))
            .join("-");
  } else if (!["hoje", "today", "hoy"].includes(value)) {
    from = to = dateKey(new Date(Date.parse(today) - (value === "anteontem" ? 2 : 1) * 86400000));
  }
  const expense = /\b(gastos?|gastei|despesas?|saidas?)\b/.test(words);
  const income = /\b(receitas?|recebi|entradas?)\b/.test(words);
  return {
    from,
    to,
    kind: words.includes("saldo") ? "balance" : expense === income ? "all" : expense ? "expense" : "income",
    account: "",
    category: "",
    search: "",
    largest: false,
  };
}

export function lookup(raw: string, query: Lookup, language: string) {
  const t = (pt: string, en: string, es: string) => (language === "en" ? en : language === "es" ? es : pt);
  const error = (summary: string) => ({ summary, lines: [] as string[] });
  const { from, to, kind, category, search, account, largest } = query;
  if ((from && !valid(from)) || (to && !valid(to)) || (from && to && from > to))
    return error(t("Confira a data ou o intervalo. Use DD/MM/AAAA.", "Check the dates. Use DD/MM/YYYY.", "Revisa las fechas. Usa DD/MM/AAAA."));
  const { entries, catalog } = readLedger(raw);
  const bank = account ? [...catalog.account, "Sem conta"].find((a) => normalize(a) === normalize(account)) : "";
  if (account && !bank)
    return error(t("Não encontrei essa conta. Qual é o nome cadastrado?", "What is the registered account name?", "¿Qué nombre tiene la cuenta registrada?"));
  const ledger = accountLedger(entries, catalog.openings ?? [], bank || "");
  const cash = new Intl.NumberFormat(language, { style: "currency", currency: "BRL" });
  const money = (n: number) => cash.format(n / 100);
  const end = to || new Date().toLocaleDateString("sv-SE");
  const range = from && from === to ? display(from) : [from ? display(from) : "…", to ? display(to) : "…"].join(" – ");
  const header = [from || to ? range : t("Todas as datas", "All dates", "Todas las fechas"), bank, category, search].filter(Boolean).join(" · ");
  function closing() {
    const balance = dailyBalances(ledger.entries, ledger.offsets, [end]).get(end)?.[4] ?? 0;
    return `${t("Saldo em", "Balance on", "Saldo al")} ${display(end)} · ${money(balance)}`;
  }
  if (kind === "balance" && query.totalOnly) {
    const value = dailyBalances(ledger.entries, ledger.offsets, [end]).get(end)?.[4] ?? 0;
    return { summary: t("Seu saldo é ", "Your balance is ", "Tu saldo es ") + money(value), lines: [] };
  }
  if (kind === "balance") return { summary: [bank, closing()].filter(Boolean).join("\n"), lines: [] };
  const pending = kind === "payable" || kind === "receivable";
  const source = pending ? entries.filter((e) => e.due && !e.settled && (!bank || (e.account || "Sem conta") === bank)) : ledger.entries;
  const date = (e: (typeof entries)[number]) => (pending && e.due ? e.due : e.date);
  const rows = source
    .filter((e) => {
      if ((from && date(e) < from) || (to && date(e) > to)) return false;
      if (category && normalize(e.category) !== normalize(category)) return false;
      if (search && !normalize(e.title).includes(normalize(search)) && normalize(e.category) !== normalize(search)) return false;
      if (kind === "transfer") return !!e.transfer;
      if (kind === "all") return true;
      return !e.transfer && (kind === "income" || kind === "receivable" ? e.cents > 0 : e.cents < 0);
    })
    .sort((a, b) => (largest ? Math.abs(b.cents) - Math.abs(a.cents) : date(b).localeCompare(date(a))));
  if (query.totalOnly && !largest && kind !== "all" && kind !== "transfer") {
    if (!rows.length)
      return error(t("Não encontrei lançamentos para essa consulta.", "No matching transactions.", "No encontré movimientos para esa consulta."));
    const amount = money(Math.abs(rows.reduce((sum, e) => sum + e.cents, 0)));
    const verb = {
      expense: t("Você gastou", "You spent", "Gastaste"),
      income: t("Você recebeu", "You received", "Recibiste"),
      payable: t("Você tem a pagar", "You owe", "Tienes por pagar"),
      receivable: t("Você tem a receber", "You are due", "Tienes por cobrar"),
    }[kind];
    return { summary: `${verb} ${amount}`, lines: [] };
  }
  const labels = {
    all: t("Movimentações", "Transactions", "Movimientos"),
    expense: t("Despesas", "Expenses", "Gastos"),
    income: t("Receitas", "Income", "Ingresos"),
    payable: t("A pagar", "Payable", "Por pagar"),
    receivable: t("A receber", "Receivable", "Por cobrar"),
    transfer: t("Transferências", "Transfers", "Transferencias"),
  };
  const summary = [header, `${labels[kind]} · ${rows.length}`];
  if (rows.length) {
    let income = 0,
      expense = 0,
      net = 0;
    for (const row of rows) {
      net += row.cents;
      if (row.transfer) continue;
      if (row.cents > 0) income += row.cents;
      else expense -= row.cents;
    }
    if (kind === "all") summary.push(`${t("Entradas", "Income", "Entradas")} ${money(income)} · ${t("Saídas", "Expenses", "Salidas")} ${money(expense)}`);
    summary.push(
      (kind === "all" || kind === "transfer" ? t("Variação líquida", "Net change", "Variación neta") : "Total") +
        " " +
        money(kind === "all" || kind === "transfer" ? net : Math.abs(net)),
    );
    if (language === "pt-BR" && kind !== "all" && kind !== "transfer") {
      const verb = { expense: "Você gastou", income: "Você recebeu", payable: "Você tem a pagar", receivable: "Você tem a receber" }[kind];
      const noun = pending ? "conta" : "movimentação";
      const plural = pending ? "contas" : "movimentações";
      summary.splice(0, summary.length, `${verb} ${money(Math.abs(net))} em ${rows.length} ${rows.length === 1 ? noun : plural}.`, header);
    }
  } else summary.push(t("Não encontrei registros com esses filtros.", "No matching records.", "No encontré registros con esos filtros."));
  if (kind === "all" && to && !search && !category) summary.push(closing());
  if (language === "pt-BR" && largest && rows.length) {
    const first = rows[0];
    summary.unshift(`O maior valor foi ${money(Math.abs(first.cents))} em “${first.title}”, no dia ${display(date(first))}.`);
  }
  const lines = rows.map((e) =>
    [from === to && from ? "" : display(date(e)), e.title, (e.cents > 0 ? "+" : "") + money(e.cents), e.category, e.account].filter(Boolean).join(" · "),
  );
  return { summary: summary.join("\n"), lines };
}
