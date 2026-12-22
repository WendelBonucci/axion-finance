"use client";
import { Check, ListPlus, Plus, Search } from "lucide-react";
import { useRef, useState } from "react";
import { note, toggleLine } from "./model";
import { Page, Remove, useList } from "./shared";
export default function Notes() {
  const { items, busy, save, error } = useList("ax-notes", note);
  const content = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLInputElement>(null);
  const [editing, edit] = useState("");
  const [search, find] = useState("");
  const [body, write] = useState("");
  const [name, title] = useState("");
  function clear() {
    title("");
    edit("");
    write("");
  }
  const list = items
    .filter((n) => `${n.name} ${n.body}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated.localeCompare(a.updated));
  return (
    <Page title="Notas" description="Guarde ideias, fixe lembretes e marque os itens das suas listas. Busque pelo título ou conteúdo e edite uma nota sempre que precisar.">
      <section className="ax-box note-editor">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const row = {
              id: editing || crypto.randomUUID(),
              name: name.trim(),
              body,
              pinned: items.find((n) => n.id === editing)?.pinned ?? false,
              updated: new Date().toISOString(),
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
          <label>
            Conteúdo
            <textarea
              ref={content}
              maxLength={5000}
              value={body}
              placeholder="Escreva uma ideia ou adicione itens à lista…"
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <div className="note-actions">
            <button
              type="button"
              className="pos"
              disabled={busy || body.length > 4995}
              onClick={() => {
                write(body + (body && !body.endsWith("\n") ? "\n" : "") + "[ ] ");
                requestAnimationFrame(() => {
                  const field = content.current;
                  if (field) {
                    field.focus();
                    field.setSelectionRange(field.value.length, field.value.length);
                    field.scrollTop = field.scrollHeight;
                  }
                });
              }}
            >
              <ListPlus />
              Item de lista
            </button>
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
              <h2>
                {n.pinned ? "★ " : ""}
                {n.name}
              </h2>
              <div className="note-body">
                {n.body.split("\n").map((line, i) => (
                  <div key={`${n.id}-${i}-${line}`}>
                    {/^\[[ x]\] /i.test(line) ? (
                      <label>
                        <input
                          type="checkbox"
                          checked={line[1] !== " "}
                          disabled={busy || editing === n.id}
                          onChange={() => change({ body: toggleLine(n.body, i) })}
                        />
                        {line.slice(4)}
                      </label>
                    ) : (
                      line || " "
                    )}
                  </div>
                ))}
              </div>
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
