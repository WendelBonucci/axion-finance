import { useEffect, useRef, useState } from "react";
import { ledgerKey } from "@/lib/firebase/records";
import { useStore } from "@/providers/store";
import { dueEntries } from "./domain/routines";

export default function Recurring({ locked }: { locked: boolean }) {
  const store = useStore();
  const attempted = useRef("");
  const [day, tick] = useState(() => new Date().toLocaleDateString("sv-SE"));
  const [error, fail] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => tick(new Date().toLocaleDateString("sv-SE")), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (locked || error) return;
    const raw = store.getItem(ledgerKey);
    if (!raw || !raw.includes('"monthly"')) return;
    try {
      const data = JSON.parse(raw);
      if (!Array.isArray(data.entries)) return;
      const next = dueEntries(data.entries, day);
      if (next === data.entries) return;
      const key = JSON.stringify(next.filter((r) => r.monthly).map((r) => [r.id, r.monthly]));
      if (attempted.current === key) return;
      attempted.current = key;
      void store
        .setMany(new Map([[ledgerKey, JSON.stringify({ ...data, entries: next })]]))
        .then((ok) => {
          if (!ok) fail(true);
        })
        .catch(() => fail(true));
    } catch {
      fail(true);
    }
  }, [store, locked, day, error]);
  return error ? <p role="alert">Recorrências pendentes. Recarregue para tentar novamente.</p> : null;
}
