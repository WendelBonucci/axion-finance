import { useState } from "react";
import type { Catalog } from "@/features/financeiro/domain/catalog";
import { type Entry, parseMoney, period, totals } from "@/features/financeiro/domain/ledger";
import Budget from "./Budget";
import StatementImport from "./StatementImport";

export type Plan = { all: Entry[]; catalog: Catalog; write: (next: Entry[], catalog: Catalog) => void; format: (cents: number) => string };
export function Outlook({ all, catalog, format, month }: Omit<Plan, "write"> & { month: number }) {
  const booked = all.filter((e) => !e.due || e.settled);
  const current = totals(booked, month),
    prev = totals(booked, month - 1);
  const key = period(month);
  const pending = all.filter((e) => !e.settled && e.due && e.due.slice(0, 7) <= key).reduce((n, e) => n + e.cents, 0);
  const balance = current.balance + (catalog.openings ?? []).filter((o) => o.month <= key).reduce((n, o) => n + (o.delta ?? 0), 0);
  return (
    <section className="ax-box ax-columns">
      <div>
        <h3>Variação frente ao mês anterior</h3>
        <p>
          Receitas {format(current.revenue - prev.revenue)} · Despesas {format(current.expense - prev.expense)}
        </p>
      </div>
      <div>
        <h3>Saldo projetado até o fim do mês</h3>
        <strong>{format(balance + pending)}</strong>
        <small>Inclui pendências anteriores e do mês, inclusive faturas.</small>
      </div>
    </section>
  );
}

export function Tools({ all, catalog, write, format, month }: Plan & { month: number }) {
  const [message, tell] = useState("");
  const today = new Date().toLocaleDateString("sv-SE");
  function record(entries: Entry[], lists = catalog) {
    try {
      write(entries, lists);
      tell("Alterações enviadas para sincronização.");
      return true;
    } catch {
      tell("Não foi possível salvar. Confira os dados e o tamanho do histórico.");
      return false;
    }
  }
  return (
    <section className="ax-box">
      <details>
        <summary>Transferir entre contas</summary>
        <form
          className="ax-fields"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const get = (k: string) => String(data.get(k));
            const from = get("from"),
              to = get("to"),
              amount = parseMoney(get("value"));
            if (!amount || from === to) return tell("Escolha contas diferentes e um valor positivo.");
            const transfer = crypto.randomUUID();
            const base = { transfer, date: get("date"), category: "Transferência" };
            if (
              record([
                { ...base, id: `${transfer}a`, account: from, title: `Para ${to}`, cents: -amount },
                { ...base, id: `${transfer}b`, account: to, title: `De ${from}`, cents: amount },
                ...all,
              ])
            )
              e.currentTarget.reset();
          }}
        >
          {["from", "to"].map((k, i) => (
            <label key={k}>
              {i ? "Destino" : "Origem"}
              <select name={k} required defaultValue={catalog.account[i]}>
                {catalog.account.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Valor (R$)
            <input name="value" required inputMode="decimal" />
          </label>
          <label>
            Data
            <input type="date" required name="date" defaultValue={today} />
          </label>
          <button className="new" type="submit">
            Registrar transferência
          </button>
        </form>
      </details>
      <Budget key={month} all={all} catalog={catalog} format={format} month={month} save={(budgets) => record(all, { ...catalog, budgets })} />
      <StatementImport all={all} catalog={catalog} format={format} save={(items) => record([...items, ...all])} />
      <output>{message}</output>
    </section>
  );
}
