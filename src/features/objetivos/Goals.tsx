import { CheckCircle, Pencil, Plus, Target, X } from "lucide-react";
import { useRef, useState } from "react";
import Landscape from "@/components/layout/Landscape";
import ConfirmAction from "@/components/ui/ConfirmAction";
import { parseMoney } from "@/features/financeiro/domain/ledger";
import { useLanguage } from "@/i18n/language";
import { useStore } from "@/providers/store";
import { type Goal, progress } from "./model";

const key = "ax-goals";
const blank: Goal = { id: "", name: "", initial: 0, target: 0, monthly: 0, moves: [] };
const input = (n: number) => (n ? (n / 100).toFixed(2).replace(".", ",") : "");

export default function Goals({ format }: { format: (v: number) => string }) {
  const store = useStore();
  const { t, language } = useLanguage();
  const goals: Goal[] = JSON.parse(store.getItem(key) || "[]");
  const [draft, select] = useState(blank);
  const [moving, mode] = useState(false);
  const [error, report] = useState("");
  const [saving, lock] = useState(false);
  const [revision, refresh] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const now = new Date();
  const today = now.toLocaleDateString("sv-SE");
  function open(g: Goal, move = false) {
    select(g);
    mode(move);
    report("");
    refresh(revision + 1);
    dialog.current?.showModal();
  }
  async function persist(next: Goal[]) {
    if (saving) return;
    lock(true);
    report("");
    try {
      if (!(await store.setMany(new Map([[key, JSON.stringify(next)]])))) throw Error();
      dialog.current?.close();
    } catch {
      report(t("Não foi possível salvar."));
    } finally {
      lock(false);
    }
  }
  const saved = goals.reduce((n, g) => n + progress(g).saved, 0);
  const left = goals.reduce((n, g) => n + progress(g).left, 0);
  const complete = goals.filter((g) => !progress(g).left).length;
  const total = goals.filter((g) => progress(g).left).reduce((n, g) => n + g.monthly, 0);
  return (
    <div className="ax-stack ax-plans">
      <div className="banner">
        <Landscape />
        <h1>{t("Objetivos financeiros")}</h1>
        <p>{t("Planeje suas conquistas e acompanhe cada aporte. Veja quanto ainda falta para atingir cada meta e estime o prazo com base no aporte mensal.")}</p>
      </div>
      <div className="vd-between">
        <h2>
          <Target />
          {t("Minhas metas")}
        </h2>
        <button type="button" className="new" onClick={() => open(blank)}>
          <Plus />
          {t("Novo objetivo")}
        </button>
      </div>
      <div className="metrics">
        {[
          [t("Acumulado"), format(saved)],
          [t("Restante"), format(left)],
          [t("Aporte mensal"), format(total)],
          [t("Concluídas"), `${complete} / ${goals.length}`],
        ].map(([label, value]) => (
          <section key={label}>
            <h3>{label}</h3>
            <strong>{value}</strong>
          </section>
        ))}
      </div>
      <small>{t("Aportes e retiradas são anotações da meta. Não movimentam o saldo bancário.")}</small>
      {!goals.length && (
        <section className="ax-box ax-plastic">
          <h2>{t("Qual é a sua próxima conquista?")}</h2>
          <p>{t("Comece com uma reserva, uma viagem ou um notebook. Defina o valor e quanto pretende guardar por mês.")}</p>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="goal-list">
        {goals.map((g) => {
          const { saved, left, months, percent } = progress(g);
          const due =
            months && months < 12000
              ? new Date(now.getFullYear(), now.getMonth() + months, 1).toLocaleDateString(language, { month: "long", year: "numeric" })
              : "";
          return (
            <section key={g.id} className="ax-box">
              <div className="vd-between">
                <h2>
                  {!left ? <CheckCircle /> : <Target />}
                  {g.name}
                </h2>
                <div className="ax-line">
                  <button type="button" aria-label={`${t("Editar")} ${g.name}`} onClick={() => open(g)}>
                    <Pencil />
                  </button>
                  <ConfirmAction
                    title={t("Excluir objetivo?")}
                    item={g.name}
                    message={t("O histórico desta meta será removido.")}
                    onConfirm={() => void persist(goals.filter((v) => v.id !== g.id))}
                  >
                    <span className="sr-only">{t("Excluir")}</span>
                    <X />
                  </ConfirmAction>
                </div>
              </div>
              <div className="vd-between">
                <strong>{format(saved)}</strong>
                <b className="pos">{percent}%</b>
              </div>
              <progress aria-label={g.name} value={percent} max={100} />
              <div className="vd-between">
                <small>
                  {t("Meta")} · {format(g.target)}
                </small>
                <small>
                  {t("Restante")} · {format(left)}
                </small>
              </div>
              <p>
                {t("Aporte mensal")} · {format(g.monthly)}
              </p>
              <b>
                {!left
                  ? t("Objetivo concluído")
                  : months === null
                    ? t("Sem previsão")
                    : `${months} ${t(months === 1 ? "mês" : "meses")}${due ? ` · ${due}` : ""}`}
              </b>
              <button className="new" type="button" onClick={() => open(g, true)}>
                {t("Aportar ou retirar")}
              </button>
              <details>
                <summary>
                  {t("Histórico")} ({g.moves.length})
                </summary>
                <small>
                  {t("Valor inicial")} · {format(g.initial)}
                </small>
                {[...g.moves]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((m) => (
                    <div key={m.id} className="vd-between">
                      <span>{m.date.split("-").reverse().join("/")}</span>
                      <b className={m.cents < 0 ? "neg" : "pos"}>{format(m.cents)}</b>
                      {saved >= m.cents && (
                        <ConfirmAction
                          title={t("Excluir registro?")}
                          item={format(m.cents)}
                          message={t("O progresso será recalculado.")}
                          onConfirm={() => void persist(goals.map((v) => (v.id === g.id ? { ...g, moves: g.moves.filter((x) => x.id !== m.id) } : v)))}
                        >
                          <X />
                        </ConfirmAction>
                      )}
                    </div>
                  ))}
              </details>
            </section>
          );
        })}
      </div>
      <dialog className="vt-editor task-dialog board-dialog" ref={dialog} aria-labelledby="goal-title">
        <form
          key={revision}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const get = (k: string) => String(data.get(k) || "").trim();
            if (draft.id && JSON.stringify(goals.find((g) => g.id === draft.id)) !== JSON.stringify(draft))
              return report(t("Reabra a meta para atualizar os dados."));
            let next: Goal;
            if (moving) {
              const amount = parseMoney(get("amount"));
              if (!amount) return report(t("Confira os valores."));
              next = { ...draft, moves: [{ id: crypto.randomUUID(), date: get("date"), cents: get("type") === "in" ? amount : -amount }, ...draft.moves] };
            } else {
              const valid = (key: string) => !get(key) || /^0([.,]0{1,2})?$/.test(get(key)) || parseMoney(get(key));
              if (!get("name") || !parseMoney(get("target")) || !valid("monthly") || !valid("initial")) return report(t("Confira os valores."));
              next = {
                ...draft,
                id: draft.id || crypto.randomUUID(),
                name: get("name"),
                target: parseMoney(get("target")),
                monthly: parseMoney(get("monthly")),
                initial: parseMoney(get("initial")),
              };
            }
            if (progress(next).saved < 0) return report(t("Saldo insuficiente na meta."));
            void persist(draft.id ? goals.map((g) => (g.id === draft.id ? next : g)) : [next, ...goals]);
          }}
        >
          <div className="vd-between">
            <h2 id="goal-title">{moving ? draft.name : t(draft.id ? "Editar objetivo" : "Novo objetivo")}</h2>
            <button type="button" aria-label={t("Fechar")} onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </div>
          {moving ? (
            <>
              <label>
                {t("Movimentação")}
                <select name="type">
                  <option value="in">{t("Aporte")}</option>
                  <option value="out">{t("Retirada")}</option>
                </select>
              </label>
              <label>
                {t("Valor (R$)")}
                <input required inputMode="decimal" name="amount" />
              </label>
              <label>
                {t("Data")}
                <input required type="date" max={today} defaultValue={today} name="date" />
              </label>
            </>
          ) : (
            <>
              <label>
                {t("Nome do objetivo")}
                <input name="name" maxLength={60} required defaultValue={draft.name} />
              </label>
              {(["target", "initial", "monthly"] as const).map((k, i) => (
                <label key={k}>
                  {t(["Meta", "Valor inicial", "Aporte mensal"][i])} (R$)
                  <input name={k} required={i === 0} inputMode="decimal" placeholder="0,00" defaultValue={input(draft[k])} />
                </label>
              ))}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="new" disabled={saving}>
            {t("Salvar")}
          </button>
        </form>
      </dialog>
    </div>
  );
}
