import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const hooks = registerHooks({
  resolve(path, ctx, next) {
    return next(path.startsWith(".") && ctx.parentURL?.endsWith(".ts") && !path.endsWith(".ts") ? `${path}.ts` : path, ctx);
  },
});
const { subscriptionReply } = await import("../src/features/assistente/subscriptions.ts");
const { currentReply, rateRequest, rateReply } = await import("../src/features/assistente/current.ts");
const { guide, verifiedReply, options } = await import("../src/features/assistente/steveGuide.ts");
hooks.deregister();
const source = { keys: () => [], getItem: () => null };
const reply = (q, data = {}, prev = "") => currentReply(q, "pt-BR", { ...source, getItem: (k) => data[k] ?? null }, "[]", false, prev);
test("Suporte por e-mail também no guia local", () => {
  for (const q of [
    "onde posso falar com o suporte?",
    "Tem atendimento 24h?",
    "Telefone do Axion",
    "Como falar com um atendente?",
    "Como abrir um chamado?",
    "Quero enviar uma sugestão de atualização",
  ]) {
    assert.match(reply(q), /Configurações → Suporte/);
    assert.match(reply(q), /por e-mail/);
    assert.doesNotMatch(reply(q), /24h|telefone|WhatsApp/);
    assert.equal(guide(q, "pt-BR", true), reply(q));
  }
  assert.equal(reply("Tem suporte a PDF?"), null);
});
test("Somente respostas do catálogo podem ser exibidas", () => {
  for (const code of ["Acesse o menu Suporte", "guia999", "constructor", "__proto__", ""]) assert.match(verifiedReply(code, "pt-BR"), /Não consigo confirmar/);
  for (const code of options) assert.ok(verifiedReply(code, "pt-BR"));
});
test("Conquistas usam dados da conta sem inventar o ano", () => {
  const data = { "ax-agenda": JSON.stringify(Array(5).fill({ done: true })) };
  const text = reply("Quais são minhas conquistas desse ano?", data);
  assert.match(text, /não registra a data/);
  assert.match(text, /1 de 7 conquistas — Agenda em dia/);
  assert.match(reply("Minhas conquistas"), /0 de 7/);
  assert.match(reply("E em 2026?", data, "Minhas conquistas"), /não registra/);
  assert.match(reply("Minhas conquistas", { "ax-agenda": "x" }), /Não consegui/);
});
test("Consultas locais de planejamento respeitam o escopo", () => {
  assert.match(reply("Meu patrimônio"), /0,00/);
  assert.match(
    reply("Minhas assinaturas", {
      "ax-subscriptions": JSON.stringify([{ id: "1", name: "Teste", cents: 12000, cycle: 12, active: true, first: "2026-01-01" }]),
    }),
    /10,00/,
  );
  assert.match(reply("Minhas notas"), /Não encontrei/);
  assert.equal(reply("Quanto gastei de Uber em novembro?"), null);
});
test("Evolução usa as datas e cotações fornecidas pela API", () => {
  const series = [
    { date: "2026-12-21", USD: 5, EUR: 6 },
    { date: "2026-12-22", USD: 5.5, EUR: 7 },
  ];
  const req = rateRequest("Podes consultar o próprio gráfico de evolução em reais, não?", "Quanto está o dólar?");
  assert.match(rateReply(req, series), /5,5000 em 22\/12\/2026 .*10,00%/);
  assert.doesNotMatch(rateReply(req, series), /Euro/);
  assert.match(rateReply(req, null), /Não consegui/);
  assert.match(rateReply(rateRequest("Cotação do euro em 90 dias", ""), series), /não está disponível/);
  assert.equal(rateRequest("Quanto gastei em dólar hoje?", ""), null);
});
test("Assinaturas usam a recorrência do calendário e contam serviços distintos", () => {
  const data = Array.from({ length: 5 }, (_, i) => ({ id: String(i), name: `Plano ${i}`, cents: 1000, cycle: 1, first: "2027-01-10", active: true }));
  data.push({ ...data[0], id: "6", active: false }, { ...data[0], id: "7", first: "2028-03-01" });
  const question = "quantas assinaturas eu tenho registrado pro próximo ano?";
  const now = new Date(2026, 11, 24);
  const ask = (q, prev = "") => subscriptionReply(q, prev, () => data, now);
  assert.equal(ask(question), "Você tem 5 assinaturas com cobrança prevista para 2027.");
  assert.match(ask("Quantas assinaturas de streaming eu tenho?"), /filtro/);
  assert.match(ask("Quais assinaturas em janeiro e março?"), /um mês/);
  assert.match(ask("Quanto vou pagar em assinaturas por mês em 2027?"), /50,00/);
  assert.match(ask("E quais são?", question), /Plano 4/);
  assert.match(ask("E quanto vou pagar?", question), /600,00/);
  assert.match(ask("E no próximo mês?", question), /5 assinaturas.*janeiro de 2027/);
  assert.match(ask("Quantas assinaturas tenho neste ano?"), /não tem/);
  data[0].cycle = 12;
  data[1].first = "2027-12-31";
  assert.match(ask("Quanto vou gastar com assinaturas em 2027?"), /380,00/);
  assert.match(ask("quantas assinaturas em fevereiro de 2027?"), /3 assinaturas/);
  assert.match(ask("quantas assinaturas anuais em 2027?"), /1 assinatura com/);
  assert.equal(ask("Quanto gastei com assinaturas em dezembro?"), null);
  assert.equal(ask("Como cancelar minhas assinaturas?"), null);
  assert.match(reply(question, { "ax-subscriptions": JSON.stringify(data.map((x) => ({ ...x, first: "2020-01-01" }))) }), /^Você tem 6 assinaturas/);
  assert.match(reply(question, { "ax-subscriptions": "x" }), /Não consegui/);
});
