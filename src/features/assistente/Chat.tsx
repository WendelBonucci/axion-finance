"use client";

import type { User } from "firebase/auth";
import { MessageCircle, Paperclip, Send, X } from "lucide-react";
import { type FormEvent, memo, useEffect, useMemo, useRef, useState } from "react";
import { Mascot, mascotName } from "@/features/configuracoes/Mascot";
import { focuses } from "@/features/configuracoes/profile";
import { useProfile } from "@/features/configuracoes/useProfile";
import { insights } from "@/features/financeiro/domain/insights";
import { simpleLookup } from "@/features/financeiro/domain/lookup";
import { isPdf, readPdf } from "@/features/financeiro/domain/pdf";
import type { Draft, Proposal } from "@/features/financeiro/domain/proposals";
import type { StatementBalance } from "@/features/financeiro/domain/reconcile";
import { useLanguage } from "@/i18n/language";
import { apiFetch } from "@/lib/firebase/client";
import { useStore } from "@/providers/store";
import { answer } from "./answers";
import s from "./Chat.module.css";
import ChatReview from "./ChatReview";
import { contextual, type Question, replyStyle } from "./context";
import { currentReply, rateReply, rateRequest } from "./current";
import { SteveReply } from "./Steve";
import { guide } from "./steveGuide";

const LedgerReply = memo(function LedgerReply({ raw, query, language }: { raw: string; query: Question; language: string }) {
  const store = useStore();
  const [limit, expand] = useState(5);
  const result = useMemo(() => {
    try {
      return answer(raw, query, store, language);
    } catch {
      return null;
    }
  }, [raw, query, store, language]);
  if (!result)
    return (
      <span>
        {language === "en"
          ? "Could not read the ledger."
          : language === "es"
            ? "No pude leer el historial."
            : "Não consegui ler seu histórico. Recarregue a página e tente novamente."}
      </span>
    );
  return (
    <>
      {result.summary}
      {result.lines.slice(0, limit).map((line, index) => (
        <span className={s.line} key={`${line}-${result.lines.length - index}`}>
          {line}
        </span>
      ))}
      {limit < result.lines.length && (
        <button className={s.more} type="button" onClick={() => expand(limit + 10)}>
          {language === "en" ? "Show more" : language === "es" ? "Ver más" : "Ver mais"} ({result.lines.length - limit})
        </button>
      )}
    </>
  );
});

type Message = { query?: Question; local?: boolean; id: string; role: "user" | "assistant"; content: string };

export default function Chat({ user, raw, commit, locked }: { user: User; raw: string; commit: (value: string) => Promise<boolean>; locked: boolean }) {
  const { t: tr, language } = useLanguage();

  const store = useStore();
  const { profile } = useProfile();
  const focus = profile.focus === "custom" ? profile.custom : focuses[profile.focus];
  const name = profile.name.trim() || "Axion";
  const mascot = mascotName(profile.mascot);
  const avatar = (
    <span className={s.avatar} aria-hidden="true">
      <Mascot value={profile.mascot} />
    </span>
  );
  const greeting =
    language === "en" ? "Hi! How can I help you today?" : language === "es" ? "¡Hola! ¿En qué puedo ayudarte hoy?" : "Olá! Como posso ajudar hoje?";
  const retryAfter = useRef(0);
  const [animated, animate] = useState("");
  const [statement, setStatement] = useState<StatementBalance>();
  const [drafts, review] = useState<Draft[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const [insight, show] = useState<"balance" | "bills" | "cards" | null>(null);
  const [open, toggle] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const last = messages.at(-1)?.id;
  const report = messages.at(-1)?.query;
  useEffect(() => {
    if (open && window.matchMedia("(pointer: fine)").matches) input.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open && last && list.current) {
      if (report) list.current.lastElementChild?.scrollIntoView({ block: "start" });
      else list.current.scrollTop = list.current.scrollHeight;
    }
  }, [last, open, report]);
  function close() {
    show(null);
    animate("");
    toggle(false);
    button.current?.focus();
  }
  function summary(kind: "balance" | "bills" | "cards") {
    try {
      return insights(raw, kind, language, tr);
    } catch {
      return tr("Tente novamente mais tarde.");
    }
  }
  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    setError("");
    const text = draft.trim();
    const addressed = text.toLowerCase().startsWith(name.toLowerCase()) && /^[,!:]/.test(text.slice(name.length));
    const request = addressed ? text.slice(name.length + 1).trim() || "oi" : text;
    const question = request
      .trim()
      .toLowerCase()
      .replace(/[?!]+$/, "");
    if (
      /^(?:steve,? )?(?:(?:qual (?:é )?(?:o )?|mostre |ver |consultar )?(?:(?:meus?|minhas?|os|as) )?(?:cartões|cartoes|faturas?|limite disponível|limite disponivel|limite)(?: (?:do|dos) (?:meus? )?(?:cartão|cartões|cartao|cartoes))?|my cards|mis tarjetas)$/.test(
        question,
      )
    ) {
      show("cards");
      setDraft("");
      setError("");
      return;
    }
    if (["saldo", "meu saldo", "qual meu saldo", "qual é meu saldo", "saldo por banco", "my balance", "mi saldo"].includes(question)) {
      show("balance");
      setDraft("");
      return;
    }
    if (["contas a pagar", "minhas contas a pagar", "quais minhas contas a pagar", "unpaid bills", "cuentas por pagar"].includes(question)) {
      show("bills");
      setDraft("");
      return;
    }
    show(null);
    const message: Message = { id: crypto.randomUUID(), role: "user", content: draft.trim() };
    const next = [...messages.slice(-38), message];
    function localReply(content: string, query?: Question) {
      const id = crypto.randomUUID();
      animate(id);
      setMessages([
        ...next.slice(0, -1),
        { ...message, local: true },
        {
          id,
          role: "assistant",
          content,
          query: query
            ? profile.tone === "analytical" && !/s[oó] (o )?(total|valor)|apenas (o )?(total|valor)/i.test(request)
              ? { ...query, totalOnly: false }
              : replyStyle(request, query, report)
            : undefined,
          local: true,
        },
      ]);
    }
    const previous = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
    const current = currentReply(request, language, store, raw, locked, previous);
    if (current) {
      setDraft("");
      return localReply(current);
    }
    const rate = language === "pt-BR" ? rateRequest(request, previous) : null;
    if (rate) {
      setDraft("");
      setBusy(true);
      try {
        const response = await apiFetch("/api/cambio", { cache: "no-store", signal: AbortSignal.timeout(15000) });
        return localReply(rateReply(rate, response.ok ? await response.json() : null));
      } catch {
        return localReply(rateReply(rate, null));
      } finally {
        setBusy(false);
      }
    }
    let direct: Question | null = simpleLookup(request);
    try {
      if (language === "pt-BR" && !direct) direct = contextual(request, raw, report);
    } catch {
      setDraft("");
      return localReply(tr("Tente novamente mais tarde."));
    }
    if (direct) {
      setDraft("");
      return localReply("", direct);
    }
    const personal =
      /\d|\b(ontem|hoje|anteontem|maiores|menores|semana|passado|gastos com|minhas?|meus?|gastei|recebi|paguei|quanto|yesterday|today|ayer|hoy|spent|gasté)\b/i.test(
        request,
      ) && !/^(como (usar|configurar)|onde (fica|encontro))/i.test(request);
    const local =
      (personal || /^(e |como (anda|est[aá])|quanto|qual|quando|compare|quais|tem |tenho )/.test(question)) &&
      !/^(como |onde |qual (é )?(o )?seu nome)/i.test(request)
        ? null
        : guide(request, language, false, name, mascot);
    setDraft("");
    if (local) return localReply(local);
    if (retryAfter.current > Date.now() || !navigator.onLine) {
      localReply(guide(request, language, true, name, mascot) || "");
      setDraft(draft);
      return;
    }
    setMessages(next);
    setBusy(true);
    try {
      const token = await user.getIdToken();
      const response = await apiFetch("/api/chat", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          behavior: { tone: profile.tone, focus: profile.focus },
          messages: next
            .filter((m) => !m.local)
            .slice(-3)
            .filter((_, index, items) => index !== 0 || items.length % 2 !== 0)
            .map(({ role, content }) => ({ role, content: content.slice(0, role === "user" ? 6000 : 3000) })),
        }),
        signal: AbortSignal.timeout(24000),
      });
      if (!response.ok) throw new Error(String(response.status));
      const { reply, proposals, query }: { reply: string; proposals: Proposal[]; query?: Question | null } = await response.json();
      if (query) return localReply("", query);
      if (!reply.trim() && !proposals.length) throw Error();
      setStatement(undefined);
      review(proposals.map((d) => ({ ...d, id: crypto.randomUUID() })));
      const id = crypto.randomUUID();
      animate(proposals.length ? "" : id);
      setMessages([
        ...next,
        {
          id,
          role: "assistant",
          content: proposals.length
            ? "Proposta gerada. Apenas registros confirmados são gravados."
            : reply.replaceAll("[NOME]", () => name).replaceAll("[MASCOTE]", () => mascot),
        },
      ]);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code === "503" || code === "429" || code === "502" || code === "504") retryAfter.current = Date.now() + (code === "429" ? 3500 : 60000);
      localReply(guide(request, language, true, name, mascot) || "");
      setDraft(draft);
      if (code === "401") setError("Entre novamente para continuar.");
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }
  return (
    <div className={s.root}>
      <button
        ref={button}
        className={s.launch}
        type="button"
        aria-label={`${name} · Axion`}
        aria-expanded={open}
        onClick={() => (open ? close() : toggle(true))}
      >
        {open ? <X /> : <MessageCircle size={24} aria-hidden="true" />}
      </button>
      {open && (
        <section aria-label={`${name} · Axion`} className={s.panel}>
          <header>
            {avatar}
            <div className={s.identity}>
              <strong>{name}</strong>
              <small>{tr("Assistente de IA")}</small>
            </div>
            <button type="button" aria-label="Fechar conversa" onClick={close}>
              <X size={18} />
            </button>
          </header>
          {drafts.length ? (
            <ChatReview
              raw={raw}
              locked={locked}
              statement={statement}
              drafts={drafts}
              update={review}
              commit={commit}
              done={(content) => {
                review([]);
                setMessages([{ id: crypto.randomUUID(), role: "assistant", content, local: true }]);
              }}
            />
          ) : (
            <>
              <div ref={list} role="log" className={s.list}>
                <div className={s.reply}>
                  {avatar}
                  <p>{greeting}</p>
                </div>
                {messages.map((m) =>
                  m.role === "user" ? (
                    <p key={m.id} data-role="user">
                      {m.content}
                    </p>
                  ) : (
                    <div className={s.reply} key={m.id}>
                      {avatar}
                      <p>
                        {m.query ? (
                          <>
                            <LedgerReply query={m.query} raw={raw} language={language} />
                            {profile.tone === "coach" && language === "pt-BR" && (
                              <small style={{ display: "block" }}>
                                {profile.focus === "general"
                                  ? "Que tal definir um próximo passo para hoje?"
                                  : `Qual ação de hoje te aproxima do seu objetivo de ${focus}?`}
                              </small>
                            )}
                          </>
                        ) : m.id === animated && m.id === last ? (
                          <SteveReply text={m.content} />
                        ) : (
                          m.content
                        )}
                      </p>
                    </div>
                  ),
                )}
                {busy && (
                  <div className={s.reply}>
                    {avatar}
                    <p>{tr("Respondendo…")}</p>
                  </div>
                )}
              </div>
              <div className={s.quick}>
                <button type="button" aria-pressed={insight === "balance"} onClick={() => show(insight === "balance" ? null : "balance")}>
                  {tr("Saldo por banco")}
                </button>
                <button type="button" aria-pressed={insight === "bills"} onClick={() => show(insight === "bills" ? null : "bills")}>
                  {tr("Contas a pagar")}
                </button>
                <button type="button" aria-pressed={insight === "cards"} onClick={() => show(insight === "cards" ? null : "cards")}>
                  {tr("Cartões")}
                </button>
              </div>
              {insight && (
                <output className={s.insight}>
                  <SteveReply key={insight} text={summary(insight)} />
                </output>
              )}
              {error && <small role="alert">{error}</small>}
              <form onSubmit={send}>
                <input
                  hidden
                  type="file"
                  accept=".csv,.txt,.pdf,application/pdf,text/csv,text/plain"
                  ref={file}
                  onChange={async (e) => {
                    const selected = e.target.files?.[0];
                    e.target.value = "";
                    if (!selected || busy) return;
                    if (isPdf(selected)) {
                      setBusy(true);
                      setError("");
                      try {
                        setStatement(undefined);
                        const rows = await readPdf(selected, "Mercado Pago", setStatement);
                        review(
                          rows.map((r) => ({
                            id: r.id,
                            title: r.title,
                            date: r.date,
                            category: r.category,
                            account: "Mercado Pago",
                            kind: r.cents < 0 ? "expense" : "income",
                            amount: (Math.abs(r.cents) / 100).toFixed(2).replace(".", ","),
                            bankRef: r.bankRef,
                          })),
                        );
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Falha ao carregar o PDF.");
                      } finally {
                        setBusy(false);
                      }
                      return;
                    }
                    try {
                      if (selected.size > 24000 || !/\.(csv|txt)$/i.test(selected.name)) throw Error();
                      const value = await selected.text();
                      const content = [draft.trim() || "Importar extrato:", value.trim()].join("\n");
                      if (content.length > 6000 || !value.trim()) throw Error();
                      setDraft(content);
                      setError("");
                      input.current?.focus();
                    } catch {
                      setError("Use PDF do Mercado Pago até 2 MB, CSV ou TXT até 24 KB e 6.000 caracteres ou cole um trecho menor.");
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  title="PDF do Mercado Pago até 2 MB, CSV ou TXT até 24 KB"
                  aria-label="Carregar extrato PDF, CSV ou TXT"
                  onClick={() => file.current?.click()}
                >
                  <Paperclip size={16} />
                </button>
                <textarea
                  rows={2}
                  ref={input}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") close();
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  aria-label={tr("Mensagem")}
                  placeholder={tr("Mensagem ou extrato…")}
                  maxLength={6000}
                  value={draft}
                  readOnly={busy}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button type="submit" disabled={busy || !draft.trim()} aria-label="Enviar">
                  <Send size={17} />
                </button>
              </form>
              <small>{tr("Dúvidas simples são respondidas aqui. Outras mensagens podem ir à Groq. Remova dados sensíveis.")}</small>
            </>
          )}
        </section>
      )}
    </div>
  );
}
