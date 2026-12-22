"use client";
import { useState } from "react";
import { note, toggleLine } from "./model";
import { Page, Remove, useList } from "./shared";
export default function Notes() {
  const { items, busy, save, error } = useList("ax-notes", note);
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
    <Page title="Notas" description="Guarde ideias, fixe lembretes e marque os itens das suas listas.">
      <section className="ax-box">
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
          <div className="ax-fields">
            <label>
              Título
              <input required maxLength={90} value={name} onChange={(e) => title(e.target.value)} />
            </label>
            <button type="button" disabled={body.length > 4995} onClick={() => write(`${body + (body ? "\n" : "")}[ ] `)}>
              + Item de lista
            </button>
            <button type="submit" disabled={busy || !name.trim()}>
              {editing ? "Salvar alterações" : "Criar nota"}
            </button>
            {editing && (
              <button type="button" onClick={clear}>
                Cancelar
              </button>
            )}
          </div>
          <textarea
            aria-label="Conteúdo"
            maxLength={5000}
            value={body}
            placeholder="Escreva aqui. Comece uma linha com [ ] para criar uma tarefa."
            onChange={(e) => write(e.target.value)}
          />
        </form>
        {error && <p role="alert">{error}</p>}
        <input aria-label="Buscar notas" type="search" value={search} onChange={(e) => find(e.target.value)} placeholder="Buscar notas…" />
      </section>
      {!list.length && <small>{search ? "Nenhuma nota encontrada." : "Sua primeira nota aparecerá aqui."}</small>}
      <div className="shelf">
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
                    window.scrollTo(0, 0);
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
