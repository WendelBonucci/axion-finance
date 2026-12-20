import assert from "node:assert/strict";
import test from "node:test";
import { alertTime, canSchedule, dayKey, key, monthDays } from "../src/features/agenda/model.ts";
import { joinRecords, splitRecords, verify } from "../src/lib/firebase/records.ts";

test("Calendário mantém semanas completas e inclui anos bissextos", () => {
  const days = monthDays(new Date(2028, 1, 15));
  assert.equal(days[0].getDay(), 0);
  assert.equal(days.length % 7, 0);
  assert.equal(days.filter((d) => d.getMonth() === 1).length, 29);
  assert.equal(dayKey(monthDays(new Date(2027, 0, 1))[0]), "2026-12-27");
});
test("Antecedência atravessa a virada do ano e respeita o limite de envio", () => {
  const at = alertTime("2027-01-01T00:15:00-03:00", 30);
  assert.equal(new Date(at).toISOString(), "2027-01-01T02:45:00.000Z");
  assert.equal(canSchedule(at, at), false);
  assert.equal(canSchedule(at, at - 30 * 86400000), true);
  assert.equal(canSchedule(at, at - 30 * 86400000 - 1), false);
});
test("Agenda preserva registros e recibos sem misturar contas ou tarefas", () => {
  const item = {
    id: "abc",
    starts: "2027-01-01T03:15:00.000Z",
    kind: "meeting",
    title: "Reunião",
    notes: "",
    done: false,
    alert: { email: "test@example.org", minutes: 30, receipt: "example" },
  };
  const values = new Map([
    [key, JSON.stringify([item])],
    ["ax-goals", "[]"],
  ]);
  const rows = splitRecords(values);
  verify(values, rows);
  assert.deepEqual(JSON.parse(joinRecords(rows).get(key)), [item]);
  assert.equal(joinRecords(rows).get("ax-goals"), "[]");
});
