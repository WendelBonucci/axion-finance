import assert from "node:assert/strict";
import test from "node:test";
import { cacheFor, historyPage } from "../src/lib/firebase/sync.ts";

test("Cache exige conta, revisão e contagem conferidas", () => {
  const cache = cacheFor();
  const state = { revision: "a", records: new Map([["key", 1]]) };
  cache.remember("one", state);
  assert.equal(cache.get("one", "a", 1), state);
  assert.equal(cache.get("two", "a", 1), undefined);
  assert.equal(cache.get("one", "b", 1), undefined);
  assert.equal(cache.get("one", "a", 0), undefined);
  cache.clear();
  assert.equal(cache.get("one", "a", 1), undefined);
});
test("Páginas preservam ordem, total e última página após exclusão", () => {
  const data = Array.from({ length: 101 }, (_, id) => id);
  assert.deepEqual(
    [0, 1, 2].flatMap((i) => historyPage(data, i).rows),
    data,
  );
  assert.equal(historyPage(data.slice(0, 100), 2).index, 1);
  assert.deepEqual(historyPage([], 1).rows, []);
});

import { joinRecords, ledgerKey, patchRecords, splitRecords } from "../src/lib/firebase/records.ts";

test("Edição de notas preserva o histórico sem recalcular seus documentos", () => {
  const data = new Map([
    [ledgerKey, JSON.stringify(Array.from({ length: 1000 }, (_, id) => ({ id: String(id), cents: id })))],
    ["ax-notes", "[]"],
  ]);
  const old = splitRecords(data);
  const changes = new Map([["ax-notes", '[{"name":"Teste"}]']]);
  const { records, paths } = patchRecords(old, changes);
  assert.equal(paths.length, 1);
  assert.equal(records.get("transactions/r-0"), old.get("transactions/r-0"));
  assert.deepEqual(joinRecords(records), new Map([...data, ...changes]));
  const cleared = patchRecords(records, new Map([[ledgerKey, "[]"]]));
  assert.equal(cleared.paths.length, 1000);
  assert.equal(joinRecords(cleared.records).get(ledgerKey), "[]");
  assert.equal(joinRecords(old).get("ax-notes"), "[]");
});
