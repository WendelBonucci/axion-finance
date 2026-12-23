import { accountLedger, dailyBalances, type Entry, freezeOpenings, type Opening } from "./ledger";

export type StatementBalance = { account: string; start: string; end: string; initial: number; final: number };

export function reconcile(info: StatementBalance, entries: Entry[], current: Opening[]) {
  const { account, start, end, initial, final } = info;
  const days = (list: Opening[]) => {
    const ledger = accountLedger(entries, list, account);
    return dailyBalances(ledger.entries, ledger.offsets, [start, end]);
  };
  const before = days(current).get(start)![0];
  const openings = freezeOpenings(entries, [
    ...current.filter(o => o.account !== account || o.asOf !== start),
    { account, month: start.slice(0, 7), asOf: start, cents: initial },
  ]);
  const projected = days(openings).get(end)![4];
  return { before, delta: initial - before, projected, matches: projected === final, openings };
}
