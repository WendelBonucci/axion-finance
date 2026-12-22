import assert from "node:assert/strict";
import test from "node:test";
import { dayKey, monthDays } from "../src/features/agenda/model.ts";
import { behavior, convert, dateLabel, profileKey, restoreProfile, schema } from "../src/features/configuracoes/profile.ts";
import { joinRecords, splitRecords, verify } from "../src/lib/firebase/records.ts";

test("Preferências antigas recebem padrões e preservam o mascote do chat", () => {
  const p = schema.parse({ name: "Steve", mascot: "🐴" });
  assert.equal(p.avatar, "👤");
  assert.equal(p.mascot, "🐴");
  assert.equal(p.currency, "BRL");
  assert.equal(p.tone, "direct");
  assert.deepEqual(p.alerts, { bills: true, goals: false, tasks: false, weekly: false });
  assert.equal(restoreProfile({ version: 1, records: {} }), null);
  assert.equal(restoreProfile({ version: 2, records: {} }), null);
});
test("Backup de perfil passa pela estrutura real de coleções sem substituir a agenda", () => {
  const profile = schema.parse({ displayName: " Ana ", focus: "custom", custom: "Viagem", photo: "", currency: "EUR", week: 1, alerts: { weekly: true } });
  const data = new Map([
    [profileKey, JSON.stringify(profile)],
    ["ax-agenda", "[]"],
  ]);
  const rows = splitRecords(data);
  verify(data, rows);
  const saved = JSON.parse(joinRecords(rows).get(profileKey));
  assert.deepEqual(restoreProfile({ version: 2, records: { [profileKey]: { ...saved, proof: "ignorado" }, "ax-agenda": [] } }), profile);
  assert.deepEqual(behavior.parse(profile), { focus: "custom", tone: "direct" });
});
test("Bloqueia formatos inválidos, URLs, versões desconhecidas e foco vazio", () => {
  for (const p of [
    { photo: "https://example.com/a" },
    { photo: "data:image/svg+xml;base64,test" },
    { currency: "XYZ" },
    { focus: "custom", custom: " " },
    { alerts: { weekly: "false" } },
    {},
  ])
    assert.throws(() => restoreProfile({ version: 2, records: { [profileKey]: p } }));
  assert.throws(() => restoreProfile({ version: 3, records: {} }));
});
test("Compras internacionais arredondam uma vez e rejeitam cotação inválida", () => {
  assert.equal(convert(100, "5,125"), 513);
  assert.equal(convert(1299, "5.12"), 6651);
  for (const rate of ["0", "-2", "1.2345678", "1e3", ""]) assert.equal(convert(100, rate), 0);
  assert.equal(convert(99999999999, "2"), 0);
});
test("Segunda-feira como início preserva todos os dias e datas civis", () => {
  const days = monthDays(new Date(2026, 10, 1), 1);
  assert.equal(dayKey(days[0]), "2026-10-26");
  assert.equal(days.length % 7, 0);
  assert.equal(days.filter((d) => d.getMonth() === 10).length, 30);
  assert.equal(dateLabel("2026-11-09", "DD/MM/AAAA"), "09/11/2026");
  assert.equal(dateLabel("2026-11-09", "MM/DD/AAAA"), "11/09/2026");
});

import { applyAppearance, preferenceKey } from "../src/features/configuracoes/wallpaper.ts";

test("Uma conta nova não herda identidade personalizada", () => {
  const p = schema.parse({ avatar: "" });
  for (const field of ["name", "mascot", "photo", "displayName", "avatar"]) assert.equal(p[field], "");
  assert.equal(schema.parse({ name: "Steve", mascot: "🦉" }).name, "Steve");
});

test("Troca de conta no mesmo navegador isola a aparência e ignora o fundo antigo sem dono", (t) => {
  const wall = "data:image/jpeg;base64,/9j/AA==";
  const values = new Map([
    ["ax-wall", wall],
    [preferenceKey("a", "ax-wall"), wall],
    [preferenceKey("a", "ax-font"), "2"],
    [preferenceKey("a", "vt-theme"), "light"],
  ]);
  const classes = new Set();
  const styles = new Map();
  const root = {
    dataset: {},
    classList: { add: (k) => classes.add(k), toggle: (k, on) => (on ? classes.add(k) : classes.delete(k)) },
    style: { setProperty: (k, v) => styles.set(k, v), removeProperty: (k) => styles.delete(k) },
  };
  for (const [key, value] of Object.entries({ document: { documentElement: root }, localStorage: { getItem: (k) => values.get(k) ?? null } })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => (old ? Object.defineProperty(globalThis, key, old) : Reflect.deleteProperty(globalThis, key)));
  }
  const leave = applyAppearance("a");
  assert.equal(styles.get("--ax-wall"), `url("${wall}")`);
  for (const theme of ["pink", "deep", "cyberpunk", "invalid"]) {
    values.set(preferenceKey("b", "vt-theme"), theme);
    applyAppearance("b");
    assert.equal(root.dataset.theme, theme === "invalid" ? "dark" : theme);
    assert.equal(classes.has("dark"), theme !== "pink");
  }
  values.delete(preferenceKey("b", "vt-theme"));
  leave();
  assert.equal(root.dataset.theme, "dark");
  assert.equal(styles.size, 0);
  applyAppearance("b");
  assert.equal(classes.has("has-wall"), false);
  assert.equal(classes.has("dark"), true);
  assert.equal(root.dataset.font, undefined);
  assert.notEqual(preferenceKey("a", "ax-lang"), preferenceKey("b", "ax-lang"));
  applyAppearance("a");
  assert.equal(root.dataset.font, "2");
  assert.equal(classes.has("dark"), false);
  assert.equal(classes.has("has-wall"), true);
});
