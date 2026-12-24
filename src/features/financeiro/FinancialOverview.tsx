"use client";
import { CalendarDays, ChartLine, ChartNoAxesColumn, Eye, EyeOff, Scale, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import Landscape from "@/components/layout/Landscape";
import PeriodFilter from "@/components/ui/PeriodFilter";
import { Greeting } from "@/features/configuracoes/useProfile";
import { AccountSelect } from "@/features/financeiro/components/Bank";
import { Editor, Entries } from "@/features/financeiro/components/Entries";
import OpeningBalance from "@/features/financeiro/components/OpeningBalance";
import { Categories, Statement } from "@/features/financeiro/components/Statement";
import { Outlook, Tools } from "@/features/financeiro/components/Tools";
import { revise } from "@/features/financeiro/domain/catalog";
import { accountLedger, historySeries, realized, totals } from "@/features/financeiro/domain/ledger";
import { useLedger } from "@/features/financeiro/useLedger";
import Tasks from "@/features/tarefas/Tasks";
import { usePeriod } from "@/hooks/usePeriod";
import { useLanguage } from "@/i18n/language";
import { Pulse, useCardOrder } from "./components/Pulse";

const Manager = dynamic(() => import("./components/Manager"));
export default function FinancialOverview({ finance = false }: { finance?: boolean }) {
  const { t: tr, language: locale } = useLanguage();
  const { month, allDates, change, today } = usePeriod();
  const { account, filterAccount, catalog, all, editing, edit, error, warn, locked, write, save, hidden, hide, format } = useLedger(false, allDates, change);
  const [range, span] = useState(6);
  const [manage, openManager] = useState(false);
  const { sorting, order, toggle, move } = useCardOrder();
  if (!today) return null;
  const { entries, offsets } = accountLedger(all, catalog.openings ?? [], finance ? account : "");
  const selectedPeriod = allDates ? "todos" : month;
  const summary = totals(entries, allDates ? null : month, offsets);
  const { balance, revenue, expense, result, count, rows } = summary;
  const metrics = [
    [tr("Saldo total"), balance, allDates ? tr("Saldo acumulado") : tr("Acumulado até o mês"), Wallet],
    [tr("Receitas"), revenue, `${count} ${tr("entradas")}`, TrendingUp],
    [tr("Despesas"), expense, `${rows.filter((r) => !r.transfer).length - count} ${tr("saídas")}`, TrendingDown],
    [allDates ? tr("Resultado geral") : tr("Resultado mensal"), result, tr("Receitas menos despesas"), Scale],
  ] as const;
  const series = allDates
    ? historySeries(entries, offsets, month)
    : Array.from({ length: range }, (_, i) => {
        const id = month - range + i + 1;
        return { ...totals(entries, id, offsets), name: new Date(Math.floor(id / 12), id % 12, 1).toLocaleString(locale, { month: "short" }).replace(".", "") };
      });
  const max = Math.max(1, ...series.flatMap((s) => [s.revenue, s.expense]));
  const balances = series.map((s) => s.balance),
    low = Math.min(0, ...balances),
    high = Math.max(0, ...balances);
  const points = balances.map((n, i) => [series.length === 1 ? 240 : (i * 480) / (series.length - 1), 138 - (128 * (n - low)) / (high - low || 1)]);
  return (
    <>
      <div className="banner">
        <Landscape />
        <small>
          <CalendarDays />
          {today.toLocaleDateString(locale, { dateStyle: "full" })}
        </small>
        {!finance && <Greeting />}
        <h1>{finance ? tr("Gestão financeira") : tr("Visão geral")}</h1>
        <p>
          {finance
            ? tr(
                "Registre receitas e despesas, importe extratos e confira o saldo por conta. Filtre o extrato por período para conferir as movimentações e o saldo ao fim de cada dia.",
              )
            : allDates
              ? tr("Confira seu saldo, os próximos vencimentos e o progresso das tarefas. Compare entradas e saídas ou escolha um mês para analisar o período.")
              : tr(
                  "Confira o resultado financeiro e o progresso das tarefas do mês selecionado. Use os filtros para comparar períodos e localizar os próximos vencimentos.",
                )}
        </p>
      </div>
      {finance && (
        <div className="accountbar">
          <label htmlFor="finance-bank">
            {tr("Banco ou carteira")}
            <AccountSelect id="finance-bank" value={account} accounts={catalog.account} filter={filterAccount} />
          </label>
          <div className="account-actions">
            <OpeningBalance
              key={`${month}:${account}`}
              month={month}
              selected={account}
              accounts={catalog.account}
              openings={catalog.openings ?? []}
              entries={realized(all)}
              disabled={locked || hidden}
              save={(openings) => write(all, { ...catalog, openings })}
            />
            <button type="button" className="pos" disabled={locked} onClick={() => openManager(true)}>
              {tr("Gerenciar contas e categorias")}
            </button>
          </div>
        </div>
      )}
      {manage && (
        <Manager
          catalog={catalog}
          close={() => openManager(false)}
          apply={(g, old, name) => {
            const updated = revise(all, catalog, g, old, name);
            write(updated.entries, updated.catalog);
            if (g === "account" && old && account === old) filterAccount(name);
          }}
        />
      )}
      <div className="tools">
        <h2>{tr("Resumo financeiro")}</h2>{" "}
        <button type="button" aria-label={hidden ? tr("Mostrar valores") : tr("Ocultar valores")} onClick={() => hide(!hidden)}>
          {hidden ? <EyeOff /> : <Eye />}
        </button>
        {!finance && (
          <button type="button" className="pos" aria-pressed={sorting} onClick={() => toggle(!sorting)}>
            {sorting ? "Concluir" : "Organizar cards"}
          </button>
        )}
        <PeriodFilter month={month} allDates={allDates} change={change} />
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="metrics">
        {(finance ? metrics : order.map((i) => metrics[i])).map(([name, n, info, Icon], i) => (
          <section key={name}>
            <h3>
              <Icon />
              {name}
            </h3>
            <strong>{format(n)}</strong>
            <small>{info}</small>
            {!finance && sorting && (
              <div className="ax-line">
                <button type="button" disabled={!i} aria-label={`Antecipar ${name}`} onClick={() => move(i, -1)}>
                  ←
                </button>
                <button type="button" disabled={i === 3} aria-label={`Adiar ${name}`} onClick={() => move(i, 1)}>
                  →
                </button>
              </div>
            )}
          </section>
        ))}
      </div>
      {!finance && <Pulse all={all} month={allDates ? today.getFullYear() * 12 + today.getMonth() : month} format={format} hidden={hidden} />}
      {finance
        ? !hidden && <Tools all={all} catalog={catalog} write={write} format={format} month={month} />
        : !allDates && <Outlook all={all} catalog={catalog} format={format} month={month} />}
      <div className={finance ? "overview finance-view" : "overview"}>
        {finance && (
          <Statement
            locked={locked}
            allDates={allDates}
            key={`${selectedPeriod}-${account}`}
            openings={(catalog.openings ?? []).filter((o) => !account || o.account === account)}
            restore={
              hidden
                ? undefined
                : (opening) => {
                    try {
                      write(all, { ...catalog, openings: catalog.openings?.filter((o) => o !== opening) });
                    } catch {
                      warn("Não foi possível remover o ajuste. Recarregue a página e tente novamente.");
                    }
                  }
            }
            offsets={offsets}
            entries={entries}
            month={month}
            edit={edit}
            save={save}
            format={format}
          />
        )}
        <section>
          <div className="vd-between">
            <h2>
              <ChartNoAxesColumn />
              {tr("Fluxo financeiro")}
            </h2>
            {allDates ? (
              <small>{tr("Meses com registros")}</small>
            ) : (
              <select aria-label={tr("Histórico")} value={range} onChange={(e) => span(+e.target.value)}>
                {[3, 6, 12].map((n) => (
                  <option key={n} value={n}>
                    {n} {tr("meses")}
                  </option>
                ))}
              </select>
            )}
          </div>
          <p className="legend">
            <span>{tr("● Entradas")}</span>　{tr("● Saídas")}
          </p>
          {hidden ? (
            <p>{tr("Valores ocultos")}</p>
          ) : (
            <div className={allDates ? "plot all-periods" : "plot"}>
              {series.map((s) => (
                <div key={s.name} title={`${s.name} · ${format(s.revenue)} / ${format(s.expense)}`}>
                  <div className="bars">
                    {[
                      { label: tr("Receitas"), value: s.revenue },
                      { label: tr("Despesas"), value: s.expense },
                    ].map(({ label, value: v }) => (
                      <i
                        key={label}
                        role="img"
                        aria-label={`${label}: ${format(v)}`}
                        style={{ height: `${(v / max) * 92}%`, visibility: v ? "visible" : "hidden" }}
                      />
                    ))}
                  </div>
                  <small>{s.name}</small>
                </div>
              ))}
            </div>
          )}
          {!hidden && max === 1 && !series.some((s) => s.rows.length) && <small>{tr("Sem lançamentos no período.")}</small>}
        </section>
        {finance ? (
          hidden ? (
            <section>{tr("Valores ocultos")}</section>
          ) : (
            <Categories rows={rows} format={format} />
          )
        ) : (
          <Tasks allDates={allDates} key={`tasks-${selectedPeriod}`} board={false} month={month} />
        )}
        {!finance && <Entries key={`entries-${month}`} rows={rows} format={format} month={selectedPeriod} />}
        {!finance && (
          <section>
            <h2>
              <ChartLine />
              {tr("Evolução do saldo")}
            </h2>
            {hidden ? (
              <p>{tr("Valores ocultos")}</p>
            ) : (
              <>
                <div className="vd-between">
                  <small>{format(low)}</small>
                  <small>{format(high)}</small>
                </div>
                <svg className="trend" viewBox="-6 0 492 148">
                  <title>{tr("Evolução do saldo")}</title>
                  <polygon points={`0,145 ${points.join(" ")} 480,145`} fill="#39dda31a" />
                  <polyline points={points.join(" ")} fill="none" stroke="currentColor" strokeWidth="3" />
                  {points.map(([x, y], i) => (
                    <circle key={x} cx={x} cy={y} r="4" fill="currentColor">
                      <title>{format(balances[i])}</title>
                    </circle>
                  ))}
                </svg>
                <div className="vd-between">
                  <small>{series[0].name}</small>
                  <small>{series[series.length - 1].name}</small>
                </div>
              </>
            )}
          </section>
        )}
      </div>
      {finance && editing && (
        <Editor
          entry={editing.id ? editing : { ...editing, account: account === "Sem conta" ? "" : account }}
          save={save}
          close={() => edit(null)}
          options={catalog}
        />
      )}
    </>
  );
}
