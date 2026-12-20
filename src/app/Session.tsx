"use client";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { collection, doc, onSnapshot, runTransaction } from "firebase/firestore";
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { firebaseClient, preview } from "@/lib/firebase";
import Chat from "./Chat";
import { AssistantProvider } from "./Steve";

const local = {
  keys: () => Object.keys(localStorage),
  async setMany(changes: Map<string, string>) {
    const previous = new Map([...changes.keys()].map((key) => [key, localStorage.getItem(key)]));
    try {
      for (const [key, value] of changes) localStorage.setItem(key, value);
      return true;
    } catch {
      for (const [key, value] of previous) {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      }
      return false;
    }
  },
  getItem: (key: string): string | null => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
};
const Store = createContext(local);
export const useStore = () => useContext(Store);
const ledger = "valtrenza-ledger-v1";

function previousData() {
  const data = new Map<string, string>();
  for (const key of Object.keys(localStorage)) {
    if (key !== ledger && !/^vt-board-\d+(-names|-extra-.+)?$/.test(key)) continue;
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) && !(key === ledger && Array.isArray(parsed?.entries))) throw Error();
      data.set(key, raw);
    }
  }
  return data;
}

export async function logout() {
  if (!preview) await signOut(firebaseClient().auth);
  window.location.replace("/");
}

function Startup() {
  return (
    <main className="ax-start" aria-busy="true" aria-label="Abrindo o Axion">
      <strong>
        <span>Λ</span> Axion
      </strong>
      <div aria-hidden="true" />
      <div aria-hidden="true" />
      <div aria-hidden="true" />
      <div aria-hidden="true" />
    </main>
  );
}

export default function Session({ children }: { children: ReactNode }) {
  const [user, identify] = useState<User | null>(null);
  const [error, fail] = useState(false);
  useEffect(() => {
    if (preview) return;
    try {
      return onAuthStateChanged(
        firebaseClient().auth,
        (next) => {
          identify(next);
          if (!next) window.location.replace("/");
        },
        () => fail(true),
      );
    } catch {
      fail(true);
    }
  }, []);
  if (preview) return <AssistantProvider uid="preview">{children}</AssistantProvider>;
  if (error) return <p role="alert">Verifique a configuração do Firebase e recarregue a página.</p>;
  return user ? (
    <AssistantProvider key={user.uid} uid={user.uid}>
      <Workspace user={user}>{children}</Workspace>
    </AssistantProvider>
  ) : (
    <Startup />
  );
}

function Workspace({ user, children }: { user: User; children: ReactNode }) {
  const [data, setData] = useState<Map<string, string> | null>(null);
  const [busy, saving] = useState(false);
  const [message, report] = useState("");
  const [migration, offer] = useState(false);
  const [conflict, stop] = useState(false);
  useEffect(() => {
    const ref = collection(firebaseClient().db, "users", user.uid, "axion");
    let previous: Map<string, string> | undefined;
    return onSnapshot(
      ref,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
        const next = new Map<string, string>();
        try {
          for (const row of snapshot.docs) {
            const value = row.data().value;
            if (typeof value !== "string") throw Error();
            const key = decodeURIComponent(row.id);
            if (previous?.get(key) !== value) JSON.parse(value);
            next.set(key, value);
          }
        } catch {
          report("Dados inválidos. Nenhuma alteração foi gravada.");
          stop(true);
          return;
        }
        previous = next;
        setData((current) => (current && current.size === next.size && Array.from(next).every(([k, v]) => current.get(k) === v) ? current : next));
        if (snapshot.empty) {
          try {
            offer(previousData().size > 0);
          } catch {
            report("Não foi possível ler a prévia local.");
          }
        }
      },
      () => {
        report("Não foi possível acessar o Firestore. Confira a conexão e as regras de acesso.");
        stop(true);
      },
    );
  }, [user.uid]);

  useEffect(() => {
    if (!busy) return;
    function protect(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [busy]);

  async function persist(changes: Map<string, string>) {
    if (!data || busy || conflict) return false;
    if (Array.from(changes.values()).some((v) => new TextEncoder().encode(v).length > 900000)) {
      report("Limite de armazenamento do quadro ou histórico atingido. Reduza os anexos antes de salvar.");
      return false;
    }
    saving(true);
    try {
      const { db, auth } = firebaseClient();
      if (auth.currentUser?.uid !== user.uid) throw Error();
      const updates = Array.from(changes, ([key, value]) => ({
        ref: doc(db, "users", user.uid, "axion", encodeURIComponent(key)),
        value,
        expected: data.get(key),
      }));
      await runTransaction(db, async (tx) => {
        for (const row of updates) {
          const saved = await tx.get(row.ref);
          if (saved.data()?.value !== row.expected) throw Error();
        }
        for (const row of updates) tx.set(row.ref, { value: row.value });
      });
      setData((old) => new Map([...(old ?? []), ...changes]));
      report("");
      return true;
    } catch {
      stop(true);
      report("Alteração não salva. Confira a conexão, as regras e possíveis alterações em outra sessão. Recarregue para consultar os dados salvos.");
      return false;
    } finally {
      saving(false);
    }
  }

  if (conflict)
    return (
      <div className="sync-info" role="alert">
        {message}
        <button type="button" onClick={() => window.location.reload()}>
          Recarregar
        </button>
        <button type="button" onClick={logout}>
          Sair
        </button>
      </div>
    );
  if (!data) return <Startup />;
  return (
    <Store.Provider
      value={{
        keys: () => Array.from(data.keys()),
        setMany: persist,
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => {
          void persist(new Map([[key, value]]));
        },
      }}
    >
      {busy && <output className="sync-info">Salvando no Firestore…</output>}
      {message && <p role="alert">{message}</p>}
      <div inert={busy}>
        {migration && !data.size && (
          <div className="sync-info">
            Importar as finanças e tarefas salvas neste navegador para {user.email}? A cópia local será mantida.
            <button
              type="button"
              onClick={() => {
                try {
                  void persist(previousData());
                } catch {
                  report("Falha ao ler os dados locais.");
                }
              }}
            >
              Importar meus dados
            </button>
            <button type="button" onClick={() => offer(false)}>
              Agora não
            </button>
          </div>
        )}
        {children}
      </div>
      <Chat key={user.uid} user={user} raw={data.get(ledger) || "[]"} locked={busy || conflict} commit={(value) => persist(new Map([[ledger, value]]))} />
    </Store.Provider>
  );
}
