"use client";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { useStore } from "@/providers/store";
import { useLedger } from "../financeiro/useLedger";
import { badgesFor } from "./badges";
import { Page } from "./shared";
export default function Awards() {
  const store = useStore();
  const l = useLedger();
  if (l.locked) return <output>{l.error}</output>;
  let badges: ReturnType<typeof badgesFor>;
  try {
    badges = badgesFor(store, l);
  } catch {
    return <p role="alert">Não foi possível calcular as conquistas.</p>;
  }
  const earned = badges.filter(([, , n, target]) => n >= target).length;
  return (
    <Page
      title="Conquistas"
      description="Acompanhe os desafios que você desbloqueia ao cuidar das finanças e concluir tarefas. Confira o que já alcançou e quais hábitos faltam para a próxima conquista."
    >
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
