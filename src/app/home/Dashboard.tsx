"use client";
import {
  ArrowLeftRight,
  CalendarDays,
  ChartLine,
  ChartNoAxesColumn,
  Columns3,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  PanelLeft,
  ReceiptText,
  Scale,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { preview } from "@/lib/firebase";
import Exchange from "../cambio/Exchange";
import Bills from "../contas/Bills";
import { AccountSelect } from "../financeiro/Bank";
import { type Catalog, catalogFor, defaults, revise } from "../financeiro/catalog";
import { Editor, Entries } from "../financeiro/Entries";
import { adjustments, type Entry, historySeries, realized, totals } from "../financeiro/ledger";
import Manager from "../financeiro/Manager";
import OpeningBalance from "../financeiro/OpeningBalance";
import { Categories, Statement } from "../financeiro/Statement";
import Landscape from "../Landscape";
import PeriodFilter from "../PeriodFilter";
import Session, { logout, useStore } from "../Session";
import ThemeToggle from "../ThemeToggle";
import Tasks from "./Tasks";
import "./dashboard.css";
import "./sections.css";

const storage = "valtrenza-ledger-v1";
const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const links = [
  ["/home", "Visão geral", LayoutDashboard],
  ["/financeiro", "Financeiro", Wallet],
  ["/contas", "Contas a pagar", ReceiptText],
  ["/cambio", "Câmbio", ArrowLeftRight],
  ["/tarefas", "Atividades", Columns3],
] as const;
type PanelProps = { bills?: boolean; exchange?: boolean; board?: boolean; finance?: boolean };
export default function Dashboard(props: PanelProps) {
  return (
    <Session>
      <Panel {...props} />
    </Session>
  );
}
function Panel({ bills = false, exchange = false, board = false, finance = false }: PanelProps) {
  const store = useStore();
  const [today, init] = useState<Date>();
  const [selectedBoard, selectBoard] = useState("");
  const [allDates, showAll] = useState(false);
  const [month, setMonth] = useState(0);
  const [menu, toggle] = useState(false);
  const [hidden, hide] = useState(false);
  const [range, span] = useState(6);
  const [account, filterAccount] = useState("");
  const [catalog, configure] = useState<Catalog>(defaults);
  const [manage, openManager] = useState(false);
  const [snapshot, remember] = useState("");
  const [all, set] = useState<Entry[]>([]);
  const [editing, edit] = useState<Entry | null>(null);
  const [error, warn] = useState("");
  const [locked, lock] = useState(true);
  useEffect(() => {
    const now = new Date();
    init(now);
    showAll(new URLSearchParams(location.search).get("mes") === "todos");
    const q = Number(new URLSearchParams(location.search).get("mes"));
    setMonth(Number.isInteger(q) && q >= 22800 && q < 36000 ? q : now.getFullYear() * 12 + now.getMonth());
  }, []);
  useEffect(() => {
    function read() {
      try {
        const raw = store.getItem(storage) || "[]";
        const stored = JSON.parse(raw);
        const data = Array.isArray(stored) ? stored : stored.entries;
        if (
          !Array.isArray(data) ||
          !data.every((e) => Number.isSafeInteger(e.cents) && ["date", "title", "category", "id"].every((k) => typeof e[k] === "string"))
        )
          throw Error();
        const lists = catalogFor(data, stored.catalog);
        configure(lists);
        remember(raw);
        set(data);
        filterAccount((a) => (lists.account.includes(a) || a === "Sem conta" ? a : ""));
        lock(false);
        warn("");
      } catch {
        lock(true);
        warn("Não foi possível ler os lançamentos. Gravação bloqueada para preservar os dados.");
      }
    }
    read();
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, [store]);
  if (!today) return <main>Carregando…</main>;
  const entries = realized(finance && account ? all.filter((e) => (e.account || "Sem conta") === account) : all);
  const offsets = adjustments(
    entries,
    (catalog.openings ?? []).filter((o) => !finance || !account || o.account === account),
  );
  function write(next: Entry[], lists: Catalog) {
    if (locked || snapshot !== (store.getItem(storage) || "[]")) throw Error("Dados alterados. Recarregue a página.");
    const raw = JSON.stringify({ entries: next, catalog: lists });
    store.setItem(storage, raw);
    remember(raw);
    set(next);
    configure(lists);
    warn("");
  }
  const current = bills ? 2 : exchange ? 3 : board ? 4 : finance ? 1 : 0;
  function change(value: string) {
    if (value === "todos") {
      showAll(true);
      history.replaceState(null, "", "?mes=todos");
      return;
    }
    const [year, m] = value.split("-").map(Number);
    if (year < 1900 || year > 2999 || !m) return;
    showAll(false);
    const id = year * 12 + m - 1;
    selectBoard("");
    setMonth(id);
    history.replaceState(null, "", `?mes=${id}`);
  }
  function save(e: Entry, remove = false) {
    if (locked) return false;
    const linked = all.find((v) => v.id === e.id && v.due);
    if (linked?.due && !bills) {
      if (!remove && Math.sign(linked.cents) !== Math.sign(e.cents)) {
        alert("Não é possível inverter o tipo de uma conta vinculada.");
        return false;
      }
      if (!remove && e.date > new Date().toLocaleDateString("sv-SE")) {
        alert("A data da baixa não pode ser futura.");
        return false;
      }
      e = remove ? { ...linked, settled: false, date: linked.due } : { ...e, due: linked.due, settled: true };
      remove = false;
    }
    const next = all.filter((v) => v.id !== e.id);
    if (!remove) next.unshift(e);
    try {
      write(next, catalogFor(next, catalog));
      if (!remove && account) filterAccount(e.account || "Sem conta");
      if (!remove && !bills && !allDates) change(e.date);
    } catch {
      warn("Alteração não salva. Confira o armazenamento e recarregue a página.");
      return false;
    }
    edit(null);
    return true;
  }
  const format = (value: number) => (hidden ? "R$ ••••" : reais.format(value / 100));
  const selectedPeriod = allDates ? "todos" : month;
  const summary = totals(entries, allDates ? null : month, offsets);
  const { balance, revenue, expense, result, count, rows } = summary;
  const metrics = [
    ["Saldo total", balance, allDates ? "Saldo acumulado" : "Acumulado até o mês", Wallet],
    ["Receitas", revenue, `${count} entradas`, TrendingUp],
    ["Despesas", expense, `${rows.length - count} saídas`, TrendingDown],
    [allDates ? "Resultado geral" : "Resultado mensal", result, "Receitas menos despesas", Scale],
  ] as const;
  const series = allDates
    ? historySeries(entries, offsets, month)
    : Array.from({ length: range }, (_, i) => {
        const id = month - range + i + 1;
        return {
          ...totals(entries, id, offsets),
          name: new Date(Math.floor(id / 12), id % 12, 1).toLocaleString("pt-BR", { month: "short" }).replace(".", ""),
        };
      });
  const max = Math.max(1, ...series.flatMap((s) => [s.revenue, s.expense]));
  const balances = series.map((s) => s.balance),
    low = Math.min(0, ...balances),
    high = Math.max(0, ...balances);
  const points = balances.map((n, i) => [series.length === 1 ? 240 : (i * 480) / (series.length - 1), 138 - (128 * (n - low)) / (high - low || 1)]);
  return (
    <div className={`vd ${menu ? "expanded" : ""}`}>
      {menu && <button type="button" className="shade" aria-label="Fechar menu" onClick={() => toggle(false)} />}
      <aside>
        <Link className="brand" href="/home">
          <i style={{ transform: "rotate(180deg)" }} />
          Axion
        </Link>
        <nav>
          {links.map(([href, label, Icon], i) => (
            <Link key={href} href={`${href}?mes=${selectedPeriod}`} aria-current={current === i ? "page" : undefined} onClick={() => toggle(false)}>
              <Icon />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <button type="button" className="exit" onClick={logout}>
          <LogOut />
          {preview ? "Sair da prévia" : "Sair da conta"}
        </button>
      </aside>
      <div className="workspace">
        <header>
          <button type="button" aria-label="Alternar menu" onClick={() => toggle(!menu)}>
            <PanelLeft />
          </button>
          {links[current][1]}
          <small>{exchange ? "USD · EUR · BRL" : preview ? "Dados locais · sem sincronização" : "Conta conectada"}</small>
          <ThemeToggle />
        </header>
        <main key={current}>
          {bills ? (
            <>
              {error && <p role="alert">{error}</p>}
              <Bills
                allDates={allDates}
                entries={all}
                month={month}
                change={change}
                save={save}
                catalog={catalog}
                format={format}
                hidden={hidden}
                hide={hide}
                locked={locked}
              />
            </>
          ) : exchange ? (
            <Exchange allDates={allDates} change={change} month={month} />
          ) : (
            <>
              <div className="banner">
                <Landscape />
                <small>
                  <CalendarDays />
                  {today.toLocaleDateString("pt-BR", { dateStyle: "full" })}
                </small>
                <h1>{finance ? "Gestão financeira" : links[current][1]}</h1>
                <p>
                  {board
                    ? "Organize prioridades e acompanhe prazos."
                    : finance
                      ? "Gerencie entradas, saídas e categorias."
                      : allDates
                        ? "Suas finanças e atividades de todo o período."
                        : "Suas finanças e atividades do mês."}
                </p>
              </div>
              {finance && (
                <div className="accountbar">
                  <label htmlFor="finance-bank">
                    Banco ou carteira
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
                      Gerenciar contas e categorias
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
                <h2>{board ? "Quadro de atividades" : "Resumo financeiro"}</h2>
                {!board && (
                  <button type="button" aria-label={hidden ? "Mostrar valores" : "Ocultar valores"} onClick={() => hide(!hidden)}>
                    {hidden ? <EyeOff /> : <Eye />}
                  </button>
                )}
                <PeriodFilter month={month} allDates={allDates} change={change} />
              </div>
              {error && <p role="alert">{error}</p>}
              {board ? (
                <Tasks
                  key={selectedPeriod}
                  allDates={allDates}
                  board
                  month={month}
                  initialBoard={selectedBoard}
                  navigate={(date, name) => {
                    change(date);
                    selectBoard(name);
                  }}
                />
              ) : (
                <>
                  <div className="metrics">
                    {metrics.map(([name, n, info, Icon]) => (
                      <section key={name}>
                        <h3>
                          <Icon />
                          {name}
                        </h3>
                        <strong>{format(n)}</strong>
                        <small>{info}</small>
                      </section>
                    ))}
                  </div>
                  <div className={finance ? "overview finance-view" : "overview"}>
                    {finance && (
                      <Statement
                        locked={locked}
                        allDates={allDates}
                        key={`${selectedPeriod}-${account}`}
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
                          Fluxo financeiro
                        </h2>
                        {allDates ? (
                          <small>Meses com registros</small>
                        ) : (
                          <select aria-label="Histórico" value={range} onChange={(e) => span(+e.target.value)}>
                            {[3, 6, 12].map((n) => (
                              <option key={n} value={n}>
                                {n} meses
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      <p className="legend">
                        <span>● Entradas</span>　● Saídas
                      </p>
                      {hidden ? (
                        <p>Valores ocultos</p>
                      ) : (
                        <div className={allDates ? "plot all-periods" : "plot"}>
                          {series.map((s) => (
                            <div key={s.name} title={`${s.name} · ${format(s.revenue)} / ${format(s.expense)}`}>
                              <div className="bars">
                                {[
                                  { label: "Receitas", value: s.revenue },
                                  { label: "Despesas", value: s.expense },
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
                      {!hidden && max === 1 && !series.some((s) => s.rows.length) && <small>Sem lançamentos no período.</small>}
                    </section>
                    {finance ? (
                      hidden ? (
                        <section>Valores ocultos</section>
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
                          Evolução do saldo
                        </h2>
                        {hidden ? (
                          <p>Valores ocultos</p>
                        ) : (
                          <>
                            <div className="vd-between">
                              <small>{format(low)}</small>
                              <small>{format(high)}</small>
                            </div>
                            <svg className="trend" viewBox="-6 0 492 148">
                              <title>Evolução do saldo</title>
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
                </>
              )}
              {finance && editing && (
                <Editor
                  entry={editing.id ? editing : { ...editing, account: account === "Sem conta" ? "" : account }}
                  save={save}
                  close={() => edit(null)}
                  options={catalog}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
