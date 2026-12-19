export type Entry = { due?: string; settled?: boolean; account?: string; id: string; date: string; title: string; category: string; cents: number };
export function period(month: number) {
  return `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, "0")}`;
}
export function parseMoney(raw: string) {
  const value = raw.trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value) && !/^\d+\.\d{1,2}$/.test(value)) return 0;
  const [whole, part = ""] = (/^\d+\.\d{1,2}$/.test(value) ? value : value.replaceAll(".", "").replace(",", ".")).split(".");
  const cents = Number(whole) * 100 + Number(part.padEnd(2, "0"));
  return cents <= 99999999999 ? cents : 0;
}
export type Opening = { account: string; month: string; cents: number };
export type Adjustment = Pick<Entry, "date" | "cents">;

export function adjustments(entries: Entry[], openings: Opening[]): Adjustment[] {
  if (!openings.length) return [];
  const rows = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const balances = new Map<string, number>();
  let i = 0;
  return [...openings]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map(({ account, month, cents }) => {
      const date = `${month}-01`;
      while (i < rows.length && rows[i].date < date) {
        const row = rows[i++];
        if (row.account) balances.set(row.account, (balances.get(row.account) ?? 0) + row.cents);
      }
      const delta = cents - (balances.get(account) ?? 0);
      balances.set(account, cents);
      return { date, cents: delta };
    });
}

export function totals(entries: Entry[], month: number | null, offsets: Adjustment[] = []) {
  const key = month === null ? "" : period(month);
  const rows = entries.filter((e) => !key || e.date.slice(0, 7) === key).sort((a, b) => b.date.localeCompare(a.date));
  const sum = (a: number, e: Adjustment) => a + e.cents;
  const income = rows.filter((e) => e.cents > 0);
  const revenue = income.reduce(sum, 0);
  const result = rows.reduce(sum, 0);
  return {
    rows,
    revenue,
    result,
    expense: revenue - result,
    count: income.length,
    balance:
      entries.filter((e) => !key || e.date.slice(0, 7) <= key).reduce(sum, 0) + offsets.filter((e) => !key || e.date.slice(0, 7) <= key).reduce(sum, 0),
  };
}
export function daily(entries: Entry[], date: string, offsets: Adjustment[] = []) {
  let previous = offsets.reduce((n, e) => (e.date <= date ? n + e.cents : n), 0),
    incoming = 0,
    outgoing = 0;
  for (const e of entries) {
    if (e.date < date) previous += e.cents;
    if (e.date === date) {
      if (e.cents > 0) incoming += e.cents;
      else outgoing -= e.cents;
    }
  }
  return [previous, incoming, outgoing, incoming - outgoing, previous + incoming - outgoing];
}
export function realized(entries: Entry[]) {
  return entries.filter((e) => !e.due || e.settled);
}
export function billStatus(e: Entry, today: string) {
  return e.settled ? 2 : (e.due || e.date) < today ? 1 : 0;
}

export function historySeries(entries: Entry[], offsets: Adjustment[], fallback: number) {
  const groups = new Map<string, { revenue: number; expense: number; adjustment: number; rows: Entry[] }>();
  function group(date: string) {
    const key = date.slice(0, 7);
    const row = groups.get(key) ?? { revenue: 0, expense: 0, adjustment: 0, rows: [] as Entry[] };
    groups.set(key, row);
    return row;
  }
  for (const entry of entries) {
    const row = group(entry.date);
    row.rows.push(entry);
    if (entry.cents > 0) row.revenue += entry.cents;
    else row.expense -= entry.cents;
  }
  for (const offset of offsets) group(offset.date).adjustment += offset.cents;
  if (!groups.size) group(period(fallback));
  let balance = 0;
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, row]) => {
      balance += row.revenue - row.expense + row.adjustment;
      return { ...row, balance, name: key.split("-").reverse().join("/") };
    });
}
