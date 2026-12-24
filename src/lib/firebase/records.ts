export const books = ["transactions", "accounts", "categories", "bills", "cards", "tasks", "goals", "settings"] as const;
export const ledgerKey = "valtrenza-ledger-v1";
export const marker = "schema-v2";
type Book = (typeof books)[number];
type Item = Record<string, unknown>;
export type Row = { source: string; group: string; position: number; item: Item };
export type Records = Map<string, Row>;
export type Values = Map<string, string>;

export function recordId(id: string) {
  const result = `r-${encodeURIComponent(id)}`;
  if (result.length > 1450) throw Error("ID muito longo");
  return result;
}

export function canonical(data: unknown): string {
  return JSON.stringify(data, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}

export function splitRecords(values: Values) {
  const out: Records = new Map();
  for (const [source, raw] of values) {
    if (source === marker) throw Error("Chave reservada");
    const value = JSON.parse(raw);
    function put(book: Book, group: string, id: string, position: number, item: Item) {
      const path = `${book}/${recordId(id)}`;
      if (out.has(path) || !item || typeof item !== "object" || Array.isArray(item)) throw Error("Registro inválido ou repetido");
      out.set(path, { source, group, position, item });
    }
    function list(group: string, rows: unknown[], book: Book) {
      if (!Array.isArray(rows)) throw Error("Lista inválida");
      rows.forEach((v, i) => {
        if (typeof v !== "string" && (!v || typeof v !== "object" || Array.isArray(v))) throw Error("Registro inválido");
        const item: Item = typeof v === "string" ? { name: v } : (v as Item);
        const id = typeof v === "string" ? v : item.id;
        if (typeof id !== "string" || !id) throw Error("Registro sem identificador");
        const target = group === "entries" && item.due ? "bills" : book;
        const key = group === "entries" ? id : JSON.stringify([source, group, id]);
        put(target, group, key, i - rows.length, item);
      });
    }
    const meta: Item = {};
    if (source === ledgerKey) {
      const array = Array.isArray(value);
      const { entries, catalog, ...extra } = array ? { entries: value } : value;
      list("entries", entries, "transactions");
      meta.array = array;
      meta.extra = extra;
      if (catalog) {
        const rest = { ...catalog };
        const groups: string[] = [];
        for (const group of ["account", "income", "expense", "cards", "purchases"]) {
          if (!(group in rest)) continue;
          const book = group === "account" ? "accounts" : group === "cards" || group === "purchases" ? "cards" : "categories";
          list(group, rest[group], book);
          groups.push(group);
          delete rest[group];
        }
        meta.groups = groups;
        meta.catalog = rest;
      }
    } else if (source === "ax-goals") list("goals", value, "goals");
    else if (/^vt-board-\d+(-extra-.+)?$/.test(source)) list("tasks", value, "tasks");
    else meta.value = value;
    put("settings", "source", source, 0, meta);
  }
  return out;
}

export function joinRecords(rows: Records) {
  const values: Values = new Map();
  const bySource = new Map<string, Row[]>();
  for (const r of rows.values()) {
    const list = bySource.get(r.source) ?? [];
    list.push(r);
    bySource.set(r.source, list);
  }
  for (const [source, items] of bySource) {
    const meta = items.find((r) => r.group === "source")?.item;
    if (!meta) throw Error("Histórico incompleto");
    items.sort((a, b) => a.position - b.position);
    const group = (name: string) => items.filter((r) => r.group === name).map((r) => r.item);
    let value: unknown;
    if (source === ledgerKey) {
      const entries = group("entries");
      const ledger: Item = { ...(meta.extra as Item), entries };
      if (Array.isArray(meta.groups)) {
        const catalog = { ...(meta.catalog as Item) };
        for (const name of meta.groups) catalog[name] = ["account", "income", "expense"].includes(name) ? group(name).map((v) => v.name) : group(name);
        ledger.catalog = catalog;
      }
      value = meta.array ? entries : ledger;
    } else if (source === "ax-goals") value = group("goals");
    else if ("value" in meta) value = meta.value;
    else value = group("tasks");
    values.set(source, JSON.stringify(value));
  }
  return values;
}

export function verify(values: Values, rows: Records) {
  const restored = joinRecords(rows);
  if (restored.size !== values.size) throw Error("Quantidade divergente");
  for (const [key, raw] of values) {
    const result = restored.get(key);
    if (!result || canonical(JSON.parse(raw)) !== canonical(JSON.parse(result))) throw Error("Falha na conferência");
  }
}

export function patchRecords(previous: Records, changes: Values) {
  const replacement = splitRecords(changes);
  const records = new Map(previous);
  const paths: string[] = [];
  for (const [path, row] of previous) {
    if (!changes.has(row.source)) continue;
    if (!replacement.has(path)) {
      records.delete(path);
      paths.push(path);
    }
  }
  for (const [path, row] of replacement) {
    const old = previous.get(path);
    if (old && old.source !== row.source) throw Error("Registro duplicado");
    if (canonical(old) === canonical(row)) continue;
    records.set(path, row);
    paths.push(path);
  }
  return { records, paths };
}
