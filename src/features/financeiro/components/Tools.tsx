import { useState } from "react";
import type { Catalog } from "@/features/financeiro/domain/catalog";
import { extract } from "@/features/financeiro/domain/import";
import { type Entry, parseMoney, period, totals } from "@/features/financeiro/domain/ledger";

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
  const [batch, set] = useState<Entry[]>([]);
  const [skip, exclude] = useState<string[]>([]);
  const budgets = catalog.budgets ?? [];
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
      <details>
        <summary>Limites mensais por categoria · todas as contas</summary>
        <form
          className="ax-fields"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const category = String(data.get("category"));
            const cents = parseMoney(String(data.get("amount")));
            if (!cents) return tell("Informe um limite positivo.");
            record(all, { ...catalog, budgets: [...budgets.filter((b) => b.category !== category), { category, cents }] });
          }}
        >
          <label>
            Categoria
            <select name="category" required>
              {catalog.expense
                .filter((a) => a !== "Transferência")
                .map((a) => (
                  <option key={a}>{a}</option>
                ))}
            </select>
          </label>
          <label>
            Limite (R$)
            <input required name="amount" inputMode="decimal" />
          </label>
          <button className="new" type="submit">
            Definir limite
          </button>
        </form>
        {budgets.map((b) => {
          const spent =
            0 -
            all
              .filter((e) => !e.transfer && (!e.due || e.settled) && e.cents < 0 && e.category === b.category && e.date.startsWith(period(month)))
              .reduce((n, e) => n + e.cents, 0);
          return (
            <div key={b.category} className="ax-line">
              <span className={spent > b.cents ? "neg" : ""}>
                {period(month)} · {b.category} · {format(spent)} / {format(b.cents)}
              </span>
              <progress max={b.cents} value={spent} />
              <button type="button" onClick={() => record(all, { ...catalog, budgets: budgets.filter((v) => v !== b) })}>
                Remover
              </button>
            </div>
          );
        })}
      </details>
      <details>
        <summary>Importar extrato OFX ou CSV</summary>
        <small>CSV em UTF-8 com colunas Data;Descrição;Valor. Use valores negativos para saídas. Possíveis duplicatas começam desmarcadas.</small>
        <form
          className="ax-fields"
          onSubmit={async (e) => {
            e.preventDefault();
            set([]);
            tell("");
            const data = new FormData(e.currentTarget);
            const file = data.get("file") as File;
            try {
              if (file.size > 2000000) throw Error("Limite de 2 MB.");
              const rows = extract(await file.text(), String(data.get("bank")));
              const signature = (r: Entry) => JSON.stringify([r.date, r.title, r.account, r.cents]);
              const seen = new Set(all.map(signature));
              exclude(
                rows
                  .filter((r) => {
                    const key = signature(r);
                    if (seen.has(key)) return true;
                    seen.add(key);
                    return false;
                  })
                  .map((r) => r.id),
              );
              set(rows);
            } catch (err) {
              tell(err instanceof Error ? err.message : "Arquivo inválido.");
            }
          }}
        >
          <label>
            Conta
            <select required name="bank">
              {catalog.account.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            Arquivo
            <input type="file" required name="file" accept=".csv,.ofx" />
          </label>
          <button type="submit">Conferir extrato</button>
        </form>
        {!!batch.length && (
          <>
            <div className="ax-scroll">
              {batch.map((r) => (
                <label key={r.id} className="ax-line">
                  <input
                    type="checkbox"
                    checked={!skip.includes(r.id)}
                    onChange={(e) => exclude(e.target.checked ? skip.filter((id) => id !== r.id) : [...skip, r.id])}
                  />
                  {r.account} · {r.date} · {r.title} · {format(r.cents)}
                </label>
              ))}
            </div>
            <div className="ax-line">
              <button
                className="new"
                type="button"
                disabled={skip.length === batch.length}
                onClick={() => {
                  if (record([...batch.filter((r) => !skip.includes(r.id)), ...all])) set([]);
                }}
              >
                Importar {batch.length - skip.length}
              </button>
              <button type="button" onClick={() => set([])}>
                Cancelar
              </button>
            </div>
          </>
        )}
      </details>
      <output>{message}</output>
    </section>
  );
}
