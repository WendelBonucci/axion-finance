import { useState } from "react";
import type { Entry } from "@/features/financeiro/domain/ledger";
import { dayOf } from "@/features/financeiro/domain/planning";
export default function Calendar({ rows, month, format }: { rows: Entry[]; month: number; format: (n: number) => string }) {
  const [day, choose] = useState("");
  const first = new Date(`${dayOf(month, 1)}T12:00:00`).getDay();
  return (
    <details className="ax-box">
      <summary>Calendário de vencimentos</summary>
      <div className="ax-week">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((s) => (
          <small key={s}>{s}</small>
        ))}
        {Array.from({ length: Number(dayOf(month, 31).slice(-2)) }, (_, i) => {
          const d = dayOf(month, i + 1);
          const list = rows.filter((e) => e.due === d);
          return (
            <button
              key={d}
              type="button"
              style={i ? undefined : { gridColumnStart: first + 1 }}
              disabled={!list.length}
              aria-pressed={day === d}
              onClick={() => choose(d)}
            >
              {i + 1}
              {!!list.length && <small className={list.every((v) => v.settled) ? "pos" : "neg"}>● {list.length}</small>}
            </button>
          );
        })}
      </div>
      {rows
        .filter((e) => e.due === day)
        .map((e) => (
          <p key={e.id}>
            {e.title} · {format(Math.abs(e.cents))} · {e.settled ? "Liquidada" : "Em aberto"}
          </p>
        ))}
    </details>
  );
}
