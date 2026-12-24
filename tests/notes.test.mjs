import assert from "node:assert/strict";
import test from "node:test";
import { note, toggleLine } from "../src/features/planejamento/model.ts";
import { formatNote, nextLine, parts } from "../src/features/planejamento/noteFormat.ts";

test("Converte nomes selecionados em marcadores, mantendo o título", () => {
  const raw = "Amigos\n- Ana\n- Bia";
  const list = formatNote(raw, 7, raw.length, "bullet");
  assert.equal(list.value, "Amigos\n• Ana\n• Bia");
  assert.equal(formatNote(list.value, 0, 6, "heading").value, "# Amigos\n• Ana\n• Bia");
  assert.equal(nextLine(list.value, list.end).value, list.value + "\n• ");
  assert.equal(nextLine("• ", 2).value, "");
});
test("Negrito e itálico funcionam juntos e podem ser removidos", () => {
  const a = formatNote("Lista", 0, 5, "bold");
  const b = formatNote(a.value, a.start, a.end, "italic");
  assert.deepEqual(
    parts(b.value).filter((p) => p.text),
    [{ text: "Lista", bold: true, italic: true }],
  );
  assert.equal(formatNote(b.value, b.start, b.end, "italic").value, a.value);
});
test("Nota antiga não inventa data e a criação sobrevive a uma edição", () => {
  const legacy = note.parse({ id: "a", name: "Compras", body: "[ ] item", updated: "2026-12-20T11:00:00Z", pinned: false });
  assert.equal(legacy.created, undefined);
  const row = note.parse({ ...legacy, created: legacy.updated, formatted: true });
  assert.equal(note.parse({ ...row, updated: "2026-12-24T10:00:00Z", body: toggleLine(row.body, 0) }).created, row.created);
  assert.equal(nextLine("[x] item", 8).value, "[x] item\n[ ] ");
});
test("Formatação de várias linhas mantém títulos, marcadores e tarefas", () => {
  const value = "# Amigos\n• Ana\n[x] João";
  const result = formatNote(value, 0, value.length, "bold");
  assert.equal(result.value, "# **Amigos**\n• **Ana**\n[x] **João**");
  assert.equal(formatNote(result.value, result.start, result.end, "bold").value, value);
});
