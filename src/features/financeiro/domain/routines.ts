import type { Entry } from "./ledger";

export function dueEntries(rows: Entry[], today: string) {
  const ids = new Set(rows.map((r) => r.id));
  const added: Entry[] = [];
  const next = rows.map((row) => {
    const rule = row.monthly;
    if (!rule || row.due || row.transfer || row.card || !Number.isInteger(rule.total) || rule.total > 120 || !Number.isInteger(rule.posted) || rule.posted < 1)
      return row;
    const [year, month, day] = row.date.split("-").map(Number);
    let posted = rule.posted;
    for (; posted < rule.total; posted++) {
      const last = new Date(Date.UTC(year, month + posted, 0));
      if (!Number.isFinite(last.getTime())) break;
      last.setUTCDate(Math.min(day, last.getUTCDate()));
      const date = last.toISOString().slice(0, 10);
      if (date > today) break;
      const id = `monthly-${row.id}-${posted}`;
      if (!ids.has(id)) {
        const copy = { ...row, date, id };
        delete copy.receipt;
        delete copy.monthly;
        delete copy.bankRef;
        added.push(copy);
        ids.add(id);
      }
    }
    return posted === rule.posted ? row : { ...row, monthly: { ...rule, posted } };
  });
  return next.some((r, i) => r !== rows[i]) ? [...added.reverse(), ...next] : rows;
}
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export function duplicateIds(rows: Entry[]) {
  const found = new Map<string, string>(),
    result = new Set<string>();
  for (const r of rows) {
    if (r.transfer) continue;
    const key = JSON.stringify([r.date, r.cents, r.account, fold(r.title)]);
    const prior = found.get(key);
    if (prior) {
      result.add(prior);
      result.add(r.id);
    }
    found.set(key, r.id);
  }
  return result;
}
export function matches(r: Entry, q: string) {
  const money = (Math.abs(r.cents) / 100).toFixed(2).replace(".", ",");
  const text = fold(
    [
      r.title,
      r.category,
      r.account,
      r.date.split("-").reverse().join("/"),
      r.transfer ? "transferencia" : r.cents < 0 ? "despesa saida" : "receita entrada",
      money,
    ].join(" "),
  );
  return fold(q)
    .split(/\s+/)
    .every((term) => text.includes(term));
}
