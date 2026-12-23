import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { guide } from "../src/features/assistente/steveGuide.ts";

const hook = registerHooks({
  resolve(path, ctx, next) {
    return next(path.startsWith(".") && !path.endsWith(".ts") ? path + ".ts" : path, ctx);
  },
});
const { parseMercadoPages, parsePdfRows, isPdf, readPdf } = await import("../src/features/financeiro/domain/pdf.ts");
const { duplicates } = await import("../src/features/financeiro/domain/import.ts");
hook.deregister();

const header = ["Mercado Pago", "05/12/2026 a 23/12/2026", "Saldo inicial R$ 100,00", "Data Descrição ID da operação Valor Saldo"];
test("PDF distingue saldo, débito, crédito e identificador em páginas diferentes", () => {
  const rows = parsePdfRows([...header, "05-12-2026 Pix enviado 123456789 R$ -23,15 R$ 76,85", ...header,
    "23/12/2026 Pix recebido", "Cliente 99999999 + R$ 1.000,00 R$ 1.076,85"], "Mercado Pago");
  assert.deepEqual(rows.map(r => [r.date, r.cents, r.bankRef]), [["2026-12-05", -2315, "123456789"], ["2026-12-23", 100000, "99999999"]]);
  assert.equal(duplicates(rows, rows).size, 2);
});
test("PDF exige texto, estrutura reconhecida e valores inequívocos", () => {
  assert.throws(() => parsePdfRows([], "MP"), /texto/);
  assert.throws(() => parsePdfRows(["Recibo de pagamento"], "MP"), /tabela/);
  assert.throws(() => parsePdfRows([...header, "05/12/2026 Pix R$ 10,00"], "MP"), /saldo/);
  assert.throws(() => parsePdfRows([...header, "31/02/2026 Pix -R$ 10,00 R$ 90,00"], "MP"), /data/);
});
test("PDF aceita extensão ou MIME e rejeita conteúdo falso e tamanho excessivo", async () => {
  assert.ok(isPdf(new File([], "EXTRATO.PDF")));
  assert.ok(isPdf(new File([], "extrato", { type: "application/pdf" })));
  await assert.rejects(readPdf(new File(["dados"], "extrato.pdf"), "MP"), /inválido/);
  await assert.rejects(readPdf(new File([new Uint8Array(2000001)], "extrato.pdf"), "MP"), /2 MB/);
  assert.match(guide("Como importar extrato PDF?", "pt-BR"), /Mercado Pago/);
});

test("Mercado Pago reúne descrições entre páginas e verifica o saldo de cada linha", () => {
  const cell = (str, x, y) => ({ str, transform: [1, 0, 0, 1, x, y], width: 10 });
  const head = [cell("Descrição", 90, 440), cell("ID da operação", 190, 440)];
  const first = [
    cell("DETALHE DOS MOVIMENTOS", 160, 460), ...head,
    cell("Saldo inicial:", 40, 510), cell("R$ 100,00", 90, 510),
    cell("Entradas:", 160, 520), cell("R$ 0,00", 210, 520),
    cell("Saidas:", 160, 500), cell("R$ -10,00", 210, 500),
    cell("Saldo final:", 320, 510), cell("R$ 90,00", 370, 510),
    cell("Pagamento com Pix", 90, 95),
  ];
  const next = [...head, cell("Loja", 90, 412), cell("01-01-2026", 40, 414),
    cell("12345678", 190, 414), cell("R$ -10,00", 300, 414), cell("R$ 90,00", 370, 414)];
  const rows = parseMercadoPages([first, next], "Mercado Pago");
  assert.equal(rows[0].title, "Pagamento com Pix Loja");
  assert.equal(rows[0].cents, -1000);
  next.at(-1).str = "R$ 80,00";
  assert.throws(() => parseMercadoPages([first, next], "Mercado Pago"), /saldos/);
});

test("Distingue operações iguais com IDs diferentes e estornos com o mesmo ID", () => {
  const [row] = parsePdfRows([...header, "01/01/2026 Loja 12345678 R$ -10,00 R$ 90,00"], "Mercado Pago");
  const batch = [row, { ...row, id: "segunda", bankRef: "87654321" }, { ...row, id: "estorno", cents: 1000 }];
  assert.equal(duplicates([], batch).size, 0);
  assert.equal(duplicates(batch, batch).size, 3);
  assert.ok(duplicates([{ ...row, bankRef: undefined }], [row]).has(row.id));
});
