import { billStatus, type Entry } from "@/features/financeiro/domain/ledger";

type Bill = Entry & { due: string };
const date = (value: string) => value.split("-").reverse().join("/");
const green = "0.02 0.42 0.27";
const ink = "0.08 0.15 0.14";
const muted = "0.31 0.38 0.38";

export function hex(value: string) {
  return Array.from(value.normalize("NFC").replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'"), (c) => {
    const code = c === "•" ? 149 : c.charCodeAt(0);
    return (code > 255 ? 63 : code).toString(16).padStart(2, "0");
  }).join("");
}

export function lines(value: string, width: number) {
  const result: string[] = [];
  let rest = value.trim().replace(/\s+/g, " ");
  while (rest.length > width) {
    const cut = rest.lastIndexOf(" ", width);
    const end = cut > 0 ? cut : width;
    result.push(rest.slice(0, end));
    rest = rest.slice(end).trimStart();
  }
  result.push(rest);
  return result;
}

export function pdf(pages: string[]) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] >>`,
    ...["Helvetica", "Helvetica-Bold"].map((font) => `<< /Type /Font /Subtype /Type1 /BaseFont /${font} /Encoding /WinAnsiEncoding >>`),
  ];
  for (const page of pages) {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objects.length + 2} 0 R >>`,
    );
    objects.push(`<< /Length ${page.length} >>\nstream\n${page}endstream`);
  }
  let file = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f \n"];
  for (const obj of objects) {
    offsets.push(`${String(file.length).padStart(10, "0")} 00000 n \n`);
    file += `${offsets.length - 1} 0 obj\n${obj}\nendobj\n`;
  }
  return `${file}xref\n0 ${offsets.length}\n${offsets.join("")}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${file.length}\n%%EOF\n`;
}

export function billsReport(rows: Bill[], income: boolean, month: string, today: string, format: (n: number) => string) {
  const pages: string[] = [];
  const states = ["Pendente", "Vencido", income ? "Recebido" : "Pago"];
  const sum = (items: Bill[]) => format(items.reduce((total, item) => total + Math.abs(item.cents), 0));
  const columns = [38, 267, 410, 558, 642, 730];
  let page = "",
    y = 0;
  function text(x: number, baseline: number, value: string, size = 9, color = ink, bold = false) {
    page += `BT /${bold ? "F2" : "F1"} ${size} Tf ${color} rg ${x} ${baseline} Td <${hex(value)}> Tj ET\n`;
  }
  function begin() {
    page = "";
    text(38, 551, "AXION", 17, green, true);
    text(126, 551, income ? "Contas a receber" : "Contas a pagar", 17, ink, true);
    text(607, 552, `${month === "todos" ? "Todas as datas" : `Vencimento: ${date(month)}`}   |   Emissão: ${date(today)}`, 10, muted);
    ["Total", ...states].forEach((label, i) => {
      const group = i ? rows.filter((e) => billStatus(e, today) === i - 1) : rows;
      text(38 + i * 195, 517, `${label} (${group.length})`, 9, muted);
      text(38 + i * 195, 499, sum(group), 13, i === 2 ? "0.7 0.18 0.2" : green, true);
    });
    page += `${ink} rg 30 453 782 26 re f\n`;
    ["Descrição", "Categoria", "Banco / Conta", "Vencimento", "Status / Baixa", "Valor"].forEach((label, i) => {
      text(columns[i], 463, label, 9, "1 1 1", true);
    });
    text(38, 22, "Axion   /   Relatório de contas selecionadas", 9, muted);
    text(741, 22, `Página ${pages.length + 1}`, 9, muted);
    y = 453;
  }
  begin();
  rows.forEach((e, index) => {
    const state = billStatus(e, today);
    const fields = [
      lines(e.title, 24),
      lines(e.category, 15),
      lines(e.account || "Sem conta", 16),
      [date(e.due)],
      e.settled ? [states[state], date(e.date)] : [states[state]],
      [format(Math.abs(e.cents))],
    ];
    const height = 17 + 12 * Math.max(...fields.map((field) => field.length));
    if (y - height < 40) {
      pages.push(page);
      begin();
    }
    if (index % 2 === 0) page += `0.95 0.97 0.96 rg 30 ${y - height} 782 ${height} re f\n`;
    for (const [i, field] of fields.entries()) {
      for (const [j, line] of field.entries()) text(columns[i], y - 17 - 12 * j, line, 9, i === 4 && state === 2 ? green : ink, i === 5);
    }
    y -= height;
  });
  pages.push(page);
  return pdf(pages);
}

export function downloadBills(...args: Parameters<typeof billsReport>) {
  const url = URL.createObjectURL(new Blob([billsReport(...args)], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `Axion-${args[1] ? "receber" : "pagar"}-${args[2]}.pdf`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
