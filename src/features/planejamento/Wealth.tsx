"use client";
import { useLedger } from "../financeiro/useLedger";
import { netWorth, wealth } from "./model";
import Registry from "./Registry";
import { balanceAt, money, Page, Stat, useList } from "./shared";
export default function Wealth() {
  const data = useList("ax-wealth", wealth);
  const l = useLedger();
  if (l.locked) return <output>{l.error}</output>;
  const balance = balanceAt(l.all, l.catalog.openings ?? [], new Date().toLocaleDateString("sv-SE"));
  const { assets, debts, net } = netWorth(data.items, balance);
  return (
    <Page
      title="Patrimônio"
      description="O saldo das contas já está incluído. Cadastre só valores adicionais e atualize as dívidas manualmente. Contas em aberto não entram automaticamente."
    >
      <div className="shelf">
        <Stat name="Patrimônio líquido" value={money(net)} />
        <Stat name="Saldo nas contas" value={money(balance)} />
        <Stat name="Bens, reservas e investimentos" value={money(assets)} />
        <Stat name="Dívidas cadastradas" value={money(debts)} />
      </div>
      <Registry {...data} kind="wealth" />
    </Page>
  );
}
