import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ConfirmAction from "@/components/ui/ConfirmAction";
import type { Catalog, Group } from "@/features/financeiro/domain/catalog";
import { useLanguage } from "@/i18n/language";
import { Bank } from "./Bank";

export default function Manager({
  catalog,
  close,
  apply,
  initial = "income",
}: {
  initial?: Group;
  catalog: Catalog;
  close: () => void;
  apply: (g: Group, old: string, name: string) => void;
}) {
  const { t: tr } = useLanguage();

  const dialog = useRef<HTMLDialogElement>(null);
  const [group, select] = useState<Group>(initial);
  const [old, rename] = useState(""),
    [name, input] = useState(""),
    [error, warn] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  function reset(value = "") {
    rename(value);
    input(value);
    warn("");
  }
  function change(before: string, after: string) {
    try {
      apply(group, before, after);
      reset();
    } catch (e) {
      warn(e instanceof Error ? e.message : "Erro ao salvar.");
    }
  }
  return (
    <dialog className="vt-editor organizer" ref={dialog} onCancel={close} aria-label={tr("Contas e categorias")}>
      <div className="vd-between">
        <h2>{tr("Contas e categorias")}</h2>
        <button type="button" aria-label={tr("Fechar")} onClick={close}>
          <X />
        </button>
      </div>
      <div className="groups">
        {(["income", "expense", "account"] as const).map((g, i) => (
          <button
            type="button"
            key={g}
            aria-pressed={group === g}
            onClick={() => {
              select(g);
              reset();
            }}
          >
            {[tr("Receitas"), tr("Despesas"), tr("Contas")][i]}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) change(old, name.trim());
        }}
      >
        <input
          aria-label={tr("Nome")}
          maxLength={45}
          placeholder={group === "account" ? tr("Novo banco ou carteira") : tr("Nova categoria")}
          value={name}
          onChange={(e) => input(e.target.value)}
        />
        <button type="submit" className="vt-save" disabled={!name.trim()}>
          {old ? (
            tr("Salvar")
          ) : (
            <>
              <Plus />
              {tr("Criar")}
            </>
          )}
        </button>
      </form>
      {old && (
        <button type="button" onClick={() => reset()}>
          Cancelar alteração de “{old}”
        </button>
      )}
      <small>Renomear atualiza os lançamentos de todos os meses. Apenas itens sem uso podem ser excluídos.</small>
      {error && <p role="alert">{error}</p>}
      <div className="names">
        {catalog[group].map((n) => (
          <div key={n}>
            <span>{group === "account" ? <Bank name={n} /> : n}</span>
            <button type="button" aria-label={`Renomear ${n}`} onClick={() => reset(n)}>
              <Pencil />
            </button>
            <ConfirmAction
              label={`Excluir ${n}`}
              title={group === "account" ? tr("Excluir conta?") : tr("Excluir categoria?")}
              item={n}
              message="Esta exclusão não poderá ser desfeita."
              onConfirm={() => change(n, "")}
            >
              <Trash2 />
            </ConfirmAction>
          </div>
        ))}
      </div>
    </dialog>
  );
}
