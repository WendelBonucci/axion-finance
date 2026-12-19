import { useState } from "react";
import s from "./Chat.module.css";
import { catalogFor } from "./financeiro/catalog";
import type { Entry } from "./financeiro/ledger";
import { type Draft, duplicate, prepare, readLedger } from "./financeiro/proposals";
import { useLanguage } from "./language";

type Props = {
  raw: string;
  drafts: Draft[];
  update: (items: Draft[]) => void;
  commit: (value: string) => Promise<boolean>;
  done: (message: string) => void;
  locked: boolean;
};
export default function ChatReview({ raw, drafts, update, commit, done, locked }: Props) {
  const { t: tr } = useLanguage();

  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const [accepted, accept] = useState("");
  let ledger: ReturnType<typeof readLedger>;
  try {
    ledger = readLedger(raw);
  } catch {
    return (
      <div className={s.review}>
        Não foi possível abrir o histórico.{" "}
        <button type="button" onClick={() => update([])}>
          Voltar
        </button>
      </div>
    );
  }
  const { entries, catalog } = ledger;
  const rows = drafts.map((d) => prepare(d, catalog));
  const duplicates = rows.map((r, i) => r && (entries.some((e) => duplicate(r, e)) || rows.slice(0, i).some((e) => e && duplicate(r, e))));
  const signature = JSON.stringify([rows, duplicates]);
  function edit(id: string, patch: Partial<Draft>) {
    update(drafts.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    accept("");
    warn("");
  }
  async function save() {
    if (locked || busy || rows.includes(null) || (duplicates.some(Boolean) && accepted !== signature)) return;
    const added = rows.filter((r): r is Entry => r !== null);
    const next = [...added, ...entries];
    const value = JSON.stringify({ entries: next, catalog: catalogFor(next, catalog) });
    if (new TextEncoder().encode(value).length > 900000) return warn("Limite de armazenamento atingido. Nenhum registro foi salvo.");
    setBusy(true);
    try {
      if (await commit(value)) done(added.length === 1 ? "Registro salvo." : `Registros salvos: ${added.length}.`);
      else warn("Não foi possível confirmar a gravação. Confira o histórico.");
    } catch {
      warn("Falha ao salvar. Confira o histórico antes de tentar de novo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={s.review}>
      <strong>
        {tr("Revisar registros")} ({rows.length})
      </strong>
      <small>{tr("Confira os dados. Contas a pagar ficam pendentes e não alteram o saldo.")}</small>
      <datalist id="ax-banks">
        {catalog.account.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {drafts.map((d, i) => (
        <fieldset key={d.id} disabled={busy}>
          <label>
            {tr("Tipo")}
            <select value={d.kind} onChange={(e) => edit(d.id, { kind: e.target.value as Draft["kind"] })}>
              <option value="income">{tr("Entrada")}</option>
              <option value="expense">{tr("Saída")}</option>
              <option value="payable">{tr("Conta a pagar")}</option>
            </select>
          </label>
          <label>
            {tr("Valor (R$)")}
            <input inputMode="decimal" value={d.amount} onChange={(e) => edit(d.id, { amount: e.target.value })} />
          </label>
          <label className={s.wide}>
            {tr("Descrição")}
            <input maxLength={100} value={d.title} onChange={(e) => edit(d.id, { title: e.target.value })} />
          </label>
          <label className={s.wide}>
            {d.kind === "payable" ? tr("Vencimento") : tr("Data")}
            <input type="date" min="1900-01-01" max="2999-12-31" value={d.date} onChange={(e) => edit(d.id, { date: e.target.value })} />
          </label>
          <label>
            {tr("Categoria")}
            <input maxLength={45} value={d.category} onChange={(e) => edit(d.id, { category: e.target.value })} />
          </label>
          <label>
            {tr("Banco")}
            <input list="ax-banks" placeholder="Sem conta" maxLength={45} value={d.account} onChange={(e) => edit(d.id, { account: e.target.value })} />
          </label>
          {!rows[i] && <small className={s.wide}>{tr("Confira descrição, valor positivo, data e categoria.")}</small>}
          {duplicates[i] && <strong className={s.wide}>{tr("Possível duplicata")}</strong>}
          <button type="button" onClick={() => update(drafts.filter((item) => item.id !== d.id))}>
            {tr("Remover")}
          </button>
        </fieldset>
      ))}
      {duplicates.some(Boolean) && (
        <label>
          <input type="checkbox" checked={accepted === signature} onChange={(e) => accept(e.target.checked ? signature : "")} />{" "}
          {tr("Manter possíveis duplicatas")}
        </label>
      )}
      {error && <small role="alert">{error}</small>}
      <footer>
        <button type="button" disabled={busy} onClick={() => update([])}>
          {tr("Cancelar")}
        </button>
        <button type="button" disabled={busy || locked || rows.includes(null) || (duplicates.some(Boolean) && accepted !== signature)} onClick={save}>
          {busy ? tr("Salvando…") : tr("Confirmar e salvar")}
        </button>
      </footer>
    </div>
  );
}
