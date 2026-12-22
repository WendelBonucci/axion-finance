import { ChartLine, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Landscape from "@/components/layout/Landscape";
import { AccountSelect } from "@/features/financeiro/components/Bank";
import type { Plan } from "@/features/financeiro/components/Tools";
import { period, realized } from "@/features/financeiro/domain/ledger";
import { indexOfMonth } from "@/features/financeiro/domain/planning";
import { useLanguage } from "@/i18n/language";
import { analyze, sheets } from "./model";

export default function Reports({ all, catalog, format, month, allDates }: Omit<Plan, "write"> & { month: number; allDates: boolean }) {
  const { t } = useLanguage();
  const [account, choose] = useState("");
  const [annual, group] = useState(false);
  const [error, report] = useState(false);
  const openings = catalog.openings ?? [];
  const months = [...realized(all).map((e) => indexOfMonth(e.date)), ...openings.map((o) => indexOfMonth(o.month))].filter(Number.isFinite);
  const first = months.length ? Math.min(...months) : month,
    last = months.length ? Math.max(...months) : month;
  const [whole, selectWhole] = useState(allDates);
  const [lower, start] = useState(period(allDates ? first : Math.max(22800, month - 11)));
  const [upper, end] = useState(period(allDates ? last : month));
  const from = whole ? period(first) : lower,
    to = whole ? period(last) : upper;
  const min = indexOfMonth(from),
    max = indexOfMonth(to);
  const valid = !!from && !!to && min <= max && min >= 22800 && max < 36000;
  const data = analyze(all, openings, account, valid ? min : month, valid ? max : month);
  const rows = annual ? data.years : data.months;
  const range = `${from.split("-").reverse().join("/")} - ${to.split("-").reverse().join("/")}`;
  const curve = [{ label: t("Saldo inicial"), balance: data.start }, ...rows];
  const axis = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
  const delta = data.balance - data.start;
  async function download(type: "pdf" | "xlsx") {
    try {
      report(false);
      const { exportFile } = await import("./export");
      exportFile(type, sheets(data, range, account || "Todas as contas"), `Axion-${from}-${to}`);
    } catch {
      report(true);
    }
  }
  return (
    <div className="ax-stack ax-plans">
      <div className="banner">
        <Landscape />
        <h1>{t("Relatórios")}</h1>
        <p>{t("Compare receitas, despesas e o saldo das suas contas. Analise a evolução mensal, identifique os maiores gastos e exporte os resultados em PDF ou Excel.")}</p>
      </div>
      <section className="ax-box">
        <div className="ax-fields">
          <label htmlFor="report-bank">
            {t("Banco ou carteira")}
            <AccountSelect id="report-bank" accounts={catalog.account} value={account} filter={choose} />
          </label>
          <label>
            {t("De")}
            <input
              type="month"
              min="1900-01"
              max="2999-12"
              value={from}
              onChange={(e) => {
                end(to);
                selectWhole(false);
                start(e.target.value);
              }}
            />
          </label>
          <label>
            {t("Até")}
            <input
              type="month"
              min="1900-01"
              max="2999-12"
              value={to}
              onChange={(e) => {
                start(from);
                selectWhole(false);
                end(e.target.value);
              }}
            />
          </label>
        </div>
        <div className="ax-line">
          <button
            type="button"
            aria-pressed={whole}
            onClick={() => {
              selectWhole(true);
              start(period(first));
              end(period(last));
            }}
          >
            {t("Mostrar todas as datas")}
          </button>
          <button
            type="button"
            onClick={() => {
              selectWhole(false);
              start(period(Math.max(22800, month - 11)));
              end(period(month));
            }}
          >
            12 {t("meses")}
          </button>
          <button type="button" disabled={!valid} onClick={() => download("pdf")}>
            <FileText />
            PDF
          </button>
          <button type="button" disabled={!valid} onClick={() => download("xlsx")}>
            <FileSpreadsheet />
            Excel
          </button>
        </div>
        {error && <p role="alert">{t("Falha na exportação.")}</p>}
      </section>
      {!valid ? (
        <p role="alert">{t("Confira o período selecionado.")}</p>
      ) : (
        <>
          <div className="metrics">
            {[
              [t("Saldo final"), format(data.balance)],
              [t("Resultado"), format(data.net)],
              [t("Economia"), data.saving === null ? "—" : `${data.saving.toLocaleString("pt-BR")}%`],
              [t("Gasto médio mensal"), format(data.average)],
            ].map(([k, v]) => (
              <section key={k}>
                <h3>{k}</h3>
                <strong>{v}</strong>
              </section>
            ))}
          </div>
          <section className="ax-box">
            <div className="vd-between">
              <h2>
                <ChartLine />
                {t("Evolução do saldo")}
              </h2>
              <div className="ax-line">
                {["Mensal", "Anual"].map((key, i) => (
                  <button key={key} type="button" aria-pressed={annual === !!i} onClick={() => group(!!i)}>
                    {t(key)}
                  </button>
                ))}
              </div>
            </div>
            <small>{t("Patrimônio em contas cadastradas. Apenas valores realizados, com saldos iniciais.")}</small>
            <div className="vd-between">
              <b className="pos">
                {t("Receitas")} · {format(data.income)}
              </b>
              <b className="neg">
                {t("Despesas")} · {format(data.expense)}
              </b>
            </div>
            <div className="balance-plot">
              <div className="vd-between">
                <div>
                  <small>{t("Saldo final")}</small>
                  <strong>{format(data.balance)}</strong>
                </div>
                <span className={delta < 0 ? "neg" : "pos"}>
                  {delta > 0 ? "+" : ""}
                  {format(delta)} · {t("Variação")}
                </span>
              </div>
              <div className="balance-canvas">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={curve} margin={{ top: 14, right: 15, bottom: 6, left: 0 }}>
                    <defs>
                      <linearGradient id="balance-gradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="var(--mint)" stopOpacity={0.42} />
                        <stop offset="1" stopColor="var(--mint)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="4 6" stroke="var(--border)" />
                    <XAxis
                      dataKey="label"
                      minTickGap={22}
                      tickMargin={10}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    />
                    <YAxis
                      tickFormatter={(n: number) => axis.format(n / 100)}
                      width={55}
                      tickCount={5}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    />
                    <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
                    <Tooltip
                      formatter={(v) => [format(Number(v)), t("Saldo final")]}
                      contentStyle={{
                        borderRadius: 12,
                        background: "var(--card)",
                        border: "1px solid var(--border)",
                        boxShadow: "0 8px 22px #0002",
                        fontSize: 12,
                      }}
                      cursor={{ stroke: "var(--mint)", strokeDasharray: "3 4" }}
                    />
                    <Area
                      dataKey="balance"
                      type="monotone"
                      stroke="var(--mint)"
                      strokeWidth={3}
                      fill="url(#balance-gradient)"
                      isAnimationActive={false}
                      dot={curve.length <= 16 ? { r: 3, strokeWidth: 2, fill: "var(--card)" } : false}
                      activeDot={{ r: 6, stroke: "var(--card)", strokeWidth: 3 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="vd-between">
              <small>
                {curve[0].label} · {format(data.start)}
              </small>
              <small>
                {rows.at(-1)?.label} · {format(data.balance)}
              </small>
            </div>
            <div className="ax-scroll">
              {[...rows].reverse().map((r) => (
                <div className="ax-report-row" key={r.label}>
                  <b>{r.label}</b>
                  {[r.income, r.expense, r.net, r.balance].map((n, i) => (
                    <span key={["in", "out", "net", "end"][i]}>
                      <small>{t(["Receitas", "Despesas", "Resultado", "Saldo final"][i])}</small>
                      {format(n)}
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <small>
              {t("A média inclui meses sem gastos. A economia é o resultado dividido pelas receitas. Transferências não entram nas receitas ou despesas.")}
            </small>
          </section>
          <section className="ax-box">
            <h2>{t("Maiores despesas")}</h2>
            {!data.top.length && <p>{t("Sem despesas no período.")}</p>}
            {data.top.map((e) => (
              <div className="vd-between" key={e.id}>
                <div>
                  <b>{e.title}</b>
                  <p>
                    {e.date.split("-").reverse().join("/")} · {e.category} · {e.account || t("Sem conta")}
                  </p>
                </div>
                <b className="neg">{format(-e.cents)}</b>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
