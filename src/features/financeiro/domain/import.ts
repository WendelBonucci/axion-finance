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
const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
export function decodeStatement(bytes: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
export function extract(text: string, account: string) {
  const rows: Entry[] = [];
  if (!account.trim()) throw Error("Selecione o banco do extrato.");
  function add(date: string, title: string, amount: string, ref = "", category = "", type = "") {
    const iso = date.replace(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, (_, d, m, y) => [y, m.padStart(2, "0"), d.padStart(2, "0")].join("-"));
    const raw = amount
      .replace(/R\$|\s/gi, "")
      .replace(/^\((.+)\)$/, "-$1")
      .replace(/^(.*\d)-$/, "-$1");
    const amountText = raw.replace(/^[-+]/, "");
    const n = parseMoney(amountText);
    const debit = /^(d|debito|saida|debit|withdrawal)$/.test(normalize(type));
    const credit = /^(c|credito|entrada|credit|deposit)$/.test(normalize(type));
    const cents = n * (raw.startsWith("-") || debit ? -1 : 1);
    if (
      !/^\d{4}-\d\d-\d\d$/.test(iso) ||
      !Number.isFinite(Date.parse(iso)) ||
      new Date(iso).toISOString().slice(0, 10) !== iso ||
      !title ||
      !cents ||
      ref.length > 240 ||
      (credit && cents < 0) ||
      (debit && raw.startsWith("+")) ||
      /^\d+\.\d{3}$/.test(amountText)
    )
      throw Error(`Confira a data, a descrição e o valor da movimentação ${rows.length + 1}. Use até duas casas decimais.`);
    rows.push({
      account,
      title: title.slice(0, 100),
      id: crypto.randomUUID(),
      date: iso,
      category: category || "Outros",
      cents,
      ...(ref ? { bankRef: ref } : {}),
    });
    if (rows.length > 500) throw Error("Importe até 500 lançamentos por arquivo.");
  }
  if (/<STMTTRN\s*>/i.test(text)) {
    if ((text.match(/<BANKACCTFROM>|<CCACCTFROM>/gi)?.length ?? 0) > 1) throw Error("Use um extrato de uma conta por vez.");
    if (/<CURDEF>\s*(?!BRL)[A-Z]{3}/i.test(text)) throw Error("Use um extrato em reais.");
    for (const chunk of text.split(/<STMTTRN\s*>/i).slice(1)) {
      const part = chunk.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i, 1)[0];
      const get = (tag: string) =>
        (part.match(new RegExp(`<${tag}>\\s*([^<\\r\\n]+)`, "i"))?.[1]?.trim() ?? "").replaceAll("&amp;", "&").replaceAll("&quot;", '"');
      const amount = get("TRNAMT");
      if (!/^[-+]?\d+(?:[.,]\d{1,2}0*)?$/.test(amount)) throw Error("Valor OFX inválido ou com fração de centavo.");
      add(
        get("DTPOSTED")
          .slice(0, 8)
          .replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3"),
        get("MEMO") || get("NAME"),
        amount.replace(/([.,]\d\d)0+$/, "$1"),
        get("FITID"),
      );
    }
  } else {
    const lines = text
      .replace(/^\uFEFF/, "")
      .split(/\r\n?|\n/)
      .filter((l) => l.trim());
    const start = lines
      .slice(0, 15)
      .findIndex((l) =>
        l.split(/[,;\t]/).some((cell) => /^(data(?: do lancamento| da transacao)?|date|release_date)$/.test(normalize(cell.replaceAll('"', "")))),
      );
    if (start < 0) throw Error("Cabeçalho não reconhecido. Use Data, Descrição e Valor.");
    const head = lines[start];
    const sep = head.includes(";") ? ";" : head.includes("\t") ? "\t" : ",";
    const keys = fields(head, sep).map(normalize);
    for (const line of lines.slice(start + 1)) {
      const row = fields(line, sep);
      if (row.length !== keys.length) throw Error(`Confira as colunas da movimentação ${rows.length + 1}.`);
      const get = (re: RegExp) => row[keys.findIndex((k) => re.test(k))] || "";
      const debit = get(/^(debito|saida|debit)$/),
        credit = get(/^(credito|entrada|credit)$/);
      const amount = get(/^(valor(?: \(r\$\))?|amount|transaction_net_amount|valor liquido)$/);
      if (amount && (credit || debit)) throw Error("Use apenas Valor ou Débito e Crédito.");
      if (!amount && Boolean(debit) === Boolean(credit)) throw Error("Use uma coluna Valor ou preencha apenas Débito ou Crédito por linha.");
      add(
        get(/^(data(?: do lancamento| da transacao)?|date|release_date)$/),
        get(/^(descricao|historico|title|description|titulo|transaction_type|detalhe)$/),
        amount || debit || credit,
        get(/^(id|identificador|fitid|reference_id)$/),
        get(/^(categoria|category)$/),
        amount ? get(/^(tipo|d\/c|natureza)$/) : debit ? "D" : "C",
      );
    }
  }
  if (!rows.length) throw Error("O arquivo não contém movimentações.");
  return rows;
}
export function duplicates(entries: Entry[], batch: Entry[]) {
  const refs = new Set<string>(),
    signatures = new Map<string, boolean>(),
    ids = new Set<string>();
  function visit(r: Entry, check: boolean) {
    const ref = r.bankRef && JSON.stringify([r.account, r.bankRef, Math.sign(r.cents)]);
    const signature = JSON.stringify([r.account, r.date, normalize(r.title), r.cents]);
    const withoutRef = signatures.get(signature);
    if (check && ((ref && refs.has(ref)) || withoutRef || (!ref && signatures.has(signature)))) ids.add(r.id);
    if (ref) refs.add(ref);
    signatures.set(signature, !!withoutRef || !ref);
  }
  for (const e of entries) if (!e.due || e.settled) visit(e, false);
  for (const e of batch) visit(e, true);
  return ids;
}
