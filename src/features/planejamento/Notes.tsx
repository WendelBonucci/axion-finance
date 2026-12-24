"use client";
import { Bold, Check, Eye, Heading1, Heading2, Italic, List, ListChecks, Plus, Search } from "lucide-react";
import { useRef, useState } from "react";
import { useLanguage } from "@/i18n/language";
import { dayKey } from "../agenda/model";
import { dateLabel } from "../configuracoes/profile";
import { useProfile } from "../configuracoes/useProfile";
import { note, toggleLine } from "./model";
import { NoteBody } from "./NoteBody";
import { type Format, formatNote, nextLine } from "./noteFormat";
import { Page, Remove, useList } from "./shared";

const tools = [
  ["bold", "Negrito", Bold],
  ["italic", "Itálico", Italic],
  ["heading", "Título", Heading1],
  ["subheading", "Subtítulo", Heading2],
  ["bullet", "Lista com marcadores", List],
  ["check", "Lista de tarefas", ListChecks],
] as const;
export default function Notes() {
  const { items, busy, save, error } = useList("ax-notes", note);
  const content = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLInputElement>(null);
  const [editing, edit] = useState("");
  const [search, find] = useState("");
  const [body, write] = useState("");
  const [name, title] = useState("");
  const { profile } = useProfile();
  const { language } = useLanguage();
  const [preview, show] = useState(false);
  const [formatted, enable] = useState(true);
  const [warning, warn] = useState("");
  function stamp(raw: string) {
    const d = new Date(raw);
    return Number.isFinite(d.getTime())
      ? dateLabel(dayKey(d), profile.date) + " · " + d.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", hour12: profile.clock === "12h" })
      : "Data indisponível";
  }
  function apply(result: ReturnType<typeof formatNote>) {
    if (result.value.length > 5000) return warn("A formatação ultrapassa o limite de 5.000 caracteres.");
    warn("");
    write(result.value);
    requestAnimationFrame(() => {
      const field = content.current;
      if (!field) return;
      field.focus();
      field.setSelectionRange(result.start, result.end);
    });
  }
  function format(action: Format) {
    const field = content.current;
    if (!field) return;
    const result = formatNote(body, field.selectionStart, field.selectionEnd, action);
    if (result.value.length <= 5000) {
      enable(true);
      show(true);
    }
    apply(result);
  }
  function clear() {
    show(false);
    enable(true);
    warn("");
    title("");
    edit("");
    write("");
  }
  const list = items
    .filter((n) => `${n.name} ${n.body}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated.localeCompare(a.updated));
  return (
    <Page title="Notas" description="Organize ideias com títulos, destaques e listas. Fixe notas importantes e encontre o que precisa pelo título ou conteúdo.">
      <section className="ax-box note-editor">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const previous = items.find((n) => n.id === editing);
            const now = new Date().toISOString();
            const row = {
              created: editing ? previous?.created : now,
              formatted,
              id: editing || crypto.randomUUID(),
              name: name.trim(),
              body,
              pinned: previous?.pinned ?? false,
              updated: now,
            };
            if (await save([row, ...items.filter((n) => n.id !== editing)])) {
              clear();
              find("");
            }
          }}
        >
          <label>
            Título
            <input ref={heading} required maxLength={90} placeholder="Ex. Compras da semana" value={name} onChange={(e) => title(e.target.value)} />
          </label>
          <div className="note-compose">
            <fieldset className="note-format" aria-label="Formatação">
              {tools.map(([action, label, Icon]) => (
                <button
                  key={action}
                  type="button"
                  disabled={busy}
                  aria-label={label}
                  title={label}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => format(action)}
                >
                  <Icon aria-hidden="true" />
                </button>
              ))}
              <button type="button" aria-pressed={preview} onClick={() => show(!preview)}>
                <Eye aria-hidden="true" />
                Prévia
              </button>
            </fieldset>
            <div className={preview ? "note-columns split" : "note-columns"}>
              <label>
                Conteúdo
                <textarea
                  ref={content}
                  maxLength={5000}
                  value={body}
                  placeholder="Escreva ou selecione um trecho para formatar…"
                  onChange={(e) => {
                    write(e.target.value);
                    warn("");
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    const key = e.key.toLowerCase();
                    if ((e.ctrlKey || e.metaKey) && (key === "b" || key === "i")) {
                      e.preventDefault();
                      format(key === "b" ? "bold" : "italic");
                    }
                    if (e.key === "Enter" && !e.shiftKey && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) {
                      const result = nextLine(body, e.currentTarget.selectionStart);
                      if (result) {
                        e.preventDefault();
                        apply(result);
                      }
                    }
                  }}
                />
              </label>
              {preview && (
                <div className="note-preview">
                  <small>Prévia</small>
                  <NoteBody body={body} formatted={formatted} />
                </div>
              )}
            </div>
            {warning && <small role="alert">{warning}</small>}
          </div>
          <div className="note-actions">
            <small>{body.length} / 5.000</small>
            <div>
              {editing && (
                <button type="button" disabled={busy} onClick={clear}>
                  Cancelar
                </button>
              )}
              <button type="submit" className="new" disabled={busy || !name.trim()}>
                {editing ? <Check /> : <Plus />}
                {editing ? "Salvar alterações" : "Criar nota"}
              </button>
            </div>
          </div>
        </form>
        {error && <p role="alert">{error}</p>}
      </section>
      <div className="note-toolbar">
        <h2>
          Minhas notas <small>({list.length})</small>
        </h2>
        <label>
          <Search aria-hidden="true" />
          <input aria-label="Buscar notas" type="search" value={search} onChange={(e) => find(e.target.value)} placeholder="Buscar notas…" />
        </label>
      </div>
      {!list.length && <small>{search ? "Nenhuma nota encontrada." : "Sua primeira nota aparecerá aqui."}</small>}
      <div className="shelf note-shelf">
        {list.map((n) => {
          const change = (patch: Partial<typeof n>) => save(items.map((v) => (v.id === n.id ? { ...v, ...patch, updated: new Date().toISOString() } : v)));
          return (
            <section key={n.id} className="ax-box">
              <div>
                <h2>
                  {n.pinned ? "★ " : ""}
                  {n.name}
                </h2>
                <small className="note-stamp">
                  <time dateTime={n.created || n.updated}>
                    {n.created ? "Criada em " : "Atualizada em "}
                    {stamp(n.created || n.updated)}
                  </time>
                </small>
              </div>
              <NoteBody
                body={n.body}
                formatted={n.formatted}
                change={busy || editing === n.id ? undefined : (i) => void change({ body: toggleLine(n.body, i) })}
              />
              <div className="ax-line">
                <button type="button" disabled={busy} onClick={() => change({ pinned: !n.pinned })}>
                  {n.pinned ? "Desafixar" : "Fixar"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    edit(n.id);
                    title(n.name);
                    write(n.body);
                    enable(!!n.formatted);
                    show(false);
                    warn("");
                    heading.current?.focus();
                    heading.current?.scrollIntoView({ block: "center" });
                  }}
                >
                  Editar
                </button>
                <Remove
                  name={n.name}
                  remove={async () => {
                    if ((await save(items.filter((v) => v.id !== n.id))) && editing === n.id) clear();
                  }}
                />
              </div>
            </section>
          );
        })}
      </div>
    </Page>
  );
}
