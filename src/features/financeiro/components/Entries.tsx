import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import CalendarField from "@/components/ui/CalendarField";
import ConfirmAction from "@/components/ui/ConfirmAction";
import { convert, currencies, dateLabel } from "@/features/configuracoes/profile";
import { useProfile } from "@/features/configuracoes/useProfile";
import type { Catalog } from "@/features/financeiro/domain/catalog";
import { type Entry, parseMoney } from "@/features/financeiro/domain/ledger";
import { useLanguage } from "@/i18n/language";
import { AccountSelect, Bank } from "./Bank";
import Receipt from "./Receipt";
export function Editor({ entry, save, close, options }: { entry: Entry; save: (e: Entry, remove?: boolean) => void; close: () => void; options: Catalog }) {
  const { t: tr } = useLanguage();

  const { profile } = useProfile();
  const [currency, selectCurrency] = useState(entry.foreign?.currency ?? (entry.id ? "BRL" : profile.currency));
  const [receipt, attach] = useState(entry.receipt ?? "");
  const [busy, wait] = useState(false);
  const [income, chooseType] = useState(entry.cents >= 0);
  const categories = income ? options.income : options.expense;
  const [category, selectCategory] = useState<string | null>(entry.category);
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={tr("Lançamento")} className="vt-editor entry-editor">
      <form
        className="entry-form"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const get = (key: string) => String(data.get(key)).trim();
          const original = parseMoney(get("amount"));
          const foreign = currency === "BRL" ? null : { currency, cents: original, rate: get("rate") };
          const cents = foreign ? convert(original, foreign.rate) : original;
          if (foreign && !cents) return setError("Confira o valor e a cotação em reais. Use até seis casas decimais.");
          if (!cents || !get("title") || !(category ?? get("category"))) return setError("Preencha os campos e informe um valor entre 0,01 e 999.999.999,99.");
          if (busy) return;
          const total = Number(data.get("months") || 1);
          if (
            total > 1 &&
            (get("date") > new Date().toLocaleDateString("sv-SE") || Number(get("date").slice(0, 4)) * 12 + Number(get("date").slice(5, 7)) + total - 1 > 36000)
          )
            return setError("Confira a data inicial. Para lançamentos futuros, use Contas a pagar.");
          save({
            ...(receipt ? { receipt } : {}),
            ...(entry.monthly ? (data.has("continue") ? { monthly: entry.monthly } : {}) : total > 1 ? { monthly: { total, posted: 1 } } : {}),
            ...(foreign ? { foreign } : {}),
            id: entry.id || crypto.randomUUID(),
            ...(entry.bankRef ? { bankRef: entry.bankRef } : {}),
            title: get("title"),
            category: category ?? get("category"),
            account: get("account") || undefined,
            date: get("date"),
            cents: income ? cents : -cents,
          });
        }}
      >
        <div className="vd-between">
          <h2>
            {entry.id ? tr("Editar") : tr("Novo")} {tr("lançamento")}
          </h2>
          <button type="button" aria-label={tr("Fechar")} onClick={close}>
            <X />
          </button>
        </div>
        <fieldset className="entry-types" aria-label={tr("Tipo")}>
          {[true, false].map((positive) => (
            <button
              type="button"
              key={String(positive)}
              aria-pressed={income === positive}
              disabled={!!entry.due && positive !== income}
              onClick={() => {
                if (income === positive) return;
                chooseType(positive);
                selectCategory(positive === entry.cents >= 0 ? entry.category : "");
                setError("");
              }}
            >
              {positive ? <ArrowDownLeft /> : <ArrowUpRight />}
              {positive ? tr("Receitas") : tr("Despesas")}
            </button>
          ))}
        </fieldset>
        <label>
          {tr("Descrição")}
          <input autoComplete="off" name="title" maxLength={100} required defaultValue={entry.title} />
        </label>
        <div className="entry-grid">
          <label>
            {tr("Valor")} ({currency})
            <input
              name="amount"
              inputMode="decimal"
              required
              placeholder="0,00"
              defaultValue={entry.cents ? ((entry.foreign?.cents ?? Math.abs(entry.cents)) / 100).toFixed(2).replace(".", ",") : ""}
            />
          </label>
          <CalendarField initial={entry.date} />
          <label>
            Moeda
            <select value={currency} onChange={(e) => selectCurrency(e.target.value)}>
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {currency !== "BRL" && (
            <label>
              Cotação em R$ por 1 {currency}
              <input
                key={currency}
                required
                inputMode="decimal"
                name="rate"
                maxLength={13}
                placeholder="Ex.: 5,12"
                defaultValue={entry.foreign?.currency === currency ? entry.foreign.rate : ""}
              />
            </label>
          )}
          <label htmlFor="entry-bank">
            {tr("Banco ou carteira")}
            <AccountSelect id="entry-bank" value={entry.account} accounts={options.account} />
          </label>
          <label>
            {tr("Categoria")}
            <select
              required
              value={category === null ? "new" : category ? `item:${category}` : ""}
              onChange={(event) => {
                const value = event.target.value;
                selectCategory(value === "new" ? null : value.slice(5));
              }}
            >
              <option disabled value="">
                — {tr("Categoria")} —
              </option>
              <option value="new">+ {tr("Nova categoria")}</option>
              {categories.map((name) => (
                <option key={name} value={`item:${name}`}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {category === null && (
          <label>
            {tr("Nova categoria")} · {income ? tr("Receitas") : tr("Despesas")}
            <input key={String(income)} name="category" required maxLength={45} autoComplete="off" />
          </label>
        )}
        {!entry.id && (
          <label>
            Repetir mensalmente · meses incluindo este
            <input type="number" name="months" min="1" max="120" defaultValue="1" required />
            <small>O Axion repete o valor integral na data ou no próximo acesso, sem copiar o comprovante.</small>
          </label>
        )}
        {entry.monthly && entry.monthly.posted < entry.monthly.total && (
          <label>
            <input type="checkbox" name="continue" defaultChecked /> Continuar recorrência · {entry.monthly.total - entry.monthly.posted} restantes. Alterações
            afetam os próximos meses.
          </label>
        )}
        <Receipt value={receipt} change={attach} busy={wait} />
        {error && <p role="alert">{error}</p>}
        <div className="vd-between">
          {entry.id && (
            <ConfirmAction
              title={tr("Excluir movimentação?")}
              item={entry.title}
              message={
                entry.monthly && entry.monthly.posted < entry.monthly.total
                  ? "Também cancela as próximas repetições. Lançamentos anteriores serão mantidos."
                  : entry.due
                    ? "A movimentação será removida do extrato e a conta vinculada voltará a ficar em aberto."
                    : tr("Esta ação não poderá ser desfeita.")
              }
              onConfirm={() => save(entry, true)}
            >
              <Trash2 /> {tr("Excluir")}
            </ConfirmAction>
          )}
          <button type="submit" disabled={busy} className="vt-save">
            {tr("Salvar")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
export function Entries({ rows, month, format }: { rows: Entry[]; month: number | "todos"; format: (v: number) => string }) {
  const { profile } = useProfile();
  const { t: tr } = useLanguage();

  return (
    <section>
      <div className="vd-between">
        <h2>
          <ArrowLeftRight /> {tr("Últimas movimentações")}
        </h2>
        <Link href={`/financeiro?mes=${month}`}>
          {tr("Ver todas")} <ArrowUpRight />
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="empty">{tr("Nenhum lançamento no período.")}</p>
      ) : (
        rows.slice(0, 5).map((e) => (
          <div key={e.id} className="entry">
            <span className={e.cents > 0 ? "pos" : "neg"}>{e.cents > 0 ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
            <span>
              {e.title}
              <small>
                <Bank name={e.account} /> · {e.category} · {dateLabel(e.date, profile.date)}
              </small>
            </span>
            <b className={e.cents > 0 ? "pos" : "neg"}>{format(e.cents)}</b>
          </div>
        ))
      )}
    </section>
  );
}
