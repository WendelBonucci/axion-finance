import { accountLedger, dailyBalances } from "./ledger";
import { readLedger } from "./proposals";

export function insights(raw: string, kind: "balance" | "bills", locale: string, t: (key: string) => string) {
  const { entries, catalog } = readLedger(raw);
  const now = new Date();
  const today = now.toLocaleDateString("sv-SE");
  const money = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(n / 100);
  const date = (s: string) => new Date(s + "T12:00:00").toLocaleDateString(locale);
  if (kind === "bills") {
    const unpaid = entries.filter((e) => e.due && !e.settled && e.cents < 0).sort((a, b) => (a.due || a.date).localeCompare(b.due || b.date));
    const total = unpaid.reduce((sum, e) => sum - e.cents, 0);
    return [
      `${t("Contas a pagar")} · ${t("Todas as datas")} (${unpaid.length})`,
      money(total),
      ...unpaid.slice(0, 5).map((e) => `${date(e.due || e.date)} · ${e.title} · ${money(-e.cents)}${(e.due || e.date) < today ? " · " + t("Vencido") : ""}`),
      unpaid.length > 5 ? t("Exibindo as cinco primeiras.") : "",
    ]
      .filter(Boolean)
      .join("\n");
  }
  const names = new Set([...catalog.account, ...entries.map((e) => e.account || "Sem conta")]);
  function balance(account: string) {
    const ledger = accountLedger(entries, catalog.openings ?? [], account);
    return dailyBalances(ledger.entries, ledger.offsets, [today]).get(today)?.[4] ?? 0;
  }
  return [`${t("Saldo total")} · ${date(today)}\n${money(balance(""))}`, ...Array.from(names, (name) => `${name}: ${money(balance(name))}`)].join("\n");
}
