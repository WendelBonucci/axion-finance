"use client";

import type { User } from "firebase/auth";
import { Paperclip, Send, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import s from "./Chat.module.css";
import ChatReview from "./ChatReview";
import { insights } from "./financeiro/insights";
import type { Draft, Proposal } from "./financeiro/proposals";
import { useLanguage } from "./language";
import { Owl, SteveReply } from "./Steve";

type Message = { id: string; role: "user" | "assistant"; content: string };

export default function Chat({ user, raw, commit, locked }: { user: User; raw: string; commit: (value: string) => Promise<boolean>; locked: boolean }) {
  const { t: tr, language } = useLanguage();

  const [animated, animate] = useState("");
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
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open && last && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [last, open]);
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
    const question = draft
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
    const next: Message[] = [...messages, { id: crypto.randomUUID(), role: "user", content: draft.trim() }];
    setMessages(next);
    setBusy(true);
    setDraft("");
    setError("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          messages: next
            .slice(-5)
            .filter((_, index, items) => index !== 0 || items.length % 2 !== 0)
            .map(({ role, content }) => ({ role, content: content.slice(0, role === "user" ? 6000 : 3000) })),
        }),
        signal: AbortSignal.timeout(45000),
      });
      if (!response.ok) throw new Error(String(response.status));
      const { reply, proposals }: { reply: string; proposals: Proposal[] } = await response.json();
      if (!reply.trim() && !proposals.length) throw Error();
      review(proposals.map((d) => ({ ...d, id: crypto.randomUUID() })));
      const id = crypto.randomUUID();
      animate(proposals.length ? "" : id);
      setMessages([...next, { id, role: "assistant", content: proposals.length ? "Proposta gerada. Apenas registros confirmados são gravados." : reply }]);
    } catch (e) {
      setMessages(messages);
      setDraft(draft);
      const code = e instanceof Error ? e.message : "";
      setError(
        code === "401"
          ? "Entre novamente para continuar."
          : code === "429"
            ? "Aguarde alguns segundos e tente novamente."
            : "Não consegui responder. Tente novamente em instantes.",
      );
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }
  return (
    <div className={s.root}>
      <button ref={button} className={s.launch} type="button" aria-label="Steve · Axion" aria-expanded={open} onClick={() => (open ? close() : toggle(true))}>
        {open ? <X /> : <Owl />}
      </button>
      {open && (
        <section aria-label="Steve · Axion" className={s.panel}>
          <header>
            <Owl size={27} />
            Steve <small>{tr("Assistente de IA")}</small>
            <button type="button" aria-label="Fechar conversa" onClick={close}>
              <X size={18} />
            </button>
          </header>
          {drafts.length ? (
            <ChatReview
              raw={raw}
              locked={locked}
              drafts={drafts}
              update={review}
              commit={commit}
              done={(content) => {
                review([]);
                setMessages([{ id: crypto.randomUUID(), role: "assistant", content }]);
              }}
            />
          ) : (
            <>
              <div ref={list} role="log" className={s.list}>
                <p>{tr("Cole até 15 linhas do extrato ou peça “Crie uma conta de internet de R$ 99 para 10/01/2027”. Você revisa antes de salvar.")}</p>
                {messages.map((m) => (
                  <p key={m.id} data-role={m.role}>
                    {m.id === animated && m.id === last ? <SteveReply text={m.content} /> : m.content}
                  </p>
                ))}
                {busy && <p>{tr("Respondendo…")}</p>}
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
                  accept=".csv,.txt"
                  ref={file}
                  onChange={async (e) => {
                    const selected = e.target.files?.[0];
                    e.target.value = "";
                    if (!selected) return;
                    try {
                      if (selected.size > 24000 || !/\.(csv|txt)$/i.test(selected.name)) throw Error();
                      const value = await selected.text();
                      const content = [draft.trim() || "Importar extrato:", value.trim()].join("\n");
                      if (content.length > 6000 || !value.trim()) throw Error();
                      setDraft(content);
                      setError("");
                      input.current?.focus();
                    } catch {
                      setError("Use um CSV ou TXT com até 6.000 caracteres ou cole um trecho menor.");
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  title="Carregar CSV ou TXT"
                  aria-label="Carregar extrato CSV ou TXT"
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
              <small>{tr("Ao enviar, o texto vai à Groq. Remova CPF, números de conta e outros dados sensíveis.")}</small>
            </>
          )}
        </section>
      )}
    </div>
  );
}
