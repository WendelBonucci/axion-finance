"use client";
import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/providers/store";
import { dayKey, type EventItem, key, monthDays } from "../agenda/model";
import { useProfile } from "../configuracoes/useProfile";
import { useLedger } from "../financeiro/useLedger";
import { billingDate, subscription } from "./model";
import { br, money, Page, useList } from "./shared";

const kinds = { Pagar: "#ed7a92", Receber: "#4acb90", Agenda: "#889ef4", Assinatura: "#e6ab5b" };
type Line = { id: string; title: string; date: string; kind: keyof typeof kinds; status: string; href: string; cents?: number };
export default function Calendar() {
  const store = useStore();
  const l = useLedger();
  const { profile } = useProfile();
  const plans = useList("ax-subscriptions", subscription);
  const today = dayKey(new Date());
  const [month, show] = useState(today.slice(0, 7));
  const [selected, pick] = useState("");
  const [filter, set] = useState("");
  const [pending, only] = useState(false);
  if (l.locked) return <output>{l.error}</output>;
  const days = monthDays(new Date(`${month}-01T12:00`), profile.week);
  const rows: Line[] = [];
  for (const r of l.all) {
    if (!r.due?.startsWith(month) || (pending && r.settled)) continue;
    rows.push({
      id: `bill${r.id}`,
      date: r.due,
      title: r.title,
      cents: r.cents,
      kind: r.cents < 0 ? "Pagar" : "Receber",
      status: r.settled ? "Liquidada" : r.due < today ? "Vencida" : "Pendente",
      href: "/contas",
    });
  }
  let error = "";
  try {
    const events: EventItem[] = JSON.parse(store.getItem(key) || "[]");
    for (const e of events) {
      const d = new Date(e.starts);
      const date = dayKey(d);
      if (!date.startsWith(month) || (pending && e.done)) continue;
      rows.push({
        id: `event${e.id}`,
        date,
        title: e.title,
        kind: "Agenda",
        status: d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) + (e.done ? " · Concluído" : ""),
        href: "/agenda",
      });
    }
  } catch {
    error = "Agenda indisponível.";
  }
  for (const s of plans.items) {
    const date = billingDate(s, month);
    if (date && (!pending || date >= today))
      rows.push({ id: `plan${s.id}`, date, title: s.name, kind: "Assinatura", status: "Previsão", cents: -s.cents, href: "/assinaturas" });
  }
  const visible = rows.filter((r) => !filter || filter === r.kind).sort((a, b) => a.date.localeCompare(b.date) || a.status.localeCompare(b.status));
  const list = visible.filter((r) => !selected || selected === r.date);
  function change(m: string) {
    show(m);
    pick("");
  }
  return (
    <Page title="Calendário financeiro" description="Escolha um dia para consultar vencimentos, recebimentos, compromissos e renovações previstas. Use essa visão para planejar os dias em que há mais contas a pagar.">
      <div className="ax-columns">
        <section className="ax-box">
          <div className="ax-line">
            <input
              type="month"
              aria-label="Mês"
              value={month}
              min="1900-01"
              max="2999-12"
              onChange={(e) => {
                if (e.target.validity.valid && e.target.value) change(e.target.value);
              }}
            />
            <button
              type="button"
              onClick={() => {
                show(today.slice(0, 7));
                pick(today);
              }}
            >
              Hoje
            </button>
            <button type="button" onClick={() => pick("")}>
              Mês inteiro
            </button>
          </div>
          <div className="month-grid">
            {days.slice(0, 7).map((d) => (
              <small key={d.getDay()}>{d.toLocaleDateString("pt-BR", { weekday: "short" })}</small>
            ))}
            {days.map((d) => {
              const date = dayKey(d);
              if (!date.startsWith(month)) return <span key={date} />;
              const events = visible.filter((r) => r.date === date);
              return (
                <button
                  key={date}
                  type="button"
                  aria-label={`${br(date)} · ${events.length} registros`}
                  aria-current={date === today ? "date" : undefined}
                  aria-pressed={date === selected}
                  onClick={() => pick(selected === date ? "" : date)}
                >
                  {d.getDate()}
                  <span>
                    {[...new Set(events.map((e) => e.kind))].map((k) => (
                      <i key={k} style={{ background: kinds[k] }} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="ax-line">
            {Object.entries(kinds).map(([k, color]) => (
              <button type="button" aria-pressed={filter === k} key={k} onClick={() => set(filter === k ? "" : k)}>
                <span style={{ background: color, width: 8, height: 8, borderRadius: "50%" }} />
                {k}
              </button>
            ))}
          </div>
          <label>
            <input type="checkbox" checked={pending} onChange={(e) => only(e.target.checked)} />
            Só pendências e próximas renovações
          </label>
        </section>
        <section className="ax-box calendar-list">
          <h2>
            {selected ? br(selected) : "Registros do mês"} · {list.length}
          </h2>
          {(plans.error || error) && <p role="alert">{plans.error || error}</p>}
          {!list.length && <small>Nenhum registro para esta seleção.</small>}
          {list.map((r) => (
            <Link className="ax-line" key={r.id} href={r.href}>
              <span>
                {r.title}
                <small>
                  {br(r.date)} · {r.kind} · {r.status}
                </small>
              </span>
              {r.cents !== undefined && <b className={r.cents < 0 ? "neg" : "pos"}>{money(r.cents)}</b>}
            </Link>
          ))}
        </section>
      </div>
    </Page>
  );
}
