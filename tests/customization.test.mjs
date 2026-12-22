import assert from "node:assert/strict";
import test from "node:test";
import { guide } from "../src/features/assistente/steveGuide.ts";
import { registerAccess, pendingSetup, finishSetup } from "../src/features/auth/firstAccess.ts";
import { restoreProfile, schema } from "../src/features/configuracoes/profile.ts";

test("Mascotes ilustrados sobrevivem ao backup sem aceitar caminhos externos", () => {
  const p = schema.parse({ mascot: "Coruja.webp" });
  assert.equal(restoreProfile({ version: 2, records: { "ax-profile": p } }).mascot, p.mascot);
  for (const mascot of ["../foto.png", "https://site/foto.jpg", "imagem.svg"]) assert.equal(schema.safeParse({ mascot }).success, false);
});

test("O primeiro acesso fica pendente por conta até a confirmação", () => {
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key),
  } });
  registerAccess("a", true);
  registerAccess("a", false);
  assert.equal(pendingSetup("b"), false);
  assert.equal(pendingSetup("a"), true);
  finishSetup("a");
  assert.equal(pendingSetup("a"), false);
});

test("Ajuda local conhece temas, cadastro e calendário financeiro", () => {
  assert.match(guide("Como mudar o tema?", "pt-BR"), /Cyberpunk/);
  assert.match(guide("Primeiro acesso", "pt-BR"), /Salvar e continuar/);
  assert.match(guide("Calendário financeiro", "pt-BR"), /renovações/);
});
