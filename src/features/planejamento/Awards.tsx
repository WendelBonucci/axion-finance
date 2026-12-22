"use client";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { useStore } from "@/providers/store";
import { type EventItem, key } from "../agenda/model";
import { realized } from "../financeiro/domain/ledger";
import { useLedger } from "../financeiro/useLedger";
import { type Goal, progress } from "../objetivos/model";
import type { Task } from "../tarefas/model";
import { Page } from "./shared";
export default function Awards() {
  const store = useStore();
  const l = useLedger();
  if (l.locked) return <output>{l.error}</output>;
  let tasks = 0,
    goals = 0,
    events = 0;
  try {
    for (const k of store.keys())
      if (/^vt-board-\d+(-extra-.+)?$/.test(k)) tasks += JSON.parse(store.getItem(k) || "[]").filter((t: Task) => t.status === 2).length;
    goals = JSON.parse(store.getItem("ax-goals") || "[]").filter((g: Goal) => progress(g).left === 0).length;
    events = JSON.parse(store.getItem(key) || "[]").filter((e: EventItem) => e.done).length;
  } catch {
    return <p role="alert">Não foi possível calcular as conquistas.</p>;
  }
  const entries = realized(l.all).filter((e) => !e.transfer);
  const days = new Set(entries.map((e) => e.date)).size;
  const badges = [
    ["Primeiro passo", "Registre uma movimentação", entries.length, 1, "/financeiro"],
    ["Ritmo financeiro", "Registre movimentações em sete dias diferentes", days, 7, "/financeiro"],
    ["Dentro do prazo", "Pague cinco contas até o vencimento", entries.filter((e) => e.cents < 0 && e.due && e.date <= e.due).length, 5, "/contas"],
    ["Plano em prática", "Defina limites para três categorias", new Set(l.catalog.budgets?.map((b) => b.category)).size, 3, "/orcamento"],
    ["Meta alcançada", "Complete um objetivo", goals, 1, "/objetivos"],
    ["Foco", "Conclua dez atividades", tasks, 10, "/tarefas"],
    ["Agenda em dia", "Conclua cinco compromissos ou lembretes", events, 5, "/agenda"],
  ] as const;
  const earned = badges.filter(([, , n, target]) => n >= target).length;
  return (
    <Page title="Conquistas" description="Acompanhe os desafios que você desbloqueia ao cuidar das finanças e concluir tarefas. Confira o que já alcançou e quais hábitos faltam para a próxima conquista.">
      <section className="ax-box">
        <h2>Conquistas desbloqueadas</h2>
        <strong>
          {earned} de {badges.length}
        </strong>
        <progress aria-label="Conquistas" value={earned} max={badges.length} />
      </section>
      <div className="shelf">
        {badges.map(([name, hint, n, target, href]) => (
          <section className="ax-box" key={name}>
            <h2 className={n >= target ? "pos" : ""}>
              <Trophy />
              {name}
            </h2>
            <p>{hint}</p>
            <progress aria-label={name} max={target} value={Math.min(n, target)} />
            <Link className="pos" href={href}>
              {n >= target ? "Concluída" : `${n} de ${target} · Continuar`} ↗
            </Link>
          </section>
        ))}
      </div>
    </Page>
  );
}
