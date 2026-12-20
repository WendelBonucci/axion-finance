import { accountLedger, type Entry, type Opening, period } from "@/features/financeiro/domain/ledger";
import { indexOfMonth } from "@/features/financeiro/domain/planning";
export type Row = { label: string; income: number; expense: number; balance: number; net: number };
export type Sheet = { name: string; rows: (string | number)[][] };
export function analyze(all: Entry[], openings: Opening[], account: string, from: number, to: number) {
  const { entries, offsets } = accountLedger(all, openings, account);
  const flows = new Map<number, { income: number; expense: number; delta: number }>();
  function at(m: number) {
    const r = flows.get(m) ?? { income: 0, expense: 0, delta: 0 };
    flows.set(m, r);
    return r;
  }
  const expenses: Entry[] = [];
  for (const e of entries) {
    const m = indexOfMonth(e.date);
    const row = at(m);
    row.delta += e.cents;
    if (e.transfer) continue;
    if (e.cents > 0) row.income += e.cents;
    else {
      row.expense -= e.cents;
      if (m >= from && m <= to) expenses.push(e);
    }
  }
  for (const o of offsets) at(indexOfMonth(o.date)).delta += o.cents;
  let balance = 0;
  for (const [m, f] of flows) if (m < from) balance += f.delta;
  const start = balance;
  const months: Row[] = [],
    years: Row[] = [];
  let income = 0,
    expense = 0;
  for (let m = from; m <= to; m++) {
    const f = at(m);
    balance += f.delta;
    income += f.income;
    expense += f.expense;
    months.push({ label: period(m).split("-").reverse().join("/"), income: f.income, expense: f.expense, net: f.income - f.expense, balance });
    const label = String(Math.floor(m / 12));
    if (years.at(-1)?.label !== label) years.push({ label, income: 0, expense: 0, net: 0, balance });
    const year = years[years.length - 1];
    year.income += f.income;
    year.expense += f.expense;
    year.net += f.income - f.expense;
    year.balance = balance;
  }
  return {
    start,
    balance,
    income,
    expense,
    net: income - expense,
    average: Math.round(expense / months.length),
    saving: income ? Math.round(((income - expense) * 10000) / income) / 100 : null,
    months,
    years,
    top: expenses.sort((a, b) => a.cents - b.cents).slice(0, 10),
  };
}
export type Analysis = ReturnType<typeof analyze>;
export function sheets(data: Analysis, range: string, account: string): Sheet[] {
  const table = (name: string, rows: Row[]) => ({
    name,
    rows: [
      ["Período", "Receitas (R$)", "Despesas (R$)", "Resultado (R$)", "Saldo final (R$)"],
      ...rows.map((r) => [r.label, r.income / 100, r.expense / 100, r.net / 100, r.balance / 100]),
    ],
  });
  return [
    {
      name: "Resumo",
      rows: [
        ["Indicador", "Valor"],
        ["Período", range],
        ["Conta", account],
        ["Saldo inicial (R$)", data.start / 100],
        ["Receitas (R$)", data.income / 100],
        ["Despesas (R$)", data.expense / 100],
        ["Resultado (R$)", data.net / 100],
        ["Saldo final (R$)", data.balance / 100],
        ["Economia (%)", data.saving ?? "N/D"],
        ["Média mensal de gastos (R$)", data.average / 100],
      ],
    },
    table("Mensal", data.months),
    table("Anual", data.years),
    {
      name: "Maiores despesas",
      rows: [
        ["Data", "Descrição", "Categoria", "Conta", "Valor (R$)"],
        ...data.top.map((e) => [e.date.split("-").reverse().join("/"), e.title, e.category, e.account || "Sem conta", -e.cents / 100]),
      ],
    },
  ];
}
