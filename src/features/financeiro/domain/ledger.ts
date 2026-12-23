export type Entry = {
  monthly?: { total: number; posted: number };
  receipt?: string;
  bankRef?: string;
  foreign?: { currency: string; cents: number; rate: string };
  transfer?: string;
  card?: string;
  due?: string;
  settled?: boolean;
  account?: string;
  id: string;
  date: string;
  title: string;
  category: string;
  cents: number;
};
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
export type Opening = { account: string; month: string; cents: number; delta?: number; asOf?: string };
export type Adjustment = Pick<Entry, "date" | "cents">;

export const openingDate = (o: Opening) => o.asOf ?? `${o.month}-01`;

export function freezeOpenings(entries: Entry[], openings: Opening[]): Opening[] {
  if (!openings.length) return [];
  const rows = realized(entries).sort((a, b) => a.date.localeCompare(b.date));
  const balances = new Map<string, number>();
  let i = 0;
  return [...openings]
    .sort((a, b) => openingDate(a).localeCompare(openingDate(b)) || Number(!!a.asOf) - Number(!!b.asOf))
    .map((opening) => {
      const { account, month, cents, delta, asOf } = opening;
      const date = openingDate(opening);
      while (i < rows.length && rows[i].date < date) {
        const row = rows[i++];
        if (row.account) balances.set(row.account, (balances.get(row.account) ?? 0) + row.cents);
      }
      const previous = balances.get(account) ?? 0;
      const difference = asOf ? cents - previous : delta ?? (cents === 0 ? 0 : cents - previous);
      balances.set(account, previous + difference);
      return { account, month, ...(asOf ? { asOf } : {}), cents: previous + difference, delta: difference };
    });
}

export function adjustments(entries: Entry[], openings: Opening[]): Adjustment[] {
  return freezeOpenings(entries, openings).map((o) => ({ date: openingDate(o), cents: o.delta ?? 0 }));
}

export function accountLedger(all: Entry[], openings: Opening[], account: string) {
  const entries = realized(all).filter((e) => !account || (e.account || "Sem conta") === account);
  return {
    entries,
    offsets: adjustments(
      entries,
      openings.filter((o) => !account || o.account === account),
    ),
  };
}

export function totals(entries: Entry[], month: number | null, offsets: Adjustment[] = []) {
  const key = month === null ? "" : period(month);
  const rows = entries.filter((e) => !key || e.date.slice(0, 7) === key).sort((a, b) => b.date.localeCompare(a.date));
  const sum = (a: number, e: Adjustment) => a + e.cents;
  const income = rows.filter((e) => !e.transfer && e.cents > 0);
  const revenue = income.reduce(sum, 0);
  const result = rows.filter((e) => !e.transfer).reduce(sum, 0);
  return {
    rows,
    revenue,
    result,
    expense: revenue - result,
    count: income.length,
    balance: entries.filter((e) => !key || e.date.slice(0, 7) <= key).reduce(sum, 0) + offsets.filter((e) => !key || e.date.slice(0, 7) <= key).reduce(sum, 0),
  };
}
export function dailyBalances(entries: Entry[], offsets: Adjustment[], days: string[] = []) {
  const events = new Map<string, { opening: number; income: number; expense: number }>();
  function at(date: string) {
    const row = events.get(date) ?? { opening: 0, income: 0, expense: 0 };
    events.set(date, row);
    return row;
  }
  for (const date of days) at(date);
  for (const offset of offsets) at(offset.date).opening += offset.cents;
  const paired = new Set<string>();
  const seen = new Set<string>();
  for (const e of entries)
    if (e.transfer) {
      if (seen.has(e.transfer)) paired.add(e.transfer);
      seen.add(e.transfer);
    }
  for (const e of realized(entries)) {
    if (e.transfer && paired.has(e.transfer)) {
      at(e.date);
      continue;
    }
    if (e.cents > 0) at(e.date).income += e.cents;
    else at(e.date).expense -= e.cents;
  }
  let balance = 0;
  const result = new Map<string, number[]>();
  for (const [date, row] of [...events].sort(([a], [b]) => a.localeCompare(b))) {
    const before = balance + row.opening;
    const net = row.income - row.expense;
    balance = before + net;
    result.set(date, [before, row.income, row.expense, net, balance]);
  }
  return result;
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
    if (entry.transfer) row.adjustment += entry.cents;
    else if (entry.cents > 0) row.revenue += entry.cents;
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
