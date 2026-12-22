import { ArrowLeftRight, ChartLine, History, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PeriodProps } from "@/components/ui/PeriodFilter";
import { period as monthKey, parseMoney } from "@/features/financeiro/domain/ledger";
import { useLanguage } from "@/i18n/language";
import { apiFetch } from "@/lib/firebase/client";
import Alerts from "./Alerts";
import "./exchange.css";

const pairs = ["USD", "EUR"] as const;
type Code = "USD" | "EUR" | "BRL";
type Rate = Record<Code, number> & { date: string };
const colors = { USD: "#50cf89", EUR: "#86a9db" };
const price = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 4, maximumFractionDigits: 4 });
const date = (s: string) => s.split("-").reverse().join("/");
const delta = (n: number, p: number) => (n / p - 1).toLocaleString("pt-BR", { style: "percent", signDisplay: "exceptZero", minimumFractionDigits: 2 });
const cache = "vt-ecb-v1";
export default function Exchange({ allDates, change, month }: PeriodProps) {
  const { t: tr } = useLanguage();

  const [data, set] = useState<Rate[]>([]);
  const [busy, loading] = useState(true),
    [failed, fail] = useState(false);
  const [days, period] = useState(30),
    [limit, more] = useState(7);
  const [base, from] = useState<Code>("USD"),
    [target, to] = useState<Code>("BRL"),
    [amount, input] = useState("100");
  const [focus, choose] = useState("Ambas");
  const pending = useRef(false);
  const refresh = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    loading(true);
    try {
      const response = await apiFetch("/api/cambio", { cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw Error();
      const list = await response.json();
      if (!Array.isArray(list) || list.length < 2) throw Error();
      set(list);
      fail(false);
      try {
        localStorage.setItem(cache, JSON.stringify(list));
      } catch {}
    } catch {
      fail(true);
    } finally {
      pending.current = false;
      loading(false);
    }
  }, []);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(cache) || "[]");
      if (Array.isArray(saved) && saved.length > 1 && saved.every((r) => r.USD > 0 && r.EUR > 0 && typeof r.date === "string")) set(saved);
    } catch {}
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 3600000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  const last = data.at(-1),
    prev = data.at(-2);
  const duration = allDates ? tr("Todas as datas") : `${days} ${tr("dias")}`;
  const rows = allDates ? data : last ? data.filter((r) => Date.parse(last.date) - Date.parse(r.date) < days * 86400000) : [];
  const units = parseMoney(amount) / 100;
  const codes = (code: Code, side: boolean) => (
    <select
      aria-label={side ? "Moeda de origem" : "Moeda de destino"}
      value={code}
      onChange={(e) => {
        const next = e.target.value as Code;
        if (side) {
          if (next === target) to(base);
          from(next);
        } else {
          if (next === base) from(target);
          to(next);
        }
      }}
    >
      {["BRL", ...pairs].map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  );
  return (
    <div className="fx">
      <div className="fx-top">
        <div>
          <h1>{tr("Câmbio")}</h1>
          <p>{tr("Acompanhe o dólar e o euro e converta valores em reais. Consulte o histórico das cotações e defina alertas para os valores que deseja acompanhar.")}</p>
          <p>
            {tr("Referência diária do BCE via Frankfurter")} {last && ` · ${date(last.date)}`}
          </p>
        </div>
        <button type="button" className="new" disabled={busy} onClick={refresh}>
          <RefreshCw />
          {busy ? "Consultando…" : tr("Atualizar")}
        </button>
      </div>
      {failed && <p role="alert">Não foi possível atualizar. {last ? "Exibindo a última consulta salva." : "Tente novamente em instantes."}</p>}
      {last && prev && (
        <>
          <Alerts last={last} />
          <div className="quotes">
            {pairs.map((code) => {
              const values = rows.map((r) => r[code]);
              return (
                <section key={code} style={{ borderTop: `2px solid ${colors[code]}` }}>
                  <div className="fx-top">
                    <h2>
                      <b style={{ color: colors[code] }}>{code === "USD" ? "$" : "€"}</b>
                      {code === "USD" ? tr("Dólar americano") : "Euro"}
                    </h2>
                    <small>{code} / BRL</small>
                  </div>
                  <div className="rate">
                    <strong>{price(last[code])}</strong>
                    <span className={last[code] >= prev[code] ? "pos" : "neg"}>{delta(last[code], prev[code])}</span>
                  </div>
                  <small>
                    {tr("Anterior ·")} {price(prev[code])} em {date(prev.date)}
                  </small>
                  <div className="bounds">
                    <span>
                      {tr("Mínima ·")} {duration}
                      <b>{price(Math.min(...values))}</b>
                    </span>
                    <span>
                      {tr("Máxima ·")} {duration}
                      <b>{price(Math.max(...values))}</b>
                    </span>
                  </div>
                </section>
              );
            })}
          </div>
          <div className="fx-main">
            <section>
              <div className="fx-top">
                <h2>
                  <ChartLine />
                  {tr("Evolução em reais")}
                </h2>
                <div className="ranges">
                  {[7, 30, 90, 180, 365, 0].map((n) => (
                    <button
                      type="button"
                      key={n}
                      aria-pressed={allDates ? n === 0 : days === n}
                      onClick={() => {
                        if (!n) change("todos");
                        else {
                          if (allDates) change(monthKey(month));
                          period(n);
                        }
                        more(7);
                      }}
                    >
                      {!n ? tr("Mostrar todas as datas") : n === 365 ? tr("1 ano") : `${n}d`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="ranges">
                {["Ambas", ...pairs].map((v) => (
                  <button type="button" key={v} aria-pressed={focus === v} onClick={() => choose(v)}>
                    {tr(v)}
                  </button>
                ))}
              </div>
              <div className="fx-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={rows} margin={{ left: 0, right: 10, top: 15, bottom: 0 }}>
                    <defs>
                      {pairs.map((c) => (
                        <linearGradient key={c} id={`fill${c}`} x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor={colors[c]} stopOpacity={0.33} />
                          <stop offset="100%" stopColor={colors[c]} stopOpacity={0} />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid vertical={false} stroke="#303235" strokeDasharray="4 5" />
                    <XAxis dataKey="date" minTickGap={25} tickFormatter={(s) => date(s).slice(0, 5)} stroke="#aeb2b6" axisLine={false} tickLine={false} />
                    <YAxis
                      width={49}
                      domain={["auto", "auto"]}
                      tickFormatter={(n) => Number(n).toFixed(3).replace(".", ",")}
                      stroke="#aeb2b6"
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      labelFormatter={(s) => date(String(s))}
                      formatter={(n) => price(Number(n))}
                      contentStyle={{ background: "#1b1c1f", border: "1px solid #303235", borderRadius: 12 }}
                    />
                    {pairs
                      .filter((c) => focus === "Ambas" || focus === c)
                      .map((c) => (
                        <Area key={c} dataKey={c} stroke={colors[c]} strokeWidth={2.6} fill={`url(#fill${c})`} dot={false} isAnimationActive={false} />
                      ))}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
            <section className="converter">
              <h2>
                <ArrowLeftRight />
                {tr("Conversor")}
              </h2>
              <label htmlFor="fx-amount">Valor de origem</label>
              <div>
                <input id="fx-amount" inputMode="decimal" value={amount} onChange={(e) => input(e.target.value)} />
                {codes(base, true)}
              </div>
              <button
                type="button"
                aria-label="Inverter moedas"
                onClick={() => {
                  from(target);
                  to(base);
                }}
              >
                <ArrowLeftRight />
              </button>
              <label htmlFor="fx-result">{tr("Equivalente")}</label>
              <div>
                <output id="fx-result">
                  {units ? ((units * last[base]) / last[target]).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}
                </output>
                {codes(target, false)}
              </div>
              <p>
                1 {base} = {(last[base] / last[target]).toFixed(4).replace(".", ",")} {target}
              </p>
              <small>{units ? tr("Referência sem impostos ou tarifas.") : "Informe um valor positivo com até duas casas decimais."}</small>
            </section>
          </div>
          <section>
            <h2>
              <History />
              {tr("Histórico ·")} {duration}
            </h2>
            <div className="fx-row">
              <span>{tr("Data")}</span>
              <span className="pos">USD / BRL</span>
              <span style={{ color: colors.EUR }}>EUR / BRL</span>
            </div>
            {[...rows]
              .reverse()
              .slice(0, limit)
              .map((r) => (
                <div className="fx-row" key={r.date}>
                  <span>{date(r.date)}</span>
                  <b>{price(r.USD)}</b>
                  <b>{price(r.EUR)}</b>
                </div>
              ))}
            {rows.length > limit && (
              <button type="button" className="pos" onClick={() => more(limit + 20)}>
                {tr("Ver mais datas")}
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
