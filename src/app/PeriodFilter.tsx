import { period } from "./financeiro/ledger";

export type PeriodProps = { month: number; allDates: boolean; change: (value: string) => void };
export default function PeriodFilter({ month, allDates, change }: PeriodProps) {
  return (
    <div className="period-filter">
      <input type="month" aria-label="Mês" value={allDates ? "" : period(month)} min="1900-01" max="2999-12" onChange={(e) => change(e.target.value)} />
      <button type="button" aria-pressed={allDates} onClick={() => change(allDates ? period(month) : "todos")}>
        Mostrar todas as datas
      </button>
    </div>
  );
}
