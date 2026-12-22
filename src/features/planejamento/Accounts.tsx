"use client";
import { useState } from "react";
import { Bank } from "../financeiro/components/Bank";
import Manager from "../financeiro/components/Manager";
import OpeningBalance from "../financeiro/components/OpeningBalance";
import { Tools } from "../financeiro/components/Tools";
import { revise } from "../financeiro/domain/catalog";
import { realized } from "../financeiro/domain/ledger";
import { useLedger } from "../financeiro/useLedger";
import { balanceAt, Page } from "./shared";
export default function Accounts() {
  const l = useLedger();
  const [manage, open] = useState(false);
  if (l.locked) return <output>{l.error}</output>;
  const now = new Date(),
    today = now.toLocaleDateString("sv-SE"),
    month = now.getFullYear() * 12 + now.getMonth();
  const { all, catalog, write, format } = l;
  const balances = (account = "") => balanceAt(all, catalog.openings ?? [], today, account);
  const names = all.some((e) => !e.account && (!e.due || e.settled)) ? [...catalog.account, "Sem conta"] : catalog.account;
  return (
    <Page title="Minhas contas" description="Gerencie bancos e carteiras, confira os saldos de hoje e transfira valores entre contas. Confira o saldo individual antes de movimentar dinheiro entre bancos sem alterar suas receitas.">
      <section className="ax-box">
        <div className="ax-line">
          <span>Saldo consolidado</span>
          <strong className={balances() < 0 ? "neg" : "pos"}>{format(balances())}</strong>
        </div>
        <div className="ax-line">
          <button type="button" onClick={() => open(true)}>
            Gerenciar contas
          </button>
          <OpeningBalance
            month={month}
            selected=""
            accounts={catalog.account}
            openings={catalog.openings ?? []}
            entries={realized(all)}
            disabled={false}
            save={(openings) => write(all, { ...catalog, openings })}
          />
        </div>
      </section>
      {manage && (
        <Manager
          initial="account"
          catalog={catalog}
          close={() => open(false)}
          apply={(group, old, name) => {
            const updated = revise(all, catalog, group, old, name);
            write(updated.entries, updated.catalog);
          }}
        />
      )}
      <div className="shelf">
        {names.map((name) => (
          <section className="ax-box" key={name}>
            <h2>
              <Bank name={name} />
            </h2>
            <strong>{format(balances(name))}</strong>
            <details>
              <summary>Últimos movimentos</summary>
              {realized(all)
                .filter((e) => (e.account || "Sem conta") === name && e.date <= today)
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 5)
                .map((r) => (
                  <div className="ax-line" key={r.id}>
                    <span>{r.title}</span>
                    <b>{format(r.cents)}</b>
                  </div>
                ))}
              <small>Até cinco registros realizados.</small>
            </details>
          </section>
        ))}
      </div>
      <Tools {...l} month={month} mode="transfer" />
    </Page>
  );
}
