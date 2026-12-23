import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
const hook = registerHooks({ resolve(path, ctx, next) {
  return next(path.startsWith(".") && !path.endsWith(".ts") ? path + ".ts" : path, ctx);
}});
const { reconcile } = await import("../src/features/financeiro/domain/reconcile.ts");
const { accountLedger, dailyBalances, totals } = await import("../src/features/financeiro/domain/ledger.ts");
hook.deregister();

const info = { account: "Banco", start: "2026-01-05", end: "2026-01-08", initial: 10000, final: 8000 };
const rows = [{ account: "Banco", date: "2026-01-02", cents: 300 }, { account: "Banco", date: info.end, cents: -2000 },
  { account: "Outra", date: info.start, cents: 200 }, { account: "Banco", date: info.start, cents: -400, due: info.start, settled: false }];

test("Conciliação respeita conta, saldo prévio, dia exato e resumo sem receita fictícia", () => {
  const { openings, matches, delta } = reconcile(info, rows, []);
  assert.equal(matches, true);
  assert.equal(delta, 9700);
  const { entries, offsets } = accountLedger(rows, openings, "Banco");
  const days = dailyBalances(entries, offsets);
  assert.equal(days.get("2026-01-02")[4], 300);
  assert.equal(days.get(info.start)[0], 10000);
  assert.equal(days.get(info.end)[4], 8000);
  const summary = totals(entries, null, offsets);
  assert.equal(summary.revenue, 300);
  assert.equal(summary.expense, 2000);
  assert.equal(summary.balance, 8000);
  assert.equal(reconcile(info, rows, openings).delta, 0);
  assert.equal(reconcile(info, rows, openings).openings.length, 1);
});

test("Confere fechamento, respeita ajustes mensais e recalcula ao inserir histórico anterior", () => {
  const prior = [{ account: "Banco", month: "2026-01", cents: 500, delta: 500 }];
  const check = reconcile(info, rows, prior);
  assert.equal(check.delta, 9200);
  assert.equal(reconcile(info, [...rows, rows[1]], prior).matches, false);
  assert.equal(reconcile(info, [...rows, rows[0]], check.openings).delta, 0);
});
