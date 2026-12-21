import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const hooks = registerHooks({
  resolve(path, ctx, next) {
    return next(path.startsWith(".") && !path.endsWith(".ts") ? `${path}.ts` : path, ctx);
  },
});
const { extract, duplicates, decodeStatement } = await import("../src/features/financeiro/domain/import.ts");
const { budgetRows } = await import("../src/features/financeiro/domain/budget.ts");
const { contextual, replyStyle } = await import("../src/features/assistente/context.ts");
const { answer } = await import("../src/features/assistente/answers.ts");
hooks.deregister();
const today = "2026-12-20";
const rows = extract(
  'Data;Descrição;Valor;Categoria\n01/11/2026;"Uber; casa";-28,94;Uber\n02/11/2026;Salário;1.050,00;Salário\n10/10/2026;Uber;-10,00;Uber',
  "Inter",
);
const limits = [
  { category: "Uber", cents: 5000 },
  { category: "Uber", month: "2026-11", cents: 2000 },
];
const raw = JSON.stringify({ entries: rows, catalog: { account: ["Inter"], income: ["Salário"], expense: ["Uber"], budgets: limits } });
const ask = (q, prev) => contextual(q, raw, prev, today);
const store = new Map([
  ["ax-agenda", JSON.stringify([{ title: "Cliente", starts: "2026-12-21T16:00:00Z", done: false }])],
  ["ax-goals", JSON.stringify([{ name: "Notebook", initial: 200, target: 600, monthly: 100, moves: [] }])],
  ["vt-board-24323", JSON.stringify([{ title: "Relatório", items: [], status: 0, day: 20 }])],
]);
const output = (q) => answer(raw, q, { keys: () => [...store.keys()], getItem: (k) => store.get(k) }, "pt-BR", today);
test("CSV brasileiro, valores com milhar, aspas e colunas separadas", () => {
  assert.deepEqual(
    rows.map((e) => e.cents),
    [-2894, 105000, -1000],
  );
  assert.equal(rows[0].title, "Uber; casa");
  const csv = "Data;Histórico;Débito;Crédito\n1/2/2026;Loja;10,90;\n2/2/2026;Pix;;25,30";
  assert.deepEqual(
    extract(decodeStatement(Uint8Array.from(Buffer.from(csv, "latin1")).buffer), "Inter").map((r) => r.cents),
    [-1090, 2530],
  );
  assert.equal(extract('Date,Description,Amount\n2026-11-02,"Loja, centro",-15.25', "Inter")[0].cents, -1525);
});
test("OFX SGML e XML, identificação por conta e duplicatas no lote", () => {
  const text = "<OFX><CURDEF>BRL<STMTTRN><DTPOSTED>20261101120000[-3:BRT]<TRNAMT>-28.9400<FITID>abc<NAME>Loja &amp; Cia</STMTTRN></OFX>";
  const items = extract(text, "Inter");
  assert.equal(items[0].title, "Loja & Cia");
  const xml = extract("<OFX><STMTTRN><DTPOSTED>20261101</DTPOSTED><TRNAMT>-28.94</TRNAMT><FITID>abc</FITID><MEMO>Outro nome</MEMO></STMTTRN></OFX>", "Inter");
  assert.equal(duplicates(items, xml).size, 1);
  assert.equal(duplicates(items, extract(text, "Nubank")).size, 0);
  assert.equal(duplicates([], rows.concat(extract("Data;Descrição;Valor\n10/10/2026;UBER;-10", "Inter"))).size, 1);
});
test("Extratos inválidos não geram importação parcial", () => {
  for (const csv of [
    "Data;Descrição;Valor\n31/02/2026;Teste;10",
    "Data;Descrição;Valor\n01/01/2026;Loja;0",
    "<OFX><CURDEF>USD<STMTTRN><TRNAMT>1<DTPOSTED>20261101<NAME>Shop",
  ])
    assert.throws(() => extract(csv, "Inter"));
});
test("Limite do mês substitui o recorrente e ignora transferências e contas em aberto", () => {
  const all = [...rows, { ...rows[0], transfer: "test" }, { ...rows[0], due: "2026-11-01", settled: false }];
  assert.equal(budgetRows(all, limits, "2026-11")[0].left, -894);
  assert.equal(budgetRows(all, limits, "2026-10")[0].left, 4000);
  assert.equal(budgetRows(all, limits, "2027-01")[0].spent, 0);
});
test("Continuação preserva categoria e banco, trocando o período", () => {
  const base = ask("Quanto gastei com Uber no Inter em novembro?");
  assert.equal(base.account, "Inter");
  assert.match(output(base).summary, /28,94/);
  const next = ask("E em outubro?", base);
  assert.equal(next.category, "Uber");
  assert.equal(next.account, "Inter");
  assert.match(output(next).summary, /10,00/);
  assert.match(output(ask("Compare meus gastos de novembro e outubro")).summary, /18,94/);
  assert.match(output(ask("Como está meu orçamento de Uber em novembro?")).lines[0], /8,94/);
  assert.equal(ask("Registre uma despesa de R$ 12"), null);
});
test("Consultas locais de agenda, objetivos e tarefas", () => {
  assert.match(output(ask("O que tenho na agenda amanhã?")).lines[0], /Cliente/);
  assert.match(output(ask("Quais são minhas metas?")).lines[0], /Notebook/);
  assert.match(output(ask("Minhas tarefas de hoje")).lines[0], /Relatório/);
});
test("Mantém a referência do mês anterior e ordena a maior despesa", () => {
  const base = ask("Quanto gastei com Uber em novembro?");
  const prev = ask("E no mês anterior?", base);
  assert.equal(prev.from, "2026-10-01");
  assert.equal(prev.to, "2026-10-31");
  assert.match(output(ask("E qual foi a maior?", base)).summary, /maior valor/);
  assert.equal(ask("Como defino meu orçamento?"), null);
});

test("Perguntas de valor mostram só o total e preservam os filtros para os detalhes", () => {
  const items = Array.from({ length: 17 }, (_, i) => ({ ...rows[0], id: String(i), cents: i === 16 ? -5278 : -2000 }));
  const ledger = JSON.stringify({ ...JSON.parse(raw), entries: [...items, rows[2]] });
  const render = (query) => answer(ledger, query, {}, "pt-BR", today);
  for (const text of ["Quanto gastei de uber em novembro?", "Gostaria de saber quanto gastei no mês de novembro com uber"]) {
    const query = replyStyle(text, contextual(text, ledger, undefined, today));
    const reply = render(query);
    assert.equal(reply.summary.replaceAll("\u00a0", " "), "Você gastou R$ 372,78");
    assert.deepEqual(reply.lines, []);
    const details = "Mostre os detalhes";
    assert.equal(render(replyStyle(details, contextual(details, ledger, query, today), query)).lines.length, 17);
    const next = "E em outubro?";
    const other = render(replyStyle(next, contextual(next, ledger, query, today), query));
    assert.equal(other.summary.replaceAll("\u00a0", " "), "Você gastou R$ 10,00");
    assert.deepEqual(other.lines, []);
  }
});
test("Pedidos explícitos de lista mantêm os itens, inclusive com consulta interpretada pelo Groq", () => {
  const query = { ...ask("Quanto gastei com Uber em novembro?"), category: "", search: "Uber" };
  assert.equal(output(replyStyle("Quanto gastei? Liste as corridas", query)).lines.length, 1);
  assert.deepEqual(output(replyStyle("Quanto gastei?", query)).lines, []);
  assert.equal(output(replyStyle("Quais foram minhas despesas?", query)).lines.length, 1);
});

test("Avisos semanais agrupam apenas tipos escolhidos e não repetem a mesma semana", async () => {
  const resolver = registerHooks({
    resolve(path, ctx, next) {
      return next(path.startsWith(".") && !path.endsWith(".ts") ? `${path}.ts` : path, ctx);
    },
  });
  const { digest } = await import("../src/features/notificacoes/digest.ts");
  resolver.deregister();
  const now = new Date(2026, 11, 20, 12);
  const rows = new Map([
    [
      "ax-goals",
      [
        { initial: 90, target: 100, moves: [] },
        { initial: 100, target: 100, moves: [] },
      ],
    ],
    [
      `vt-board-${2026 * 12 + 11}`,
      [
        { day: 19, status: 0, items: [] },
        { day: 19, status: 2, items: [] },
        { day: 21, status: 0, items: [] },
      ],
    ],
    ["valtrenza-ledger-v1", [{ date: "2026-12-07" }, { date: "2026-12-14" }, { date: "2026-12-09", transfer: "x" }, { date: "2026-12-10", due: "2026-12-10" }]],
  ]);
  const store = { keys: () => [...rows.keys()], getItem: (k) => JSON.stringify(rows.get(k)) ?? null };
  const flags = { goals: true, tasks: true, weekly: true, bills: true };
  assert.deepEqual(digest(store, flags, now), { week: "2026-12-14", goals: 1, tasks: 1, movements: 1 });
  assert.equal(digest(store, { ...flags, weekly: false, goals: false, tasks: false }, now), null);
  rows.set("ax-last-digest", "2026-12-14");
  assert.equal(digest(store, flags, now), null);
});
