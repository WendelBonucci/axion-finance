import { extract } from "./import";

import type { StatementBalance } from "./reconcile";
import { parseMoney } from "./ledger";

type Text = { str: string; transform: number[]; width: number };
export function pageLines(items: Text[]) {
  const lines: string[] = [];
  let y = Infinity;
  let row: Text[] = [];
  function finish() {
    row.sort((a, b) => a.transform[4] - b.transform[4]);
    let right = 0;
    let text = "";
    for (const item of row) {
      const x = item.transform[4];
      text += (x - right > 1.5 ? " " : "") + item.str;
      right = x + item.width;
    }
    if (text.trim()) lines.push(text.trim());
    row = [];
  }
  for (const item of items.sort((a, b) => b.transform[5] - a.transform[5])) {
    if (Math.abs(y - item.transform[5]) > 2.5) {
      finish();
      y = item.transform[5];
    }
    row.push(item);
  }
  finish();
  return lines;
}

const dateStart = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/;
const money = /(?:[+-]\s*)?(?:R\s*\$\s*)?[+-]?\s*(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?!\d)/gi;
const unsupported = "Não reconheci a tabela do Mercado Pago. Use o PDF original com texto ou exporte em OFX ou CSV.";

export function parsePdfRows(lines: string[], account: string) {
  if (!lines.length) throw Error("PDF sem texto selecionável. Use o extrato digital ou exporte em OFX ou CSV.");
  if (lines.some(line => line.length > 2500)) throw Error(unsupported);
  const clean = lines.map(line => line.replace(/[−–—]/g, "-").replace(/\s+/g, " ").trim());
  const header = clean.join(" ").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (!/mercado\s*pago/.test(header) || !/descricao|detalhe|historico/.test(header) || !/valor/.test(header)) throw Error(unsupported);
  const hasBalance = /valor\s*(?:\(r\$\))?\s*saldo/.test(header);
  const csv = ["Data;Descrição;Valor;ID"];
  for (let i = 0; i < clean.length; i++) {
    const match = clean[i].match(dateStart);
    if (!match) continue;
    let body = clean[i].slice(match[0].length).trim();
    if (/^(?:a|ate|até|-)\s*\d{1,2}[./-]/i.test(body) || /^saldo\b/i.test(body)) continue;
    for (let j = i + 1; j < Math.min(i + 6, clean.length) && !dateStart.test(clean[j]); j++) {
      if (/^(?:saldo|total|data |período|mercado pago|página|data de geração|ouvidoria|sac)\b/i.test(clean[j])) break;
      if ((body.match(money)?.length ?? 0) >= 2) break;
      body += " " + clean[j];
    }
    const amounts = [...body.matchAll(money)];
    if (!amounts.length || amounts.length > 2 || (hasBalance && amounts.length !== 2)) {
      throw Error(`Não foi possível separar valor e saldo em ${match[0]}. Confira o PDF ou use OFX/CSV.`);
    }
    const prefix = body.slice(0, amounts[0].index).trim();
    const ref = prefix.match(/(?:^|\s)(\d{7,30})$/)?.[1] || "";
    const title = (ref ? prefix.slice(0, -ref.length) : prefix).trim();
    if (!title || /^saldo\b/i.test(title)) throw Error(unsupported);
    const value = amounts[0][0].replace(/R\s*\$|\s/gi, "");
    csv.push(`${match[1]}/${match[2]}/${match[3]};"${title.replaceAll('"', '""')}";${value};${ref}`);
    if (csv.length > 501) throw Error("Importe até 500 lançamentos por arquivo.");
  }
  if (csv.length === 1) throw Error(unsupported);
  return extract(csv.join("\n"), account);
}

function signedCents(value: string) {
  const raw = value.replace(/\s/g, "").replace(/[−–—]/g, "-");
  if (!/^(?:[+-]?R\$|R\$[+-]?)(?:\d+|\d{1,3}(?:\.\d{3})+),\d{2}$/.test(raw)) throw Error(unsupported);
  return (raw.includes("-") ? -1 : 1) * parseMoney(raw.replace(/R\$|[+-]/g, ""));
}

export function parseMercadoPages(pages: Text[][], account: string, report?: (info: StatementBalance) => void) {
  const first = pages[0] ?? [];
  const label = (t: Text) => t.str.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (!first.some(t => label(t) === "detalhe dos movimentos") || !first.some(t => label(t) === "id da operacao")) return null;
  const x = (t: Text) => t.transform[4];
  const y = (t: Text) => t.transform[5];
  const mismatch = "Os valores não conferem com os saldos do PDF. Nenhum lançamento foi importado. Use OFX ou CSV.";
  function summary(key: string) {
    const field = first.find(t => label(t) === key + ":");
    if (!field) throw Error(unsupported);
    const amount = first.filter(t => x(t) > x(field) && Math.abs(y(t) - y(field)) < 3 && t.str.includes("R$")).sort((a,b) => x(a)-x(b))[0];
    if (!amount) throw Error(unsupported);
    return signedCents(amount.str);
  }
  let balance = summary("saldo inicial");
  let income = 0;
  let expenses = 0;
  let carry = "";
  const csv = ["Data;Descrição;Valor;ID"];
  for (const items of pages) {
    const heading = items.find(t => label(t) === "descricao");
    if (!heading) throw Error(unsupported);
    const table = items.filter(t => y(t) < y(heading) - 4 && t.str.trim()).sort((a,b) => y(b)-y(a));
    const dates = table.filter(t => dateStart.test(t.str.trim()) && x(t) < x(heading));
    if (dates.length + csv.length > 501) throw Error("Importe até 500 lançamentos por arquivo.");
    const groups: Text[][] = [];
    for (const item of table) {
      if (Math.abs(x(item) - x(heading)) > 2) continue;
      const last = groups.at(-1)?.at(-1);
      if (!last || y(last) - y(item) > 17) groups.push([]);
      groups[groups.length - 1].push(item);
    }
    if (groups.length < dates.length || groups.length > dates.length + 1) throw Error(unsupported);
    for (const [index, date] of dates.entries()) {
      const group = groups[index];
      if (!group.some(t => Math.abs(y(t) - y(date)) < 10)) throw Error(unsupported);
      const title = [carry, ...group.map(t => t.str.trim())].join(" ").trim();
      carry = "";
      const cells = table.filter(t => x(t) > x(heading) + 2 && Math.abs(y(t) - y(date)) < 3).sort((a,b) => x(a)-x(b));
      if (cells.length !== 3 || !/^\d{7,30}$/.test(cells[0].str.trim())) throw Error(unsupported);
      const amount = signedCents(cells[1].str);
      balance += amount;
      if (balance !== signedCents(cells[2].str)) throw Error(mismatch);
      if (amount > 0) income += amount;
      else expenses += amount;
      const stamp = date.str.trim().replace(/[.-]/g, "/");
      csv.push(`${stamp};"${title.replaceAll('"', '""')}";${(amount / 100).toFixed(2)};${cells[0].str.trim()}`);
      if (csv.length > 501) throw Error("Importe até 500 lançamentos por arquivo.");
    }
    if (groups.length > dates.length) carry = groups[dates.length].map(t => t.str.trim()).join(" ");
  }
  if (carry || income !== summary("entradas") || expenses !== summary("saidas") || balance !== summary("saldo final")) throw Error(mismatch);
  const rows = extract(csv.join("\n"), account);
  const period = first.map(t => t.str).join(" ").match(/(\d{2})[-/](\d{2})[-/](\d{4})\s+(?:al|a|até)\s+(\d{2})[-/](\d{2})[-/](\d{4})/i);
  if (period) {
    const start = `${period[3]}-${period[2]}-${period[1]}`;
    const end = `${period[6]}-${period[5]}-${period[4]}`;
    if (rows.every(row => row.date >= start && row.date <= end)) {
      report?.({ account, start, end, initial: summary("saldo inicial"), final: balance });
    }
  }
  return rows;
}

export function isPdf(file: File) {
  return /\.pdf$/i.test(file.name) || file.type.toLowerCase() === "application/pdf";
}

export async function readPdf(file: File, account: string, report?: (info: StatementBalance) => void) {
  if (file.size > 2000000) throw Error("O PDF deve ter até 2 MB.");
  const data = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(data.subarray(0, 5)) !== "%PDF-") throw Error("Arquivo inválido. Selecione o PDF original.");
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs").catch(() => { throw Error("Não foi possível carregar o leitor de PDF. Recarregue a página."); });
  pdf.GlobalWorkerOptions.workerSrc = "/ax-pdf-5.4.624.worker.min.mjs";
  const task = pdf.getDocument({ data, isEvalSupported: false, useSystemFonts: false, disableFontFace: true, stopAtErrors: true });
  const pages: Text[][] = [];
  let size = 0;
  const limit = "PDF muito extenso. Exporte um período menor (até 50 páginas).";
  try {
    const doc = await task.promise;
    if (doc.numPages > 50) throw Error(limit);
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const items: Text[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str) continue;
        size += item.str.length;
        if (size > 500000) throw Error(limit);
        items.push(item);
      }
      pages.push(items);
      page.cleanup();
    }
  } catch (err) {
    if (err instanceof Error && err.name === "PasswordException") throw Error("PDF protegido por senha. Exporte uma cópia sem senha ou use OFX/CSV.");
    if (err instanceof Error && err.message === limit) throw err;
    throw Error("Falha ao ler o PDF. Confira se o arquivo abre normalmente ou use OFX/CSV.");
  } finally {
    await task.destroy();
  }
  return parseMercadoPages(pages, account, report) ?? parsePdfRows(pages.flatMap(pageLines), account);
}
