import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { useStore } from "@/providers/store";
import { profileKey } from "./profile";
import { useProfile } from "./useProfile";

export function backupFile(store: ReturnType<typeof useStore>, profile: unknown) {
  const records = Object.fromEntries(
    store
      .keys()
      .filter(
        (k) =>
          k === "valtrenza-ledger-v1" ||
          /^vt-board-\d+/.test(k) ||
          ["ax-rates", "ax-goals", "ax-agenda", "ax-notes", "ax-wealth", "ax-subscriptions"].includes(k),
      )
      .map((k) => [k, JSON.parse(store.getItem(k) ?? "null")]),
  );
  records[profileKey] = profile;
  return new Blob([JSON.stringify({ version: 2, created: new Date().toISOString(), records }, null, 2)], { type: "application/json" });
}
type Picker = () => Promise<FileSystemDirectoryHandle>;
const Copies = createContext({ enabled: false, busy: false, status: "", toggle: () => {} });
export function LocalCopies({ children, revision }: { children: ReactNode; revision: string }) {
  const store = useStore();
  const { profile } = useProfile();
  const [folder, set] = useState<FileSystemDirectoryHandle | null>(null);
  const [status, report] = useState("");
  const [busy, wait] = useState(false);
  const last = useRef({ revision: "", time: 0 });
  const writing = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function write(dir: FileSystemDirectoryHandle) {
    if (writing.current || !alive.current) return;
    writing.current = true;
    wait(true);
    try {
      const file = backupFile(store, profile);
      const handle = await dir.getFileHandle(`Axion-${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID()}.json`, { create: true });
      if (!alive.current) return;
      const stream = await handle.createWritable();
      if (!alive.current) {
        await stream.abort();
        return;
      }
      await stream.write(file);
      await stream.close();
      last.current = { revision, time: Date.now() };
      report("Última cópia local em " + new Date().toLocaleString("pt-BR"));
      set(dir);
    } catch {
      set(null);
      report("Cópias pausadas. Confira o acesso à pasta e ative novamente.");
    } finally {
      writing.current = false;
      wait(false);
    }
  }
  const latest = useRef(write);
  useEffect(() => {
    latest.current = write;
  });
  useEffect(() => {
    if (!folder || !revision || busy || last.current.revision === revision) return;
    const timer = setTimeout(() => void latest.current(folder), Math.max(1000, last.current.time + 1800000 - Date.now()));
    return () => clearTimeout(timer);
  }, [folder, revision, busy]);
  async function toggle() {
    if (folder) {
      set(null);
      report("Cópias automáticas desativadas.");
      return;
    }
    try {
      const dir = await (window as unknown as Window & { showDirectoryPicker: (options: { mode: string }) => ReturnType<Picker> }).showDirectoryPicker({
        mode: "readwrite",
      });
      await write(dir);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) report("Não foi possível acessar a pasta.");
    }
  }
  return <Copies.Provider value={{ enabled: !!folder, busy, status, toggle }}>{children}</Copies.Provider>;
}
export function CopyOptions() {
  const { enabled, busy, status, toggle } = useContext(Copies);
  const store = useStore();
  if (store.version !== 2 || typeof window === "undefined" || !("showDirectoryPicker" in window)) return null;
  return (
    <div>
      <button className="pos" type="button" disabled={busy} onClick={toggle}>
        {busy ? "Salvando cópia…" : enabled ? "Desativar cópias locais" : "Ativar cópias locais nesta sessão"}
      </button>
      <small>
        Escolha uma pasta privada. O Axion cria um JSON agora e outro após mudanças, com intervalo mínimo de 30 minutos. Só funciona nesta aba aberta até sair
        ou recarregar. Os arquivos não têm senha e ficam na pasta até você removê-los.
      </small>
      <output>{status}</output>
    </div>
  );
}
