import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CalendarDays, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import Pie3D from "@/components/charts/Pie3D";
import ConfirmAction from "@/components/ui/ConfirmAction";
import { dateLabel } from "@/features/configuracoes/profile";
import { useProfile } from "@/features/configuracoes/useProfile";
import { type Adjustment, dailyBalances, type Entry, type Opening, openingDate, period } from "@/features/financeiro/domain/ledger";
import { useLanguage } from "@/i18n/language";
import { historyPage } from "@/lib/firebase/sync";
import { duplicateIds, matches } from "../domain/routines";
import { Bank } from "./Bank";

type Props = {
  entries: Entry[];
  offsets: Adjustment[];
  month: number;
  format: (v: number) => string;
  edit: (e: Entry) => void;
  save: (e: Entry, remove: boolean) => void;
};
const figureLabels = ["Saldo anterior", "Entradas", "Saídas", "Resultado do dia", "Saldo de fechamento"];

export function Statement({
  entries,
  offsets,
  month,
  format,
  edit,
  save,
  locked,
  allDates,
  openings,
  restore,
}: Props & { openings: Opening[]; restore?: (o: Opening) => void; allDates: boolean; locked: boolean }) {
  const { profile } = useProfile();
  const br = (date: string) => dateLabel(date, profile.date);
  const { t: tr, language: locale } = useLanguage();

  const [from, start] = useState(""),
    [to, end] = useState(""),
    [category, filter] = useState(""),
    [kind, type] = useState(0),
    [query, search] = useState("");
  const [day, select] = useState(() => {
    const now = new Date();
    return `${period(month)}-${now.getFullYear() * 12 + now.getMonth() === month ? String(now.getDate()).padStart(2, "0") : "01"}`;
  });
  const days = Array.from(
    { length: new Date(Math.floor(month / 12), (month % 12) + 1, 0).getDate() },
    (_, i) => `${period(month)}-${String(i + 1).padStart(2, "0")}`,
  );
  const duplicates = useMemo(() => duplicateIds(entries), [entries]);
  const [review, reviewOnly] = useState(false);
  const list = entries.filter(
    (e) =>
      (allDates || from || to || e.date.startsWith(period(month))) &&
      (!from || e.date >= from) &&
      (!to || e.date <= to) &&
      (!category || e.category === category) &&
      (!kind || kind * e.cents > 0) &&
      (!review || duplicates.has(e.id)) &&
      matches(e, query),
  );
  const filters = JSON.stringify([from, to, category, kind, query, review]);
  const historyTop = useRef<HTMLElement>(null);
  function turn(index: number) {
    jump({ filters, index });
    historyTop.current?.scrollIntoView({ block: "start" });
  }
  const [cursor, jump] = useState({ filters, index: 0 });
  const page = historyPage(
    list.sort((a, b) => b.date.localeCompare(a.date)),
    cursor.filters === filters ? cursor.index : 0,
  );
  const groups = new Map<string, Entry[]>();
  const balances = dailyBalances(entries, offsets, days);
  for (const e of page.rows) {
    const rows = groups.get(e.date) || [];
    rows.push(e);
    groups.set(e.date, rows);
  }
  const selected = entries.filter((e) => e.date === day);
  return (
    <>
      {!allDates && (
        <section className="daily">
          <div className="vd-between">
            <h2>
              <CalendarDays />
              {tr("Extrato diário")}
            </h2>
            <label>
              {tr("Data do extrato")}{" "}
              <input
                type="date"
                value={day}
                min={days[0]}
                max={days.at(-1)}
                onChange={(e) => {
                  if (days.includes(e.target.value)) select(e.target.value);
                }}
              />
            </label>
          </div>
          <div className="figures">
            {(balances.get(day) ?? []).map((n, i) => (
              <div key={tr(figureLabels[i])}>
                <small>{tr(figureLabels[i])}</small>
                <b>{format(n)}</b>
              </div>
            ))}
          </div>
          <div className="vd-between">
            <b>
              {tr("Lançamentos de")} {br(day)}
            </b>
            <button type="button" className="pos" onClick={() => edit({ title: "", date: day, category: "", id: "", cents: 0 })}>
              {tr("+ Adicionar lançamento")}
            </button>
          </div>
          {selected.length ? (
            selected.map((e) => (
              <button type="button" className="vd-between dayentry" key={e.id} disabled={!!e.transfer || !!e.card} onClick={() => edit(e)}>
                <span className="entry-label">
                  {e.title}
                  <small className="bank-name">
                    <Bank name={e.account} />
                  </small>
                </span>
                <b>{format(e.cents)}</b>
              </button>
            ))
          ) : (
            <p>{tr("Sem lançamentos nesta data. O saldo anterior foi mantido.")}</p>
          )}
          <details>
            <summary>{tr("Ver fechamentos do mês")}</summary>
            {days.map((d) => (
              <button type="button" key={d} className="vd-between dayentry" onClick={() => select(d)}>
                {br(d)}
                <b>{format(balances.get(d)?.[4] ?? 0)}</b>
              </button>
            ))}
          </details>
        </section>
      )}
      <section ref={historyTop} className="history" style={{ scrollMarginTop: 80 }}>
        <div className="vd-between">
          <h2>
            <ArrowLeftRight /> {tr("Histórico de movimentações")}
          </h2>
          <button
            type="button"
            className="new"
            disabled={locked}
            onClick={() => edit({ id: "", title: "", category: "", date: allDates ? new Date().toLocaleDateString("sv-SE") : day, cents: 0 })}
          >
            <Plus /> {tr("Novo lançamento")}
          </button>
        </div>
        <div className="filterrow">
          <label>
            {tr("De")} <input type="date" value={from} onChange={(e) => start(e.target.value)} />
          </label>
          <label>
            {tr("Até")} <input type="date" value={to} onChange={(e) => end(e.target.value)} />
          </label>
          <select aria-label={tr("Categoria")} value={category} onChange={(e) => filter(e.target.value)}>
            <option value="">{tr("Todas as categorias")}</option>
            {[...new Set([...entries.map((e) => e.category), category])].filter(Boolean).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select aria-label={tr("Tipo")} value={kind} onChange={(e) => type(+e.target.value)}>
            <option value={0}>{tr("Todos os tipos")}</option>
            <option value={1}>{tr("Entradas")}</option>
            <option value={-1}>{tr("Saídas")}</option>
          </select>
          <input
            type="search"
            aria-label="Buscar movimentações"
            placeholder="Banco, valor, data, categoria…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button
            type="button"
            onClick={() => {
              start("");
              end("");
              filter("");
              type(0);
              search("");
              reviewOnly(false);
            }}
          >
            {tr("Limpar")}
          </button>
        </div>
        {openings.map((o) => {
          const date = openingDate(o);
          if ((!o.delta && !o.asOf) || (from && date < from) || (to && date > to) || (!allDates && !from && !to && o.month !== period(month))) return null;
          return (
            <div className="vd-between groupday" key={JSON.stringify([o.account, o.month, o.asOf])} style={{ flexWrap: "wrap", gap: 8 }}>
              <span>
                {br(date)} · {o.account} · {tr("Saldo anterior")} {format(o.cents - (o.delta ?? 0))} · {o.asOf ? "Ajuste do extrato" : tr("Ajuste inicial")}{" "}
                {format(o.delta ?? 0)}
              </span>
              {!locked && restore && (
                <ConfirmAction
                  className="pos"
                  title={tr("Excluir ajuste inicial?")}
                  item={`${o.account} · ${br(date)}`}
                  message={tr("O fechamento anterior será mantido e os saldos seguintes serão recalculados. Os lançamentos serão preservados.")}
                  onConfirm={() => restore(o)}
                >
                  {tr("Usar saldo anterior")}
                </ConfirmAction>
              )}
            </div>
          );
        })}
        {(duplicates.size > 0 || review) && (
          <div className="ax-line">
            <button type="button" aria-pressed={review} onClick={() => reviewOnly(!review)}>
              {review ? "Ver todas" : "Revisar possíveis duplicatas"}
            </button>
            <small>Mesma data, conta, descrição e valor. Confira antes de excluir.</small>
          </div>
        )}
        <div className="record headings">
          <span>{tr("Descrição")}</span>
          <span>{tr("Categoria")}</span>
          <span>{tr("Data")}</span>
          <span>{tr("Valor")}</span>
          <span>{tr("Ações")}</span>
        </div>
        {[...groups].map(([d, rows]) => (
          <div key={d}>
            <div className="vd-between groupday">
              <b>{new Date(`${d}T12:00:00`).toLocaleDateString(locale, { dateStyle: "long" })}</b>
              <span>
                {tr("Saldo do dia")}　<b>{format(balances.get(d)?.[4] ?? 0)}</b>
              </span>
            </div>
            {rows.map((e) => (
              <div className="record" key={e.id}>
                <b>
                  <span className={e.cents > 0 ? "pos" : "neg"}>{e.cents > 0 ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
                  <span className="entry-label">
                    {e.title}
                    {duplicates.has(e.id) && <small className="neg">Possível duplicata</small>}
                    {e.monthly && e.monthly.posted < e.monthly.total && <small>Mensal</small>}
                    {e.receipt?.startsWith("data:image/jpeg;base64,") && (
                      <a className="pos" href={e.receipt} download="comprovante.jpg">
                        Comprovante ↓
                      </a>
                    )}
                    <small className="bank-name">
                      <Bank name={e.account} />
                    </small>
                  </span>
                </b>
                <span>{e.category}</span>
                <span>{br(d)}</span>
                <b className={e.cents > 0 ? "pos" : "neg"}>
                  {e.cents > 0 ? "+ " : ""}
                  {format(e.cents)}
                  {e.foreign && !format(e.cents).includes("•") && (
                    <small style={{ display: "block" }}>
                      {e.foreign.currency} {(e.foreign.cents / 100).toFixed(2).replace(".", ",")} × {e.foreign.rate}
                    </small>
                  )}
                </b>
                <div>
                  <button type="button" aria-label={`Editar ${e.title}`} disabled={!!e.transfer || !!e.card} onClick={() => edit(e)}>
                    <Pencil />
                  </button>
                  <ConfirmAction
                    label={`Excluir ${e.title}`}
                    title={tr("Excluir movimentação?")}
                    item={e.title}
                    message={
                      e.monthly && e.monthly.posted < e.monthly.total
                        ? "Também cancela as próximas repetições. Lançamentos anteriores serão mantidos."
                        : e.transfer
                          ? "Os dois lados da transferência serão excluídos."
                          : e.due
                            ? "A movimentação será removida do extrato e a conta vinculada voltará a ficar em aberto."
                            : tr("Esta ação não poderá ser desfeita.")
                    }
                    onConfirm={() => save(e, true)}
                  >
                    <Trash2 />
                  </ConfirmAction>
                </div>
              </div>
            ))}
          </div>
        ))}
        {page.pages > 1 && (
          <nav className="ax-line" aria-label={tr("Histórico de movimentações")}>
            <button type="button" disabled={!page.index} onClick={() => turn(page.index - 1)}>
              ← {tr("Anterior")}
            </button>
            <span aria-live="polite">
              {page.index + 1} / {page.pages}
            </span>
            <button type="button" disabled={page.index + 1 >= page.pages} onClick={() => turn(page.index + 1)}>
              {tr("Próxima")} →
            </button>
          </nav>
        )}
        <p>
          {from && to && from > to
            ? tr("Intervalo inválido")
            : `${list.length} ${tr("movimentações · Resultado filtrado")} ${format(list.reduce((n, e) => n + e.cents, 0))}`}
        </p>
      </section>
    </>
  );
}
const expensePalette = ["#4ed49c", "#879cff", "#ffb563", "#ec82aa", "#57ccea", "#bc91f5", "#dcda69", "#ff8068", "#57bdb5", "#e99bdb", "#a4d875", "#789bd0"];
function expenseColor(index: number) {
  return expensePalette[index] ?? `hsl(${Math.round(index * 137.508) % 360} 68% ${index % 2 ? 72 : 59}%)`;
}

export function Categories({ rows, format }: { rows: Entry[]; format: Props["format"] }) {
  const { t: tr } = useLanguage();

  const map = new Map<string, number>();
  let total = 0;
  for (const e of rows)
    if (!e.transfer && e.cents < 0) {
      total -= e.cents;
      map.set(e.category, (map.get(e.category) || 0) - e.cents);
    }
  const values = [...map]
    .sort((a, b) => b[1] - a[1])
    .map(([label, n], i) => {
      return { label, n, color: expenseColor(i) };
    });
  return (
    <section>
      <h2>
        <Wallet />
        {tr("Despesas por categoria")}
      </h2>
      {total ? (
        <div className="activity expense-chart">
          <Pie3D
            counts={values.map((v) => v.n)}
            colors={values.map((v) => v.color)}
            labels={values.map((v) => `${v.label}: ${format(v.n)}`)}
            caption={format(total)}
          />
          <ul className="expense-list" aria-label={tr("Despesas por categoria")}>
            {values.map((v) => (
              <li className="vd-between" key={v.label}>
                <b>
                  <i aria-hidden="true" style={{ backgroundColor: v.color }} />
                  {v.label}
                </b>
                <div>{format(v.n)}</div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p>{tr("Sem despesas no período.")}</p>
      )}
    </section>
  );
}
