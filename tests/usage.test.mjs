import assert from "node:assert/strict";
import test from "node:test";
import { day, summarize } from "../src/features/admin/usage.ts";

test("Atividade por conta, horário de Fortaleza e retorno semanal", () => {
  const now = Date.parse("2026-12-24T01:30:00Z");
  assert.equal(day(now), "2026-12-23");
  const row = (uid, days) => ({ uid, date: day(now - days * 86400000), last: now - days * 86400000, minutes: 3, sessions: 1, views: { home: 2 } });
  const result = summarize([row("a", 0), row("a", 1), row("b", 8), row("a", 9), row("c", 31)], now);
  assert.equal(result.today, 1);
  assert.equal(result.online, 1);
  assert.equal(result.month, 2);
  assert.equal(result.week, 1);
  assert.equal(result.average, 3);
  assert.equal(result.retention, 50);
  assert.equal(result.ranking[0].views, 8);
  assert.equal(summarize([], now).retention, null);
});
