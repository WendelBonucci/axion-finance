import { type ReactNode, useEffect, useState } from "react";
import type { z } from "zod";
import Landscape from "@/components/layout/Landscape";
import ConfirmAction from "@/components/ui/ConfirmAction";
import { useLanguage } from "@/i18n/language";
import { useStore } from "@/providers/store";
import { accountLedger, type Entry, type Opening, totals } from "../financeiro/domain/ledger";
import "./pages.css";
export const money = (value: number) => (value / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const br = (date: string) => date.split("-").reverse().join("/");
export function balanceAt(all: Entry[], openings: Opening[], today: string, account = "") {
  const { entries, offsets } = accountLedger(all, openings, account);
  return totals(
    entries.filter((e) => e.date <= today),
    null,
    offsets.filter((o) => o.date <= today),
  ).balance;
}
export function Page({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="ax-stack ax-planner">
      <div className="banner">
        <Landscape />
        <h1>{t(title)}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}
export function Stat({ name, value }: { name: string; value: ReactNode }) {
  return (
    <section className="ax-box">
      <small>{name}</small>
      <strong>{value}</strong>
    </section>
  );
}
export function Remove({ name, remove }: { name: string; remove: () => void }) {
  return (
    <ConfirmAction label={`Excluir ${name}`} title="Excluir registro?" item={name} message="Esta ação não poderá ser desfeita." onConfirm={remove}>
      Excluir
    </ConfirmAction>
  );
}
export function useList<T extends { id: string }>(key: string, schema: z.ZodType<T>) {
  const store = useStore();
  const [busy, lock] = useState(false);
  const [error, warn] = useState("");
  const [, refresh] = useState(0);
  useEffect(() => {
    const sync = () => refresh((n) => n + 1);
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  let raw = "[]",
    items: T[] = [];
  let invalid = false;
  try {
    raw = store.getItem(key) ?? "[]";
    items = schema.array().parse(JSON.parse(raw));
  } catch {
    invalid = true;
  }
  async function save(next: T[]) {
    if (invalid || busy) return false;
    lock(true);
    warn("");
    try {
      if (raw !== (store.getItem(key) ?? "[]")) throw Error();
      const value = JSON.stringify(schema.array().parse(next));
      if (new TextEncoder().encode(value).length > 800000) {
        warn("Limite desta lista atingido. Reduza o conteúdo.");
        return false;
      }
      if (!(await store.setMany(new Map([[key, value]])))) throw Error();
      return true;
    } catch {
      warn("Não foi possível salvar. Recarregue antes de tentar novamente.");
      return false;
    } finally {
      lock(false);
    }
  }
  return { items, busy: busy || invalid, error: invalid ? "Lista indisponível. Gravação bloqueada para preservar os dados." : error, save };
}
