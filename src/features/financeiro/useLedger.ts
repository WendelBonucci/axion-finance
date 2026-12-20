"use client";
import { useLayoutEffect, useState } from "react";
import { ledgerKey as storage } from "@/lib/firebase/records";
import { useStore } from "@/providers/store";
import { type Catalog, catalogFor, defaults } from "./domain/catalog";
import type { Entry } from "./domain/ledger";

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export function useLedger(bills = false, allDates = true, change?: (date: string) => void) {
  const store = useStore();
  const [hidden, hide] = useState(false);
  const [account, filterAccount] = useState("");
  const [catalog, configure] = useState<Catalog>(defaults);
  const [snapshot, remember] = useState("");
  const [all, set] = useState<Entry[]>([]);
  const [editing, edit] = useState<Entry | null>(null);
  const [error, warn] = useState("");
  const [locked, lock] = useState(true);
  useLayoutEffect(() => {
    function read() {
      try {
        const raw = store.getItem(storage) || "[]";
        const stored = JSON.parse(raw);
        const data = Array.isArray(stored) ? stored : stored.entries;
        if (
          !Array.isArray(data) ||
          !data.every((e) => Number.isSafeInteger(e.cents) && ["date", "title", "category", "id"].every((k) => typeof e[k] === "string"))
        )
          throw Error();
        const lists = catalogFor(data, stored.catalog);
        configure(lists);
        remember(raw);
        set(data);
        filterAccount((a) => (lists.account.includes(a) || a === "Sem conta" ? a : ""));
        lock(false);
        warn("");
      } catch {
        lock(true);
        warn("Não foi possível ler os lançamentos. Gravação bloqueada para preservar os dados.");
      }
    }
    read();
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, [store]);
  function write(next: Entry[], lists: Catalog) {
    if (locked || snapshot !== (store.getItem(storage) || "[]")) throw Error("Dados alterados. Recarregue a página.");
    lists = catalogFor(next, lists);
    const raw = JSON.stringify({ entries: next, catalog: lists });
    if (store.version !== 2 && new TextEncoder().encode(raw).length > 900000) throw Error("Histórico muito grande.");
    store.setItem(storage, raw);
    remember(raw);
    set(next);
    configure(lists);
    warn("");
  }
  function save(e: Entry, remove = false) {
    if (locked) return false;
    const original = all.find((v) => v.id === e.id);
    if (original?.transfer) {
      if (!remove) return false;
      try {
        write(
          all.filter((v) => v.transfer !== original.transfer),
          catalog,
        );
        return true;
      } catch {
        warn("Não foi possível excluir a transferência.");
        return false;
      }
    }
    if (original?.card) {
      if ((bills && remove) || (!bills && !remove)) return false;
      e = { ...original, date: e.date, account: e.account, settled: e.settled };
    }
    const linked = all.find((v) => v.id === e.id && v.due);
    if (linked?.due && !bills) {
      if (!remove && Math.sign(linked.cents) !== Math.sign(e.cents)) {
        alert("Não é possível inverter o tipo de uma conta vinculada.");
        return false;
      }
      if (!remove && e.date > new Date().toLocaleDateString("sv-SE")) {
        alert("A data da baixa não pode ser futura.");
        return false;
      }
      e = remove ? { ...linked, settled: false, date: linked.due } : { ...e, due: linked.due, settled: true };
      remove = false;
    }
    const next = all.filter((v) => v.id !== e.id);
    if (!remove) next.unshift(e);
    try {
      write(next, catalog);
      if (!remove && account) filterAccount(e.account || "Sem conta");
      if (!remove && !bills && !allDates) change?.(e.date);
    } catch {
      warn("Alteração não salva. Confira o armazenamento e recarregue a página.");
      return false;
    }
    edit(null);
    return true;
  }
  const format = (value: number) => (hidden ? "R$ ••••" : reais.format(value / 100));
  return { account, filterAccount, catalog, all, editing, edit, error, warn, locked, write, save, hidden, hide, format };
}
