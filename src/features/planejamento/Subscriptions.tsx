"use client";
import { subscription } from "./model";
import Registry from "./Registry";
import { money, Page, Stat, useList } from "./shared";
export default function Subscriptions() {
  const data = useList("ax-subscriptions", subscription);
  const active = data.items.filter((r) => r.active);
  const year = active.reduce((sum, r) => sum + (r.cents * 12) / r.cycle, 0);
  return (
    <Page title="Assinaturas" description="Acompanhe custos e renovações de serviços mensais ou anuais. Registre os pagamentos no Financeiro. Compare os custos recorrentes para decidir o que manter antes da próxima cobrança.">
      <div className="shelf">
        <Stat name="Serviços ativos" value={active.length} />
        <Stat name="Média mensal estimada" value={money(Math.round(year / 12))} />
        <Stat name="Custo anual estimado" value={money(year)} />
      </div>
      <Registry {...data} kind="plans" />
    </Page>
  );
}
