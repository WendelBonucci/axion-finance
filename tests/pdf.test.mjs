import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { guide } from "../src/features/assistente/steveGuide.ts";

const hook = registerHooks({
  resolve(path, ctx, next) {
    return next(path.startsWith(".") && !path.endsWith(".ts") ? path + ".ts" : path, ctx);
  },
});
const { parsePdfRows, isPdf, readPdf } = await import("../src/features/financeiro/domain/pdf.ts");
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
