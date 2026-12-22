import { useState } from "react";
import type { z } from "zod";
import { parseMoney } from "../financeiro/domain/ledger";
import { nextDue, type Subscription, type wealth } from "./model";
import { br, money, Remove } from "./shared";

type Asset = z.infer<typeof wealth>;
type Item = Asset | Subscription;
type Props = { busy: boolean; error: string } & (
  | { kind: "wealth"; items: Asset[]; save: (rows: Asset[]) => Promise<boolean> }
  | { kind: "plans"; items: Subscription[]; save: (rows: Subscription[]) => Promise<boolean> }
);
export default function Registry(props: Props) {
  const [editing, edit] = useState("");
  const [error, warn] = useState("");
  const today = new Date().toLocaleDateString("sv-SE");
  const selected = props.items.find((r) => r.id === editing);
  const plans = props.kind === "plans";
  async function update(row: Item, remove = false) {
    let ok = false;
    if (props.kind === "plans" && "first" in row) ok = await props.save([...props.items.filter((r) => r.id !== row.id), ...(remove ? [] : [row])]);
    if (props.kind === "wealth" && "kind" in row) ok = await props.save([...props.items.filter((r) => r.id !== row.id), ...(remove ? [] : [row])]);
    if (ok && (!remove || editing === row.id)) {
      edit("");
      warn("");
    }
    return ok;
  }
  return (
    <>
      <section className="ax-box">
        <h2>{selected ? "Editar" : plans ? "Nova assinatura" : "Adicionar ao patrimônio"}</h2>
        <form
          className="ax-fields"
          key={editing}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            const name = String(data.get("name")).trim(),
              cents = parseMoney(String(data.get("value")));
            if (!name || !cents) return warn("Informe o nome e um valor positivo.");
            const base = { id: selected?.id ?? crypto.randomUUID(), name, cents };
            const ok = await update(
              plans
                ? {
                    ...base,
                    first: String(data.get("first")),
                    cycle: Number(data.get("cycle")) === 12 ? 12 : 1,
                    active: selected && "active" in selected ? selected.active : true,
                  }
                : { ...base, kind: data.get("kind") as Asset["kind"] },
            );
            if (ok) form.reset();
          }}
        >
          <label>
            Nome
            <input name="name" required maxLength={90} placeholder={plans ? "Ex. Academia" : "Ex. Tesouro Direto"} defaultValue={selected?.name} />
          </label>
          <label>
            Valor (R$)
            <input
              name="value"
              required
              inputMode="decimal"
              placeholder="0,00"
              defaultValue={selected ? (selected.cents / 100).toFixed(2).replace(".", ",") : ""}
            />
          </label>
          {plans ? (
            <>
              <label>
                Primeira cobrança
                <input
                  type="date"
                  name="first"
                  min="1900-01-01"
                  max="2999-12-31"
                  required
                  defaultValue={selected && "first" in selected ? selected.first : today}
                />
              </label>
              <label>
                Frequência
                <select name="cycle" defaultValue={selected && "cycle" in selected ? selected.cycle : 1}>
                  <option value="1">Mensal</option>
                  <option value="12">Anual</option>
                </select>
              </label>
            </>
          ) : (
            <label>
              Tipo
              <select name="kind" defaultValue={selected && "kind" in selected ? selected.kind : "Investimento"}>
                {["Investimento", "Reserva", "Bem", "Dívida"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" disabled={props.busy}>
            {selected ? "Salvar alterações" : "Adicionar"}
          </button>
          {selected && (
            <button type="button" onClick={() => edit("")}>
              Cancelar
            </button>
          )}
        </form>
        {(props.error || error) && <p role="alert">{props.error || error}</p>}
      </section>
      <section className="ax-box">
        <h2>{plans ? "Serviços cadastrados" : "Composição do patrimônio"}</h2>
        {!props.items.length && <p>Use o formulário acima para começar.</p>}
        {props.items.map((row) => (
          <div className="ax-line" key={row.id}>
            <span>
              {row.name}
              <small>
                {"kind" in row ? row.kind : `${row.cycle === 1 ? "Mensal" : "Anual"} · ${row.active ? `Próxima em ${br(nextDue(row, today))}` : "Pausada"}`}
              </small>
            </span>
            <b className={"kind" in row && row.kind === "Dívida" ? "neg" : ""}>{money(row.cents)}</b>
            {"active" in row && (
              <button type="button" disabled={props.busy || !!editing} onClick={() => update({ ...row, active: !row.active })}>
                {row.active ? "Pausar" : "Retomar"}
              </button>
            )}
            <button
              type="button"
              disabled={props.busy}
              onClick={() => {
                edit(row.id);
                warn("");
              }}
            >
              Editar
            </button>
            <Remove name={row.name} remove={() => update(row, true)} />
          </div>
        ))}
      </section>
    </>
  );
}
