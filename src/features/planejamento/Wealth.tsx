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
    <Page title="Patrimônio" description="Veja seu patrimônio líquido somando bens e investimentos ao saldo das contas e descontando dívidas. Atualize os valores quando houver mudanças para manter o total em dia.">
      <div className="shelf">
        <Stat name="Patrimônio líquido" value={money(net)} />
        <Stat name="Saldo nas contas" value={money(balance)} />
        <Stat name="Bens, reservas e investimentos" value={money(assets)} />
        <Stat name="Dívidas cadastradas" value={money(debts)} />
      </div>
      <small>O saldo das contas já está incluído. Registre apenas valores adicionais e atualize as dívidas manualmente.</small>
      <Registry {...data} kind="wealth" />
    </Page>
  );
}
