import assert from "node:assert/strict";
import test from "node:test";
import { books, joinRecords, ledgerKey, splitRecords, verify } from "../src/lib/firebase/records.ts";

const ledger = {
  entries: [
    { id: "a", account: "Inter", title: "Salário", date: "2026-10-31", cents: 27869 },
    { id: "b", account: "Inter", title: "Aluguel", date: "2026-11-01", due: "2026-11-01", cents: -12687, settled: true },
    { id: "c", due: "2026-12-01", date: "2026-12-01", cents: -125, settled: false },
  ],
  catalog: {
    account: ["Inter", "Caixa"],
    income: ["Outros"],
    expense: ["Outros", "Aluguel"],
    openings: [{ account: "Inter", month: "2026-10", cents: 0, delta: 0 }],
    cards: [{ id: "aa" }],
    purchases: [{ id: "aa", card: "aa" }],
    budgets: [{ category: "Aluguel", cents: 150000 }],
  },
};
const source = new Map([
  [ledgerKey, JSON.stringify(ledger)],
  ["vt-board-24322", JSON.stringify([{ id: "1", title: "A", items: [], attachments: [{ url: "data:mock" }] }])],
  ["vt-board-24322-extra-Casa", JSON.stringify([{ id: "1", items: [] }])],
  ["vt-board-24322-names", '["Casa"]'],
  ["ax-goals", '[{"id":"g","moves":[{"cents":10}]}]'],
  ["ax-rates", '{"usd":5}'],
  ["axion-reminder-email", '{"email":"sample@example.org"}'],
]);
test("Preserva as oito coleções, vínculos, saldos, ordem e quadros", () => {
  const rows = splitRecords(source);
  assert.deepEqual(new Set([...rows.keys()].map((p) => p.split("/")[0])), new Set(books));
  verify(source, new Map([...rows].reverse()));
  const result = JSON.parse(joinRecords(rows).get(ledgerKey));
  assert.equal(
    result.entries.filter((e) => !e.due || e.settled).reduce((v, e) => v + e.cents, 0),
    15182,
  );
  assert.equal(rows.get("bills/r-b").item.settled, true);
});
test("Não descarta registros com IDs repetidos ou documentos ausentes", () => {
  const bad = new Map([[ledgerKey, '[{"id":"a"},{"id":"a"}]']]);
  assert.throws(() => splitRecords(bad));
  const rows = splitRecords(source);
  rows.delete("transactions/r-a");
  assert.throws(() => verify(source, rows));
});
test("Converte listas antigas e mais de 1 MiB em registros individuais", () => {
  const rows = Array.from({ length: 1200 }, (_, i) => ({ id: String(i), title: "a".repeat(900) }));
  const data = new Map([[ledgerKey, JSON.stringify(rows)]]);
  verify(data, splitRecords(data));
});
