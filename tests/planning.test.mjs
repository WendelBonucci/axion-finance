import assert from "node:assert/strict";
import test from "node:test";
import { billingDate, netWorth, nextDue, subscription, toggleLine } from "../src/features/planejamento/model.ts";
import { joinRecords, splitRecords } from "../src/lib/firebase/records.ts";

const plan = subscription.parse({ name: "Academia", id: "1", first: "2027-01-31", active: true, cents: 5000, cycle: 1 });
test("Assinaturas respeitam início, pausa, fim do mês e ano bissexto", () => {
  assert.equal(billingDate(plan, "2026-12"), "");
  assert.equal(nextDue(plan, "2027-02-01"), "2027-02-28");
  assert.equal(nextDue(plan, "2027-03-01"), "2027-03-31");
  assert.equal(nextDue({ ...plan, active: false }, "2027-03-01"), "");
  assert.equal(nextDue({ ...plan, first: "2028-02-29", cycle: 12 }, "2028-03-01"), "2029-02-28");
});
test("Patrimônio inclui saldo uma vez e desconta dívidas", () => {
  assert.deepEqual(
    netWorth(
      [
        { kind: "Bem", cents: 1000 },
        { kind: "Dívida", cents: 800 },
      ],
      -500,
    ),
    { assets: 1000, debts: 800, net: -300 },
  );
});
test("A lista marca somente a linha escolhida", () => {
  const text = "[ ] Um\n[ ] Dois";
  assert.equal(toggleLine(text, 1), "[ ] Um\n[x] Dois");
  assert.equal(toggleLine(toggleLine(text, 0), 0), text);
});
test("Listas novas preservadas na estrutura v2 sem alterar lançamentos", () => {
  const lists = new Map([
    ["ax-subscriptions", JSON.stringify([plan])],
    ["ax-notes", "[]"],
    ["ax-wealth", "[]"],
    ["valtrenza-ledger-v1", "[]"],
  ]);
  assert.deepEqual(joinRecords(splitRecords(lists)), lists);
});
