import assert from "node:assert/strict";
import test from "node:test";
import { registerAccess, takeWelcome } from "../src/features/auth/firstAccess.ts";

test("Convite aparece uma vez por cadastro e não reaparece após novo login", () => {
  const cache = new Map();
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: { setItem: (k, v) => cache.set(k, v), getItem: (k) => cache.get(k), removeItem: (k) => cache.delete(k) },
  });
  assert.equal(takeWelcome("ana"), false);
  registerAccess("ana", true);
  assert.equal(takeWelcome("ana"), true);
  assert.equal(takeWelcome("ana"), false);
  registerAccess("ana", false);
  assert.equal(takeWelcome("ana"), false);
  registerAccess("bia", true);
  assert.equal(takeWelcome("ana"), false);
  assert.equal(takeWelcome("bia"), false);
  registerAccess("bia", true);
  assert.equal(takeWelcome("bia"), true);
  registerAccess("ana", true);
  registerAccess("ana", false);
  assert.equal(takeWelcome("ana"), false);
});
test("Bloqueio de armazenamento não impede o login", () => {
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    get() {
      throw Error("bloqueado");
    },
  });
  registerAccess("abc", true);
  assert.equal(takeWelcome("abc"), false);
});
