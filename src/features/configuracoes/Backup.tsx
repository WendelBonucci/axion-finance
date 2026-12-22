import { useState } from "react";
import { useStore } from "@/providers/store";
import { type Profile, profileKey, restoreProfile } from "./profile";
import { useProfile } from "./useProfile";
export default function Backup() {
  const store = useStore();
  const { profile, save } = useProfile();
  const [candidate, set] = useState<Profile | null>(null);
  const [status, report] = useState("");
  const [busy, lock] = useState(false);
  async function read(file: File) {
    set(null);
    lock(true);
    try {
      if (file.size > 32 * 1024 * 1024) throw Error();
      const parsed = restoreProfile(JSON.parse(await file.text()));
      set(parsed);
      report(
        parsed
          ? "Substituir perfil, assistente e alertas? As opções ativas podem enviar o resumo ao e-mail atual."
          : "Backup sem perfil. Suas preferências foram mantidas.",
      );
    } catch {
      report("Backup inválido ou maior que 32 MB. Nada foi alterado.");
    } finally {
      lock(false);
    }
  }
  async function restore() {
    if (!candidate) return;
    lock(true);
    try {
      if (!(await save(candidate))) throw Error();
      set(null);
      report("Perfil restaurado.");
    } catch {
      report("Erro ao restaurar o perfil.");
    } finally {
      lock(false);
    }
  }
  const [review, confirm] = useState(false);
  function download() {
    const records = Object.fromEntries(
      store
        .keys()
        .filter(
          (k) =>
            k === "valtrenza-ledger-v1" ||
            /^vt-board-\d+/.test(k) ||
            k === "ax-rates" ||
            k === "ax-goals" ||
            ["ax-agenda", "ax-notes", "ax-wealth", "ax-subscriptions"].includes(k),
        )
        .map((k) => [k, JSON.parse(store.getItem(k) ?? "null")]),
    );
    records[profileKey] = profile;
    const file = new Blob([JSON.stringify({ version: 2, created: new Date().toISOString(), records }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = `Axion-${new Date().toLocaleDateString("sv-SE")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  return (
    <div>
      <button type="button" className="pos" onClick={download}>
        Baixar backup em JSON
      </button>
      <small>Finanças, cartões, objetivos, agenda, alertas e tarefas com anexos. Guarde este arquivo privado em local seguro.</small>
      <label>
        Restaurar somente o perfil · JSON até 32 MB
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void read(f);
            e.target.value = "";
          }}
        />
      </label>
      <output>{status}</output>
      {candidate && (
        <div>
          <p>
            {candidate.displayName || "Perfil"} · {candidate.name} · {candidate.currency} · Avisos semanais:{" "}
            {[candidate.alerts.goals && "metas", candidate.alerts.tasks && "tarefas", candidate.alerts.weekly && "movimentações"].filter(Boolean).join(", ") ||
              "nenhum"}
          </p>
          <button type="button" className="pos" disabled={busy} onClick={restore}>
            Restaurar perfil
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              set(null);
              report("");
            }}
          >
            Cancelar
          </button>
        </div>
      )}
      {store.version === 2 ? (
        <p>Dados organizados por coleção · versão 2</p>
      ) : (
        store.version === 1 && (
          <div style={{ marginTop: 16 }}>
            {review ? (
              <>
                <p>
                  O Axion vai separar os registros desta conta em coleções. A cópia original ficará somente para leitura. Baixe o backup antes de continuar e
                  mantenha a página aberta.
                </p>
                <button type="button" className="pos" onClick={() => void store.upgrade()}>
                  Confirmar migração
                </button>
                <button type="button" onClick={() => confirm(false)}>
                  Cancelar
                </button>
              </>
            ) : (
              <button type="button" className="pos" onClick={() => confirm(true)}>
                Migrar dados para coleções
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}
