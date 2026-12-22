import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { weekBounds } from "../src/features/agenda/model.ts";
import { dueEntries, duplicateIds, matches } from "../src/features/financeiro/domain/routines.ts";
import { joinRecords, ledgerKey, splitRecords } from "../src/lib/firebase/records.ts";

const hooks = registerHooks({
  resolve(path, ctx, next) {
    return next(path.startsWith(".") && !path.endsWith(".ts") ? `${path}.ts` : path, ctx);
  },
});
const { invoices } = await import("../src/features/financeiro/domain/planning.ts");
const { totals } = await import("../src/features/financeiro/domain/ledger.ts");
hooks.deregister();
const base = {
  id: "a",
  title: "Farmácia",
  category: "Saúde",
  account: "Inter",
  date: "2028-01-31",
  cents: -3045,
  monthly: { total: 4, posted: 1 },
  receipt: "data:image/jpeg;base64,AA==",
};
test("Recorrência mensal respeita ano bissexto e não antecipa, duplica ou recria baixas removidas", () => {
  const rows = [base];
  assert.equal(dueEntries(rows, "2028-02-28"), rows);
  const next = dueEntries(rows, "2028-03-31");
  assert.deepEqual(
    next.map((r) => r.date),
    ["2028-03-31", "2028-02-29", "2028-01-31"],
  );
  assert.equal(next[1].receipt, undefined);
  assert.equal(dueEntries(next, "2028-03-31"), next);
  const end = dueEntries(next.slice(1), "2030-01-01");
  assert.equal(end.length, 3);
  assert.equal(end[0].date, "2028-04-30");
  assert.equal(totals(end, null).expense, 9135);
});
test("Comprovante e regra sobrevivem ao formato v2", () => {
  const data = new Map([[ledgerKey, JSON.stringify({ entries: [base] })]]);
  assert.deepEqual(JSON.parse(joinRecords(splitRecords(data)).get(ledgerKey)).entries, [base]);
});
test("Busca combinada sem acentos e duplicatas restritas à conta", () => {
  assert.ok(matches(base, "saude farmacia 30,45 inter"));
  assert.ok(!matches(base, "entrada"));
  assert.deepEqual([...duplicateIds([base, { ...base, id: "b", title: "farmacia" }, { ...base, id: "c", account: "Caixa" }])], ["a", "b"]);
});
test("Transferência preserva o resultado consolidado", () => {
  const rows = [
    { ...base, transfer: "t" },
    { ...base, id: "b", account: "Caixa", transfer: "t", cents: 3045 },
  ];
  assert.equal(totals(rows, null).expense, 0);
  assert.equal(totals(rows, null).revenue, 0);
  assert.equal(totals(rows, null).balance, 0);
});
test("Projeção após fechamento distribui centavos sem perder valor", () => {
  const rows = invoices({ id: "x", close: 20, due: 5 }, [{ id: "p", card: "x", title: "Fone", date: "2026-12-21", cents: 10000, count: 3 }]);
  assert.deepEqual(
    rows.map((r) => r.cents),
    [-3334, -3333, -3333],
  );
  assert.equal(rows[0].due, "2027-02-05");
});
test("Semana respeita o início preferido e a mudança de ano", () => {
  assert.deepEqual(weekBounds("2027-01-01", 1), { start: "2026-12-28", end: "2027-01-03" });
  assert.deepEqual(weekBounds("2027-01-01", 0), { start: "2026-12-27", end: "2027-01-02" });
});
