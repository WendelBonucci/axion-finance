import { useState } from "react";
import { budgetRows, type Limit } from "../domain/budget";
import { parseMoney, period } from "../domain/ledger";
import type { Plan } from "./Tools";

export default function Budget({
  all,
  catalog,
  format,
  month,
  save,
  expanded = false,
}: { expanded?: boolean; month: number; save: (limits: Limit[]) => boolean } & Omit<Plan, "write">) {
  const [target, select] = useState(period(month));
  const [error, warn] = useState("");
  const limits = catalog.budgets ?? [];
  const rows = budgetRows(all, limits, target);
  const planned = rows.reduce((n, r) => n + r.cents, 0);
  const spent = rows.reduce((n, r) => n + r.spent, 0);
  const [scope, setScope] = useState("month");
  return (
    <details open={expanded}>
      <summary>Orçamento mensal por categoria</summary>
      <small>Despesas realizadas em todas as contas. O limite específico do mês tem prioridade sobre o recorrente.</small>
      <form
        className="ax-fields"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const category = String(data.get("category"));
          const cents = parseMoney(String(data.get("amount")));
          if (!cents || !catalog.expense.includes(category)) return warn("Escolha uma categoria e informe um limite positivo.");
          const key = scope === "month" ? target : undefined;
          const updated = limits.filter((b) => b.category !== category || b.month !== key);
          if (save([...updated, { category, cents, ...(key ? { month: key } : {}) }])) {
            warn("");
            const field = e.currentTarget.elements.namedItem("amount") as HTMLInputElement;
            field.value = "";
          }
        }}
      >
        <label>
          Mês
          <input
            type="month"
            value={target}
            min="1900-01"
            max="2999-12"
            required
            onChange={(e) => {
              if (e.target.value) select(e.target.value);
            }}
          />
        </label>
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
          <input name="amount" required inputMode="decimal" placeholder="0,00" />
        </label>
        <label>
          Aplicar a
          <select value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="month">Só este mês</option>
            <option value="all">Todos os meses</option>
          </select>
        </label>
        <button type="submit">Salvar limite</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {rows.length ? (
        <>
          <div className="ax-line">
            Planejado {format(planned)} · Gasto nas categorias planejadas {format(spent)}
            <b className={spent > planned ? "neg" : "pos"}>
              {spent > planned ? "Excedido" : "Restante"} {format(Math.abs(planned - spent))}
            </b>
          </div>
          {rows.map((r) => (
            <div key={r.category} className="ax-line ax-budget-row">
              <div>
                {r.category} · {r.month ? "Mensal" : "Recorrente"}
                <br />
                <small>
                  {format(r.spent)} de {format(r.cents)} · {r.percent}%
                </small>
              </div>
              <progress aria-label={r.category} max={r.cents} value={Math.min(r.cents, r.spent)} />
              <b className={r.left < 0 ? "neg" : "pos"}>
                {r.left < 0 ? "Excedeu" : "Restam"} {format(Math.abs(r.left))}
              </b>
              <button type="button" onClick={() => save(limits.filter((b) => b.category !== r.category || b.month !== r.month))}>
                {r.month ? "Remover do mês" : "Remover recorrência"}
              </button>
            </div>
          ))}
        </>
      ) : (
        <p>Nenhum limite definido para este mês.</p>
      )}
    </details>
  );
}
