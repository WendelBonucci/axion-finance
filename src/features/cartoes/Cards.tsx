import { Projection } from "./Projection";
import "../financeiro/components/planning.css";
import { CreditCard } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import ConfirmAction from "@/components/ui/ConfirmAction";
import { Bank, bankColor } from "@/features/financeiro/components/Bank";
import type { Plan } from "@/features/financeiro/components/Tools";
import type { Catalog } from "@/features/financeiro/domain/catalog";
import { defaults } from "@/features/financeiro/domain/catalog";
import type { Entry } from "@/features/financeiro/domain/ledger";
import { parseMoney } from "@/features/financeiro/domain/ledger";
import { type Card, invoices, type Purchase, reconcile } from "@/features/financeiro/domain/planning";
import { useLanguage } from "@/i18n/language";

function example() {
  const date = new Date().toLocaleDateString("sv-SE");
  const card = { id: "test", name: "Cartão de teste", close: 25, due: 5, limit: 200000, account: "Carteira" };
  const purchases = [{ id: "sample", card: card.id, title: "Fone de ouvido", category: "Lazer", date, cents: 30000, count: 3 }];
  return { all: reconcile([], card, purchases), catalog: { ...defaults, cards: [card], purchases } as Catalog };
}
export default function Cards(props: Plan) {
  const [demo, setDemo] = useState<{ all: Entry[]; catalog: Catalog } | null>(null);
  return (
    <>
      <div className="tools">
        <h2>{demo ? "Demonstração · dados temporários" : "Meus cartões"}</h2>
        <button type="button" className="pos" onClick={() => setDemo(demo ? null : example())}>
          {demo ? "Encerrar simulação" : "Testar sem salvar"}
        </button>
      </div>
      {demo ? (
        <Workspace key="sample" demo {...demo} format={props.format} write={(all, catalog) => setDemo({ all, catalog })} />
      ) : (
        <Workspace key="live" {...props} />
      )}
    </>
  );
}
function Workspace({ all, catalog, write, format, demo }: Plan & { demo?: boolean }) {
  const { t } = useLanguage();
  const cards = catalog.cards ?? [],
    purchases = catalog.purchases ?? [];
  const [selected, pick] = useState("");
  const card = cards.find((c) => c.id === selected) ?? cards[0];
  const [error, warn] = useState("");
  const today = new Date().toLocaleDateString("sv-SE");
  const bills = card ? invoices(card, purchases) : [];
  const used = 0 - all.filter((e) => card && e.card === card.id && !e.settled).reduce((n, e) => n + e.cents, 0);
  function update(c: Card, items: Purchase[], remove = false) {
    try {
      const next = reconcile(all, c, items);
      write(next, {
        ...catalog,
        account: remove ? catalog.account : [...new Set([...catalog.account, c.account])],
        cards: [...cards.filter((v) => v.id !== c.id), ...(remove ? [] : [c])],
        purchases: items,
      });
      pick(remove ? "" : c.id);
      warn("");
      return true;
    } catch (e) {
      warn(e instanceof Error ? e.message : "Não foi possível salvar.");
      return false;
    }
  }
  return (
    <div className="ax-stack">
      <div className="banner">
        <h1>Cartões de crédito</h1>
        <p>Registre compras, simule parcelas e acompanhe o limite e as faturas de cada cartão. Confira as próximas cobranças antes de assumir uma nova parcela.</p>
      </div>
      <section className="ax-box">
        <div className="ax-line">
          {cards.map((c) => (
            <button
              type="button"
              key={c.id}
              aria-pressed={c.id === card.id}
              onClick={() => {
                pick(c.id);
                warn("");
              }}
            >
              <CreditCard style={{ color: bankColor(c.issuer || c.name) }} />
              {c.name}
              {c.issuer && c.issuer !== c.name && <Bank name={c.issuer} />}
            </button>
          ))}
        </div>
        <details open={!card} key={card?.id ?? "first"}>
          <summary className="card-add">{t("Novo cartão")}</summary>
          <small>Use apenas um apelido. Nunca informe o número do cartão ou o código de segurança.</small>
          <p>{demo ? "Nada será salvo. Saia da simulação para descartar os dados." : "As faturas serão adicionadas às contas a pagar."}</p>
          <CardForm accounts={catalog.account} submit={(c) => update(c, purchases)} />
        </details>
        {card && (
          <details key={`edit${card.id}`}>
            <summary>Editar cartão</summary>
            <CardForm card={card} accounts={catalog.account} submit={(c) => update(c, purchases)} />
            {!bills.length && (
              <ConfirmAction title="Excluir cartão?" item={card.name} message="O cartão será removido." onConfirm={() => update(card, purchases, true)}>
                Excluir cartão
              </ConfirmAction>
            )}
          </details>
        )}
        {error && (
          <p role="alert" className="neg">
            {error}
          </p>
        )}
      </section>
      {card && (
        <>
          <div className="ax-columns">
            <section className="ax-box ax-plastic" style={{ borderTop: `3px solid ${bankColor(card.issuer || card.name)}` }}>
              <h2>
                <CreditCard />
                {card.name}
                {card.issuer && <Bank name={card.issuer} />}
              </h2>
              <small>
                {t("Pagamento")} · {card.account} · Fecha dia {card.close} · Vence dia {card.due}
              </small>
              <h3>Limite disponível</h3>
              <strong>{format(card.limit - used)}</strong>
              <progress max={card.limit} value={used} />
              <p>
                {format(used)} utilizados de {format(card.limit)}
              </p>
            </section>
            <section className="ax-box">
              <h2>Nova compra</h2>
              <form
                key={card.id}
                className="ax-fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const data = new FormData(form);
                  const get = (k: string) => String(data.get(k)).trim();
                  const item = {
                    id: crypto.randomUUID(),
                    card: card.id,
                    title: get("title"),
                    date: get("date"),
                    cents: parseMoney(get("amount")),
                    count: Number(get("count")),
                    category: get("category"),
                  };
                  if (!item.title || !item.cents) return warn("Confira a descrição e o valor.");
                  if (update(card, [item, ...purchases])) form.reset();
                }}
              >
                <label>
                  Descrição
                  <input name="title" required maxLength={75} />
                </label>
                <label>
                  Total (R$)
                  <input required name="amount" inputMode="decimal" />
                </label>
                <label>
                  Data
                  <input type="date" name="date" required min="1900-01-01" max={today} defaultValue={today} />
                </label>
                <label>
                  Parcelas
                  <input name="count" type="number" min="1" max="60" defaultValue="1" required />
                </label>
                <label>
                  Categoria
                  <select name="category">
                    {catalog.expense.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <button className="new" type="submit">
                  Registrar compra
                </button>
              </form>
              <small>Compras até o dia de fechamento entram na fatura atual. A baixa é feita em Contas a pagar.</small>
            </section>
          </div>
          <Projection key={card.id} card={card} purchases={purchases} all={all} today={today} used={used} format={format} />
          <section className="ax-box">
            <h2>Faturas e projeções</h2>
            {!bills.length && <p>Nenhuma compra neste cartão.</p>}
            {bills.map((b) => {
              const paid = all.find((e) => e.id === b.id)?.settled;
              return (
                <details key={b.id}>
                  <summary>
                    {b.due.split("-").reverse().join("/")} · {format(-b.cents)} ·{" "}
                    {paid ? "Paga" : b.due < today ? "Vencida" : b.close < today ? "Fechada" : "Em aberto"}
                  </summary>
                  <p>Fechamento em {b.close.split("-").reverse().join("/")}</p>
                  {b.items.map((i) => (
                    <div className="ax-line" key={i.id}>
                      {i.title} · {i.category}
                      <b>{format(-i.cents)}</b>
                    </div>
                  ))}
                  {demo ? (
                    <button
                      className="pos"
                      type="button"
                      onClick={() =>
                        write(
                          all.map((e) => (e.id === b.id ? { ...e, settled: !paid, date: paid ? b.due : today } : e)),
                          catalog,
                        )
                      }
                    >
                      {paid ? "Desfazer pagamento" : "Simular pagamento"}
                    </button>
                  ) : (
                    <Link className="pos" href="/contas?mes=todos">
                      Ver contas a pagar →
                    </Link>
                  )}
                </details>
              );
            })}
          </section>
          <section className="ax-box">
            <h2>Compras</h2>
            {purchases
              .filter((p) => p.card === card.id)
              .map((p) => (
                <div className="ax-line" key={p.id}>
                  {p.date.split("-").reverse().join("/")} · {p.title} · {p.count}x · {format(p.cents)}
                  <ConfirmAction
                    title="Excluir compra?"
                    item={p.title}
                    message="As faturas em aberto serão recalculadas."
                    onConfirm={() =>
                      update(
                        card,
                        purchases.filter((v) => v.id !== p.id),
                      )
                    }
                  >
                    Excluir
                  </ConfirmAction>
                </div>
              ))}
          </section>
        </>
      )}
    </div>
  );
}
function CardForm({ card, accounts, submit }: { card?: Card; accounts: string[]; submit: (c: Card) => boolean }) {
  const { t } = useLanguage();
  const [error, warn] = useState("");
  const [issuer, setIssuer] = useState(card?.issuer || (card?.account === "Carteira" ? "" : card?.account) || "");
  const [custom, customize] = useState(false);
  const banks = Array.from(
    new Set([
      "Caixa",
      "Santander",
      "Bradesco",
      "Banco do Brasil",
      "Itaú",
      "Nubank",
      "Inter",
      "Mercado Pago",
      "C6 Bank",
      "Sicredi",
      "Sicoob",
      ...accounts.filter((a) => a !== "Carteira"),
      ...(card?.issuer ? [card.issuer] : []),
    ]),
  );
  return (
    <form
      className="ax-fields"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const get = (k: string) => String(data.get(k)).trim();
        const c = {
          id: card?.id ?? crypto.randomUUID(),
          issuer: issuer.trim(),
          name: get("name") || issuer.trim(),
          account:
            get("account") === ":issuer:"
              ? (accounts.find((a) => a.localeCompare(issuer.trim(), "pt-BR", { sensitivity: "base" }) === 0) ?? issuer.trim())
              : get("account"),
          limit: parseMoney(get("limit")),
          close: Number(get("close")),
          due: Number(get("due")),
        };
        if (!c.issuer || c.issuer.toLowerCase() === "sem conta" || /\d{8}/.test(c.issuer.replace(/\D/g, ""))) return warn("Informe apenas o nome do banco.");
        if (!c.limit || !c.name || /\d{12}/.test(c.name.replace(/\D/g, ""))) return warn("Confira o limite e use apenas um apelido.");
        warn("");
        if (submit(c) && !card) {
          setIssuer("");
          customize(false);
          e.currentTarget.reset();
        }
      }}
    >
      <label>
        {t("Banco emissor")}
        <select
          required
          value={custom ? ":custom:" : issuer}
          onChange={(e) => {
            const other = e.target.value === ":custom:";
            customize(other);
            setIssuer(other ? "" : e.target.value);
          }}
        >
          <option value="">{t("Selecione o banco")}</option>
          {banks.map((b) => (
            <option key={b}>{b}</option>
          ))}
          <option value=":custom:">{t("Outro banco")}</option>
        </select>
      </label>
      {custom && (
        <label>
          {t("Nome do banco")}
          <input required maxLength={35} autoComplete="off" value={issuer} onChange={(e) => setIssuer(e.target.value)} />
        </label>
      )}
      <label>
        {t("Apelido opcional")}
        <input placeholder={issuer || "Ex.: Platinum"} name="name" maxLength={35} defaultValue={card?.name} />
      </label>
      <label>
        Limite (R$)
        <input required name="limit" inputMode="decimal" defaultValue={card ? (card.limit / 100).toFixed(2) : ""} />
      </label>
      <label>
        Fechamento
        <input type="number" name="close" min="1" max="31" required defaultValue={card?.close ?? 25} />
      </label>
      <label>
        Vencimento
        <input type="number" name="due" min="1" max="31" required defaultValue={card?.due ?? 5} />
      </label>
      <label>
        {t("Conta para pagamento")}
        <select name="account" required defaultValue={card?.account ?? ":issuer:"}>
          <option value=":issuer:">{t("Mesmo banco emissor")}</option>
          {accounts.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <button type="submit" className="new">
        Salvar cartão
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
