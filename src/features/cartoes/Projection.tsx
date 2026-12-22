import { useState } from "react";
import { type Entry, parseMoney, period } from "../financeiro/domain/ledger";
import { type Card, dayOf, indexOfMonth, invoices, type Purchase } from "../financeiro/domain/planning";

export function Projection({
  card,
  purchases,
  all,
  today,
  used,
  format,
}: {
  card: Card;
  purchases: Purchase[];
  all: Entry[];
  today: string;
  used: number;
  format: (v: number) => string;
}) {
  const [price, set] = useState("");
  const [parts, count] = useState(3);
  const [date, pick] = useState(today);
  const month = indexOfMonth(today);
  const close = dayOf(month + Number(today > dayOf(month, card.close)), card.close);
  const yesterday = new Date(`${today}T12:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  const prior = yesterday.toLocaleDateString("sv-SE");
  const best = new Date(`${dayOf(indexOfMonth(prior), card.close) === prior ? prior : close}T12:00`);
  best.setDate(best.getDate() + 1);
  const cents = parseMoney(price);
  const valid = cents >= parts && Number.isInteger(parts) && parts >= 1 && parts <= 60 && date >= "1900-01-01" && date <= "2994-12-31";
  const bills = valid ? invoices(card, [{ card: card.id, id: "simulation", date, cents, count: parts, title: "Simulação", category: "" }]) : [];
  const past = all.filter((r) => r.card === card.id);
  const history = Array.from({ length: 6 }, (_, i) => {
    const m = month - i;
    const end = i ? dayOf(m, 31) : today;
    const amount =
      purchases.filter((p) => p.card === card.id && p.date <= end).reduce((s, p) => s + p.cents, 0) +
      past.filter((r) => r.settled && r.date <= end).reduce((s, r) => s + r.cents, 0);
    return { label: period(m), amount: Math.max(0, amount) };
  });
  return (
    <section className="ax-box">
      <div className="ax-line">
        <h2>Planejar compras</h2>
        <b className={used >= card.limit * 0.8 ? "neg" : "pos"}>{((100 * used) / card.limit).toFixed(1)}% do limite</b>
      </div>
      {used >= card.limit * 0.8 && <output className="neg">Atenção ao limite · restam {format(card.limit - used)}.</output>}
      <p>
        Melhor dia estimado para comprar · <b className="pos">{best.toLocaleDateString("pt-BR")}</b>
      </p>
      <small>Dia seguinte ao fechamento cadastrado. Confirme a data no banco.</small>
      <details>
        <summary>Simular compra parcelada</summary>
        <div className="ax-fields">
          <label>
            Valor total (R$)
            <input inputMode="decimal" value={price} placeholder="0,00" onChange={(e) => set(e.target.value)} />
          </label>
          <label>
            Parcelas sem juros
            <input type="number" min="1" max="60" value={parts || ""} onChange={(e) => count(Number(e.target.value))} />
          </label>
          <label>
            Data da compra
            <input type="date" value={date} min="1900-01-01" max="2994-12-31" onChange={(e) => pick(e.target.value)} />
          </label>
        </div>
        {!valid ? (
          <small>Informe data, valor e de 1 a 60 parcelas.</small>
        ) : (
          <>
            <p className={used + cents > card.limit ? "neg" : "pos"}>
              {used + cents > card.limit ? "Excede o limite atual em " : "Após a compra, sobrariam "}
              {format(Math.abs(card.limit - used - cents))}
            </p>
            <small>Vencimento · parcela · fatura projetada. Simulação sem gravação.</small>
            <div className="ax-review">
              {bills.map((b) => {
                const old = past.find((r) => r.id === b.id);
                return (
                  <div key={b.id}>
                    <span>{b.due.split("-").reverse().join("/")}</span>
                    <span>{format(-b.cents)}</span>
                    <b>{old?.settled ? "Fatura já paga" : format(-b.cents - (old?.cents ?? 0))}</b>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </details>
      <details>
        <summary>Histórico de uso do limite</summary>
        <small>Compras acumuladas menos faturas pagas até o fim de cada mês ou hoje. Referência no limite atual.</small>
        {history.map((h) => (
          <div className="ax-line" key={h.label}>
            {h.label}
            <progress aria-label={h.label} max={card.limit} value={h.amount} />
            <b>{format(h.amount)}</b>
          </div>
        ))}
      </details>
    </section>
  );
}
