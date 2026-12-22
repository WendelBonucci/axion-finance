import Link from "next/link";
import { useState } from "react";
import { dayKey, type EventItem, key } from "@/features/agenda/model";
import { useAssistant } from "@/features/assistente/Steve";
import { apiFetch, firebaseClient, preview } from "@/lib/firebase/client";
import { useStore } from "@/providers/store";
import { period, realized, totals } from "../domain/ledger";
import type { Plan } from "./Tools";

export function useCardOrder() {
  const { uid } = useAssistant();
  const storage = `ax:dashboard:${uid}`;
  const [order, set] = useState<number[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(storage) ?? "null");
      if (Array.isArray(ids) && ids.length === 4 && [0, 1, 2, 3].every((n) => ids.includes(n))) return ids;
    } catch {}
    return [0, 1, 2, 3];
  });
  const [sorting, toggle] = useState(false);
  function move(i: number, d: number) {
    const next = order.slice();
    next.splice(i + d, 0, ...next.splice(i, 1));
    set(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {}
  }
  return { order, move, sorting, toggle };
}

export function Pulse({ all, month, format, hidden }: { month: number; hidden: boolean } & Pick<Plan, "all" | "format">) {
  const store = useStore();
  const [answer, set] = useState({ prompt: "", text: "" });
  const [busy, wait] = useState(false);
  const now = new Date();
  const today = dayKey(now);
  const booked = realized(all);
  const current = totals(booked, month),
    previous = totals(booked, month - 1);
  const savings = current.revenue ? Math.round((current.result * 100) / current.revenue) : null;
  const pending = all.filter((r) => r.due && !r.settled);
  const bills = pending.filter((r) => r.cents < 0).sort((a, b) => a.date.localeCompare(b.date));
  let events: EventItem[] = [];
  let failed = false;
  try {
    const data = JSON.parse(store.getItem(key) ?? "[]");
    events = data
      .filter((e: EventItem) => !e.done && Date.parse(e.starts) >= now.getTime())
      .sort((a: EventItem, b: EventItem) => a.starts.localeCompare(b.starts));
  } catch {
    failed = true;
  }
  const prompt = `Escreva um resumo em duas frases com uma sugestão prática sobre estes totais já calculados em reais. Sem consultar histórico ou criar propostas. Mês ${period(month)}: receitas ${format(current.revenue)}, despesas ${format(current.expense)}, resultado ${format(current.result)}. Resultado do mês anterior ${format(previous.result)}.`;
  async function analyze() {
    wait(true);
    try {
      const token = await firebaseClient().auth.currentUser?.getIdToken();
      if (!token) throw Error();
      const response = await apiFetch("/api/chat", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", content: prompt }] }),
        signal: AbortSignal.timeout(24000),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!data.reply || data.query || data.proposals?.length) throw Error();
      set({ prompt, text: data.reply });
    } catch {
      set({
        prompt,
        text: `IA indisponível. Resultado do mês: ${format(current.result)} · Variação frente ao anterior: ${format(current.result - previous.result)}.`,
      });
    } finally {
      wait(false);
    }
  }
  return (
    <div className="ax-columns">
      <section className="ax-box">
        <h2>Saúde financeira · {period(month).split("-").reverse().join("/")}</h2>
        {hidden ? (
          <small>Valores ocultos</small>
        ) : (
          <>
            <strong className={current.result < 0 ? "neg" : "pos"}>
              {savings === null ? (current.expense ? "Despesas sem receita" : "Sem movimentações") : `${savings}% de margem`}
            </strong>
            <small>Receitas menos despesas, divididas pelas receitas. {current.result < 0 ? "Gastos acima das entradas." : ""}</small>
            <p>Variação frente ao mês anterior</p>
            <div className="ax-line">
              <span>Receitas {format(current.revenue - previous.revenue)}</span>
              <span>Despesas {format(current.expense - previous.expense)}</span>
            </div>
            {!preview && (
              <>
                <div className="ax-line">
                  <button type="button" disabled={busy || !current.rows.length} onClick={analyze}>
                    {busy ? "Analisando…" : "Gerar resumo com IA"}
                  </button>
                  <small>Envia apenas totais mensais à Groq.</small>
                </div>
                {answer.prompt === prompt && <p aria-live="polite">{answer.text}</p>}
              </>
            )}
          </>
        )}
      </section>
      <section className="ax-box">
        <h2>Próximos vencimentos</h2>
        {!bills.length && <small>Nenhuma conta a pagar pendente.</small>}
        {bills.slice(0, 3).map((r) => (
          <Link className="ax-line" href="/contas" key={r.id}>
            <span className={String(r.due) < today ? "neg" : "pos"}>{r.due?.split("-").reverse().join("/")}</span>
            {r.title}
            <b>{format(-r.cents)}</b>
          </Link>
        ))}
        <h2>Agenda</h2>
        {!events.length && <small>{failed ? "Agenda indisponível." : "Sem compromissos futuros."}</small>}
        {events.slice(0, 3).map((e) => (
          <Link className="ax-line" href="/agenda" key={e.id}>
            <span className="pos">{new Date(e.starts).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
            {e.title}
          </Link>
        ))}
      </section>
    </div>
  );
}
