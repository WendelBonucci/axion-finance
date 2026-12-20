import { hex, lines, pdf } from "@/features/contas/report";
import type { Sheet } from "./model";

export function reportPDF(sheets: Sheet[]) {
  const pages: string[] = [];
  const range = sheets[0].rows[1][1];
  const bank = String(sheets[0].rows[2][1]);
  for (const sheet of sheets) {
    const [head, ...rows] = sheet.rows;
    const widths = head.length === 2 ? [300, 470] : sheet.name === "Maiores despesas" ? [90, 246, 150, 149, 140] : [100, 168, 168, 168, 168];
    let page = "",
      y = 0;
    function text(x: number, y: number, s: string, size = 10, bold = false, color = "0.08 0.15 0.14") {
      page += `BT /F${bold ? 2 : 1} ${size} Tf ${color} rg ${x} ${y} Td <${hex(s)}> Tj ET\n`;
    }
    function begin() {
      page = "";
      text(34, 549, `AXION   /   ${sheet.name}`, 18, true, "0.02 0.42 0.27");
      text(34, 521, `${range}   |   ${bank.slice(0, 65)}`);
      text(34, 22, `Axion Finance   /   ${pages.length + 1}`, 9);
      page += "0.07 0.18 0.15 rg 30 474 782 28 re f\n";
      let x = 38;
      head.forEach((v, i) => {
        text(x, 484, String(v), 10, true, "1 1 1");
        x += widths[i];
      });
      y = 474;
    }
    begin();
    if (!rows.length) text(38, 444, "Sem despesas no período.");
    for (const [n, row] of rows.entries()) {
      const cells = row.map((v, i) =>
        lines(typeof v === "number" ? v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v, Math.floor(widths[i] / 9)),
      );
      const h = 16 + Math.max(...cells.map((c) => c.length)) * 12;
      if (y - h < 40) {
        pages.push(page);
        begin();
      }
      if (n % 2 === 0) page += `0.94 0.97 0.96 rg 30 ${y - h} 782 ${h} re f\n`;
      let x = 38;
      cells.forEach((cell, i) => {
        cell.forEach((s, j) => {
          text(x, y - 18 - 12 * j, s, 9, i === 0);
        });
        x += widths[i];
      });
      y -= h;
    }
    pages.push(page);
  }
  return pdf(pages);
}

function zip(files: Record<string, string>) {
  const encoder = new TextEncoder();
  const local: Uint8Array[] = [],
    central: Uint8Array[] = [];
  let offset = 0;
  function word(n: number) {
    return [n & 255, (n >>> 8) & 255];
  }
  function long(n: number) {
    return [...word(n), ...word(n >>> 16)];
  }
  for (const [path, content] of Object.entries(files)) {
    const name = encoder.encode(path),
      data = encoder.encode(content);
    let crc = -1;
    for (const byte of data) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const meta = [20, 0, 0, 0, 0, 0, 0, 0, 33, 0, ...long(~crc), ...long(data.length), ...long(data.length), ...word(name.length), 0, 0];
    const header = Uint8Array.from([80, 75, 3, 4, ...meta, ...name]);
    local.push(header, data);
    central.push(Uint8Array.from([80, 75, 1, 2, 20, 0, ...meta, ...new Array(10).fill(0), ...long(offset), ...name]));
    offset += header.length + data.length;
  }
  const end = Uint8Array.from([
    80,
    75,
    5,
    6,
    0,
    0,
    0,
    0,
    ...word(central.length),
    ...word(central.length),
    ...long(central.reduce((a, v) => a + v.length, 0)),
    ...long(offset),
    0,
    0,
  ]);
  const body = new Uint8Array(offset + central.reduce((a, v) => a + v.length, 0) + end.length);
  let pos = 0;
  for (const chunk of [...local, ...central, end]) {
    body.set(chunk, pos);
    pos += chunk.length;
  }
  return body;
}
const xml = (s: string) =>
  s
    .replace(/[^\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function workbook(sheets: Sheet[]) {
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pack = "http://schemas.openxmlformats.org/package/2006/relationships";
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const files: Record<string, string> = {};
  files["_rels/.rels"] = `<Relationships xmlns="${pack}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  let types = `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/>`;
  let book = `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>`,
    links = `<Relationships xmlns="${pack}">`;
  sheets.forEach(({ name, rows }, i) => {
    const id = i + 1,
      path = `worksheets/sheet${id}.xml`;
    types += `<Override PartName="/xl/${path}" ContentType="${type}worksheet+xml"/>`;
    links += `<Relationship Id="rId${id}" Type="${rel}/worksheet" Target="${path}"/>`;
    book += `<sheet name="${xml(name)}" sheetId="${id}" r:id="rId${id}"/>`;
    const data = rows
      .map(
        (row, r) =>
          `<row r="${r + 1}">${row
            .map((v, c) => {
              const cell = `<c r="${String.fromCharCode(65 + c)}${r + 1}"`;
              return typeof v === "number" ? `${cell}><v>${v}</v></c>` : `${cell} t="inlineStr"><is><t>${xml(v)}</t></is></c>`;
            })
            .join("")}</row>`,
      )
      .join("");
    files[`xl/${path}`] =
      `<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="2" width="42" customWidth="1"/><col min="3" max="5" width="26" customWidth="1"/></cols><sheetData>${data}</sheetData></worksheet>`;
  });
  files["xl/workbook.xml"] = `${book}</sheets></workbook>`;
  files["xl/_rels/workbook.xml.rels"] = `${links}</Relationships>`;
  files["[Content_Types].xml"] = `${types}</Types>`;
  return zip(files);
}
export function exportFile(type: "pdf" | "xlsx", data: Sheet[], name: string) {
  const blob =
    type === "pdf"
      ? new Blob([reportPDF(data)], { type: "application/pdf" })
      : new Blob([workbook(data)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.${type}`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
