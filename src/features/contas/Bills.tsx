import { Bell, CalendarDays, Check, Clock, Download, Eye, EyeOff, Pencil, Plus, Trash2, TriangleAlert, Undo2, Wallet, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Landscape from "@/components/layout/Landscape";
import ConfirmAction from "@/components/ui/ConfirmAction";
import PeriodFilter from "@/components/ui/PeriodFilter";
import { dateLabel } from "@/features/configuracoes/profile";
import { useProfile } from "@/features/configuracoes/useProfile";
import { AccountSelect, Bank } from "@/features/financeiro/components/Bank";
import type { Catalog } from "@/features/financeiro/domain/catalog";
import { billStatus, type Entry, parseMoney, period } from "@/features/financeiro/domain/ledger";
import { series } from "@/features/financeiro/domain/planning";
import { Reminder } from "@/features/notificacoes/Email";
import { useLanguage } from "@/i18n/language";
import Calendar from "./Calendar";
import { downloadBills } from "./report";
import "./bills.css";

function localDay() {
  const d = new Date();
  return `${period(d.getFullYear() * 12 + d.getMonth())}-${String(d.getDate()).padStart(2, "0")}`;
}
type Props = {
  batch: (items: Entry[]) => boolean;
  entries: Entry[];
  month: number;
  allDates: boolean;
  change: (s: string) => void;
  save: (e: Entry, remove?: boolean) => boolean;
  catalog: Catalog;
  format: (n: number) => string;
  hidden: boolean;
  hide: (b: boolean) => void;
  locked: boolean;
};
export default function Bills({ batch, entries, allDates, month, change, save, catalog, format, hidden, hide, locked }: Props) {
  const { profile } = useProfile();
  const br = (date: string) => dateLabel(date, profile.date);
  const { t: tr, language: locale } = useLanguage();

  const [today, setToday] = useState(localDay);
  const [reminder, remind] = useState<string | null>(null);
  const [income, tab] = useState(false);
  const [status, filter] = useState("");
  const [account, bank] = useState("");
  const [category, tag] = useState("");
  const [query, search] = useState("");
  const [draft, edit] = useState<Entry | null>(null);
  const [pay, settle] = useState(false);
  const [error, warn] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const timer = setInterval(() => setToday(localDay()), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (draft) dialog.current?.showModal();
  }, [draft]);
  const paid = income ? tr("Recebido") : tr("Pago");
  const labels = [tr("Pendente"), tr("Vencido"), paid];
  const options = income ? catalog.income : catalog.expense;
  const monthRows = entries
    .filter(
      (e): e is Entry & { due: string } =>
        typeof e.due === "string" &&
        (allDates || e.due.startsWith(period(month))) &&
        e.cents > 0 === income &&
        (!account || (e.account || "Sem conta") === account),
    )
    .sort((a, b) => a.due.localeCompare(b.due));
  const rows = monthRows.filter(
    (e) =>
      (!status || billStatus(e, today) === Number(status)) &&
      (!category || category === e.category) &&
      e.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const pending = profile.alerts.bills && !income && rows.find((e) => e.id === reminder && !e.settled && e.cents < 0);
  function reset() {
    filter("");
    tag("");
    search("");
  }
  function open(e: Entry, action = false) {
    warn("");
    settle(action);
    edit(e);
  }
  return (
    <div className="bills">
      {pending && <Reminder id={pending.id} initial={`${pending.title} · ${br(pending.due)}`} close={() => remind(null)} />}
      <div className="banner">
        <Landscape />
        <small>
          <CalendarDays />
          {new Date(`${today}T12:00:00`).toLocaleDateString(locale, { dateStyle: "full" })}
        </small>
        <h1>{income ? tr("Contas a receber") : tr("Contas a pagar")}</h1>
        <p>{income ? tr("Acompanhe recebimentos e valores em aberto. Consulte as datas previstas e marque os valores que já entraram na conta.") : tr("Organize vencimentos e acompanhe os pagamentos. Separe contas pagas das pendentes e programe lembretes antes do vencimento.")}</p>
      </div>
      <div className="tools">
        <div className="groups">
          {[tr("A pagar"), tr("A receber")].map((v, i) => (
            <button
              type="button"
              key={v}
              aria-pressed={income === !!i}
              onClick={() => {
                tab(!!i);
                reset();
              }}
            >
              {v}
            </button>
          ))}
        </div>
        <button type="button" aria-label={hidden ? tr("Mostrar valores") : tr("Ocultar valores")} onClick={() => hide(!hidden)}>
          {hidden ? <EyeOff /> : <Eye />}
        </button>
        <PeriodFilter allDates={allDates} month={month} change={change} />
        <button
          type="button"
          className="bill-export"
          disabled={!rows.length || locked}
          title="Exportar as contas filtradas desta aba"
          onClick={() => downloadBills(rows, income, allDates ? "todos" : period(month), today, format)}
        >
          <Download /> {tr("Exportar PDF")}
        </button>
        <button
          type="button"
          className="new"
          disabled={locked}
          onClick={() =>
            open({
              id: "",
              title: "",
              date: "",
              category: "",
              account: account === "Sem conta" ? "" : account,
              due: allDates || today.startsWith(period(month)) ? today : `${period(month)}-01`,
              cents: 0,
            })
          }
        >
          <Plus />
          {tr("Nova conta")}
        </button>
      </div>
      <div className="metrics">
        {[allDates ? tr("Total geral") : tr("Total do mês"), tr("Pendentes"), tr("Vencidas"), income ? tr("Recebidas") : tr("Pagas")].map((title, i) => {
          const group = monthRows.filter((e) => !i || billStatus(e, today) === i - 1);
          const Icon = [Wallet, Clock, TriangleAlert, Check][i];
          return (
            <section key={title}>
              <h3>
                <Icon />
                {title}
              </h3>
              <strong>{format(group.reduce((n, e) => n + Math.abs(e.cents), 0))}</strong>
              <small>
                {group.length} {group.length === 1 ? tr("conta") : tr("contas")}
              </small>
            </section>
          );
        })}
      </div>
      {!allDates && <Calendar rows={rows} month={month} format={format} />}
      <section className="bill-list">
        <div className="vd-between">
          <h2>
            <CalendarDays />
            {allDates ? tr("Todos os vencimentos") : tr("Vencimentos do mês")}
          </h2>
          <label htmlFor="bill-filter-bank">
            {tr("Banco ou carteira")} <AccountSelect id="bill-filter-bank" accounts={catalog.account} value={account} filter={bank} />
          </label>
        </div>
        <div className="filterrow">
          <input
            type="search"
            placeholder={tr("Buscar descrição")}
            aria-label={tr("Buscar descrição")}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select aria-label="Status" value={status} onChange={(e) => filter(e.target.value)}>
            <option value="">{tr("Todos os status")}</option>
            {labels.map((v, i) => (
              <option key={v} value={i}>
                {v}
              </option>
            ))}
          </select>
          <select aria-label={tr("Categoria")} value={category} onChange={(e) => tag(e.target.value)}>
            <option value="">{tr("Todas as categorias")}</option>
            {options.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              reset();
              bank("");
            }}
          >
            {tr("Limpar filtros")}
          </button>
        </div>
        <div className="bill-row bill-head">
          <span>{tr("Descrição e categoria")}</span>
          <span>{tr("Vencimento")}</span>
          <span>{tr("Conta")}</span>
          <span>Status</span>
          <span>{tr("Valor")}</span>
          <span>{tr("Ações")}</span>
        </div>
        {!rows.length && (
          <p className="bill-empty">
            {monthRows.length
              ? tr("Nenhuma conta corresponde aos filtros.")
              : account
                ? tr("Sem contas neste banco no período.")
                : tr("Nenhuma conta no período. Use “Nova conta” para começar.")}
          </p>
        )}
        {rows.map((e) => {
          const state = billStatus(e, today);
          return (
            <article key={e.id} className="bill-row">
              <div>
                <b>{e.title}</b>
                <small>{e.category}</small>
              </div>
              <div>
                {br(e.due)}
                {e.due === today && !e.settled && <small>{tr("Vence hoje")}</small>}
              </div>
              <Bank name={e.account} />
              <div>
                <span className={`bill-state s${state}`}>{labels[state]}</span>
                {e.settled && <small>{br(e.date)}</small>}
              </div>
              <b>{format(Math.abs(e.cents))}</b>
              <div className="bill-actions">
                {profile.alerts.bills && !income && !e.settled && e.cents < 0 && (
                  <button type="button" title={tr("Agendar lembrete")} aria-label={`${tr("Agendar lembrete")} · ${e.title}`} onClick={() => remind(e.id)}>
                    <Bell />
                  </button>
                )}
                {e.settled ? (
                  <ConfirmAction
                    undo
                    className="pos"
                    title={tr("Desfazer baixa?")}
                    item={e.title}
                    message="A conta voltará a ficar em aberto e a movimentação será removida do extrato."
                    onConfirm={() => save({ ...e, settled: false, date: e.due })}
                  >
                    <Undo2 />
                    <span className="sr-only">{tr("Desfazer")}</span>
                  </ConfirmAction>
                ) : (
                  <button
                    type="button"
                    className="pos settle-icon"
                    title={income ? tr("Receber") : tr("Pagar")}
                    aria-label={`${income ? tr("Receber") : tr("Pagar")} · ${e.title}`}
                    onClick={() => open(e, true)}
                  >
                    <Check />
                  </button>
                )}
                {!e.card && (
                  <>
                    <button type="button" aria-label={`Editar ${e.title}`} onClick={() => open(e)}>
                      <Pencil />
                    </button>
                    <ConfirmAction
                      label={`Excluir ${e.title}`}
                      title={tr("Excluir conta?")}
                      item={e.title}
                      message={
                        e.settled
                          ? "A movimentação também será removida do extrato. Esta ação não poderá ser desfeita."
                          : "Esta conta será removida da lista. Esta ação não poderá ser desfeita."
                      }
                      onConfirm={() => save(e, true)}
                    >
                      <Trash2 />
                    </ConfirmAction>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>
      {draft && (
        <dialog ref={dialog} className="vt-editor" aria-label="Detalhes da conta" onCancel={() => edit(null)}>
          <form
            className="fields"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const get = (k: string) => String(data.get(k) || "").trim();
              const cents = parseMoney(get("amount"));
              if (!get("title") || !get("category") || !cents) return warn("Informe descrição, categoria e valor positivo válido.");
              const due = get("due"),
                settled = pay || !!draft.settled;
              const next = {
                id: draft.id || crypto.randomUUID(),
                ...(draft.receipt ? { receipt: draft.receipt } : {}),
                due,
                settled,
                title: get("title"),
                account: get("account") || undefined,
                category: get("category"),
                date: settled ? get("date") : due,
                cents: income ? cents : -cents,
              };
              const count = Number(get("repeat") || 1);
              let ok = false;
              try {
                ok = count > 1 ? batch(series(next, count, get("kind") === "split")) : save(next);
              } catch {
                return warn("Confira as parcelas e o valor total.");
              }
              if (!ok) return warn("Não foi possível salvar. Recarregue a página e tente novamente.");
              if (!allDates) change(due);
              reset();
              if (account) bank(next.account || "Sem conta");
              edit(null);
            }}
          >
            <div className="vd-between">
              <h2>{pay ? (income ? tr("Registrar recebimento") : tr("Registrar pagamento")) : draft.id ? tr("Editar conta") : tr("Nova conta")}</h2>
              <button type="button" aria-label={tr("Fechar")} onClick={() => edit(null)}>
                <X />
              </button>
            </div>
            <label>
              {tr("Descrição")}
              <input readOnly={!!draft.card} name="title" required maxLength={100} defaultValue={draft.title} />
            </label>
            <label>
              {tr("Valor (R$)")}
              <input
                readOnly={!!draft.card}
                name="amount"
                inputMode="decimal"
                required
                placeholder="0,00"
                defaultValue={draft.cents ? (Math.abs(draft.cents) / 100).toFixed(2).replace(".", ",") : ""}
              />
            </label>
            <label>
              {tr("Vencimento")}
              <input readOnly={!!draft.card} type="date" name="due" min="1900-01-01" max="2999-12-31" required defaultValue={draft.due} />
            </label>
            {!draft.id && (
              <div className="ax-fields">
                <label>
                  Tipo de lançamento
                  <select name="kind">
                    <option value="repeat">Valor por mês</option>
                    <option value="split">Dividir valor total</option>
                  </select>
                </label>
                <label>
                  Meses / parcelas
                  <input type="number" name="repeat" required min="1" max="120" defaultValue="1" />
                </label>
              </div>
            )}
            <label>
              {tr("Categoria")}
              <input
                readOnly={!!draft.card}
                list="bill-options"
                required
                name="category"
                maxLength={45}
                defaultValue={draft.category}
                placeholder={tr("Escolha ou digite uma categoria")}
              />
            </label>
            <datalist id="bill-options">
              {options.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            <label htmlFor="bill-edit-bank">
              {tr("Banco ou carteira")}
              <AccountSelect id="bill-edit-bank" value={draft.account} accounts={catalog.account} />
            </label>
            {(pay || draft.settled) && (
              <>
                <label>
                  {income ? tr("Data de recebimento") : tr("Data de pagamento")}
                  <input type="date" name="date" min="1900-01-01" max={today} required defaultValue={draft.settled ? draft.date : today} />
                </label>
                <p>{tr("O registro atualiza o extrato. Nenhuma operação bancária será realizada.")}</p>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button type="submit" className="vt-save">
              {pay ? tr("Confirmar registro") : tr("Salvar conta")}
            </button>
          </form>
        </dialog>
      )}
    </div>
  );
}
