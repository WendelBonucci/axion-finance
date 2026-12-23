import { Wallet, X } from "lucide-react";
import { useRef, useState } from "react";
import { adjustments, type Entry, type Opening, parseMoney, period, totals } from "@/features/financeiro/domain/ledger";
import { useLanguage } from "@/i18n/language";

type Props = { month: number; selected: string; accounts: string[]; openings: Opening[]; entries: Entry[]; disabled: boolean; save: (next: Opening[]) => void };

const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function OpeningBalance({ month, selected, accounts, openings, entries, disabled, save }: Props) {
  const { t: tr } = useLanguage();

  const dialog = useRef<HTMLDialogElement>(null);
  const [account, choose] = useState("");
  const [value, setValue] = useState("");
  const [error, warn] = useState("");
  const key = period(month);
  const [year, mm] = key.split("-");
  const current = openings.find((o) => o.account === account && !o.asOf && o.month === key);
  const rows = entries.filter((e) => e.account === account);
  const previous = totals(
    rows,
    month - 1,
    adjustments(
      rows,
      openings.filter((o) => o.account === account),
    ),
  ).balance;

  function select(name: string) {
    const saved = openings.find((o) => o.account === name && !o.asOf && o.month === key);
    choose(name);
    setValue(saved ? decimal.format(saved.cents / 100) : "");
    warn("");
  }

  function update(reset = false) {
    if (disabled || !accounts.includes(account)) return;
    const next = openings.filter((o) => o.asOf || o.account !== account || o.month !== key);
    if (!reset) {
      const raw = value.trim().replace(/^-/, "");
      const cents = parseMoney(raw);
      if (!cents && !/^0+(?:[.,]0{1,2})?$/.test(raw)) {
        warn("Informe um valor válido, como 1.250,00 ou -50,00.");
        return;
      }
      const amount = value.trim().startsWith("-") ? -cents : cents;
      next.push({ account, month: key, cents: amount, delta: amount - previous });
    }
    try {
      save(next);
      dialog.current?.close();
    } catch {
      warn("Não foi possível salvar. Recarregue a página e tente novamente.");
    }
  }

  return (
    <>
      <button
        type="button"
        className="pos"
        disabled={disabled || !accounts.length}
        onClick={() => {
          select(accounts.includes(selected) ? selected : accounts[0]);
          dialog.current?.showModal();
        }}
      >
        <Wallet /> {tr("Saldo inicial")}
      </button>
      <dialog className="vt-editor opening" ref={dialog} aria-labelledby="opening-title">
        <div className="vd-between">
          <h2 id="opening-title">
            {tr("Saldo inicial ·")} {mm}/{year}
          </h2>
          <button type="button" aria-label={tr("Fechar")} onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            update();
          }}
        >
          <label>
            {tr("Banco ou carteira")}
            <select value={account} onChange={(e) => select(e.target.value)}>
              {accounts.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            {tr("Saldo em 01/")}
            {mm}/{year} {tr("antes dos lançamentos (R$)")}
            <input
              required
              inputMode="text"
              placeholder={decimal.format(previous / 100)}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                warn("");
              }}
            />
          </label>
          <p>
            {tr("Saldo trazido do mês anterior: R$")} {decimal.format(previous / 100)}.{" "}
            {tr("O ajuste é fixo. Alterações anteriores também atualizam este saldo.")}
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="vd-between">
            {current && (
              <button type="button" className="pos" onClick={() => update(true)}>
                {tr("Usar saldo anterior")}
              </button>
            )}
            <button type="submit" className="vt-save" disabled={disabled}>
              {tr("Salvar saldo")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
