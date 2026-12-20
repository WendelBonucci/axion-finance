import { type Entry, parseMoney } from "./ledger";

function fields(line: string, sep: string) {
  const values = [""];
  let quote = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quote && line[i + 1] === '"') {
        values[values.length - 1] += '"';
        i++;
      } else quote = !quote;
    } else if (c === sep && !quote) values.push("");
    else values[values.length - 1] += c;
  }
  if (quote) throw Error("Aspas inválidas no CSV.");
  return values.map((s) => s.trim());
}
export function extract(text: string, account: string) {
  const rows: Entry[] = [];
  function add(date: string, title: string, amount: string) {
    const iso = date.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3-$2-$1");
    const raw = amount.replace(/R\$|\s/g, "");
    const cents = parseMoney(raw.replace(/^[-+]/, "")) * (raw.startsWith("-") ? -1 : 1);
    if (!/^\d{4}-\d\d-\d\d$/.test(iso) || !Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString().slice(0, 10) !== iso || !title || !cents)
      throw Error(`Dados inválidos no lançamento ${rows.length + 1}. Confira data, descrição e valor.`);
    rows.push({ account, title: title.slice(0, 100), id: crypto.randomUUID(), date: iso, category: "Outros", cents });
  }
  if (/<STMTTRN>/i.test(text)) {
    for (const part of text.split(/<STMTTRN>/i).slice(1)) {
      const get = (tag: string) => part.match(new RegExp(`<${tag}>([^<\\r\\n]+)`, "i"))?.[1]?.trim() || "";
      add(
        get("DTPOSTED")
          .slice(0, 8)
          .replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3"),
        get("MEMO") || get("NAME"),
        get("TRNAMT"),
      );
    }
  } else {
    const [head, ...lines] = text.trim().split(/\r?\n/);
    const sep = head.includes(";") ? ";" : ",";
    const keys = fields(head, sep).map((x) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase());
    for (const line of lines.filter((l) => l.trim())) {
      const row = fields(line, sep);
      if (row.length !== keys.length) throw Error("Confira as colunas e o separador do CSV.");
      const get = (re: RegExp) => row[keys.findIndex((k) => re.test(k))] || "";
      add(get(/^(data|date)$/), get(/^(descricao|historico|title|description|titulo)$/), get(/^(valor|amount)$/));
    }
  }
  if (!rows.length || rows.length > 500) throw Error("Importe entre 1 e 500 lançamentos por vez.");
  return rows;
}
