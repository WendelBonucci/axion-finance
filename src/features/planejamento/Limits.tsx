"use client";
import { Tools } from "../financeiro/components/Tools";
import { useLedger } from "../financeiro/useLedger";
import { Page } from "./shared";
export default function Limits() {
  const l = useLedger();
  const now = new Date();
  return (
    <Page title="Orçamento" description="Defina um teto por categoria e acompanhe o quanto ainda pode gastar. Compare o gasto acumulado do mês com o limite e identifique onde ajustar o orçamento.">
      {l.locked ? <output>{l.error}</output> : <Tools {...l} month={now.getFullYear() * 12 + now.getMonth()} mode="budget" />}
    </Page>
  );
}
