"use client";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, runTransaction } from "firebase/firestore";
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { firebaseClient, preview } from "@/lib/firebase";
import { migrate, type State, saveRecords, watchWorkspace } from "@/lib/workspace";
import Chat from "./Chat";
import { AssistantProvider } from "./Steve";

const local = {
  version: 0,
  upgrade: async (): Promise<void> => {},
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
  const [workspace, receive] = useState<State | null>(null);
  const data = workspace?.data;
  const [copying, mark] = useState(false);
  const [busy, saving] = useState(false);
  const [message, report] = useState("");
  const [migration, offer] = useState(false);
  const [conflict, stop] = useState(false);
  useEffect(() => {
    return watchWorkspace(
      firebaseClient().db,
      user.uid,
      (next) => {
        mark(next === null);
        if (!next) return;
        receive(next);
        if (!next.data.size) {
          try {
            offer(previousData().size > 0);
          } catch {
            report("Não foi possível ler a prévia local.");
          }
        }
      },
      () => {
        report("Não foi possível validar os dados do Firestore. Confira a conexão e as regras de acesso.");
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

  async function upgrade() {
    if (busy || conflict) return;
    saving(true);
    report("");
    try {
      const { db, auth } = firebaseClient();
      if (auth.currentUser?.uid !== user.uid) throw Error();
      await migrate(db, user.uid);
      report("Migração concluída. Os registros originais foram preservados.");
    } catch (error) {
      report(
        error instanceof Error && "code" in error && error.code === "permission-denied"
          ? "Publique as regras atualizadas do Firestore antes de migrar."
          : "Não foi possível concluir a migração. Confira a conexão e recarregue para verificar o estado da conta.",
      );
    } finally {
      saving(false);
    }
  }
  async function persist(changes: Map<string, string>) {
    if (!workspace || !data || busy || copying || conflict) return false;
    if (!workspace.revision && Array.from(changes.values()).some((v) => new TextEncoder().encode(v).length > 900000)) {
      report("Limite de armazenamento do quadro ou histórico atingido. Reduza os anexos antes de salvar.");
      return false;
    }
    saving(true);
    try {
      const { db, auth } = firebaseClient();
      if (auth.currentUser?.uid !== user.uid) throw Error();
      if (workspace.revision) {
        const saved = await saveRecords(db, user.uid, workspace, changes);
        receive((old) => (old?.revision === workspace.revision ? saved : old));
        report("");
        return true;
      }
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
      receive((old) => (old === workspace ? { ...workspace, data: new Map([...data, ...changes]) } : old));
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
  if (copying)
    return (
      <div className="sync-info" aria-live="polite">
        {message || "Migrando os dados da conta. Aguarde a conferência."}
        {!busy && (
          <button type="button" onClick={upgrade}>
            Retomar se interrompida há mais de 3 minutos
          </button>
        )}
      </div>
    );
  if (!workspace || !data) return <Startup />;
  return (
    <Store.Provider
      value={{
        version: workspace.revision ? 2 : 1,
        upgrade,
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
