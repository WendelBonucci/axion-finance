"use client";
import type { User } from "firebase/auth";
import { MessageCircle, Send, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import s from "./Chat.module.css";

type Message = { id: string; role: "user" | "assistant"; content: string };

export default function Chat({ user }: { user: User }) {
  const [open, toggle] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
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
    toggle(false);
    button.current?.focus();
  }
  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    const next: Message[] = [...messages, { id: crypto.randomUUID(), role: "user", content: draft.trim() }];
    setMessages(next);
    setBusy(true);
    setDraft("");
    setError("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-9).map(({ role, content }) => ({ role, content: content.slice(0, 3000) })) }),
        signal: AbortSignal.timeout(45000),
      });
      if (!response.ok) throw new Error(String(response.status));
      const { reply } = await response.json();
      setMessages([...next, { id: crypto.randomUUID(), role: "assistant", content: reply }]);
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
    <div
      className={s.root}
    >
      <button ref={button} className={s.launch} type="button" aria-label="Assistente Axion" aria-expanded={open} onClick={() => toggle(!open)}>
        {open ? <X /> : <MessageCircle />}
      </button>
      {open && (
        <section aria-label="Chat Axion" className={s.panel}>
          <header>
            <MessageCircle size={19} />
            Axion <small>Assistente IA</small>
            <button type="button" aria-label="Fechar conversa" onClick={close}>
              <X size={18} />
            </button>
          </header>
          <div ref={list} role="log" className={s.list}>
            <p>Olá! Posso ajudar com seu orçamento ou explicar como usar o Axion. O que você quer saber?</p>
            {messages.map((m) => (
              <p key={m.id} data-role={m.role}>
                {m.content}
              </p>
            ))}
            {busy && <p>Respondendo…</p>}
          </div>
          {error && <small role="alert">{error}</small>}
          <form onSubmit={send}>
            <input
              ref={input}
              onKeyDown={(event) => { if (event.key === "Escape") close(); }}
              aria-label="Mensagem"
              placeholder="Escreva sua pergunta…"
              maxLength={1000}
              value={draft}
              readOnly={busy}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" disabled={busy || !draft.trim()} aria-label="Enviar">
              <Send size={17} />
            </button>
          </form>
          <small>Mensagens enviadas à Groq. Evite dados sensíveis.</small>
        </section>
      )}
    </div>
  );
}
