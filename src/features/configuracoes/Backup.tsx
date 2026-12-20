import { useState } from "react";
import { useStore } from "@/providers/store";
export default function Backup() {
  const store = useStore();
  const [review, confirm] = useState(false);
  function download() {
    const records = Object.fromEntries(
      store
        .keys()
        .filter((k) => k === "valtrenza-ledger-v1" || /^vt-board-\d+/.test(k) || k === "ax-rates" || k === "ax-goals" || k === "ax-agenda")
        .map((k) => [k, JSON.parse(store.getItem(k) ?? "null")]),
    );
    const file = new Blob([JSON.stringify({ version: 1, created: new Date().toISOString(), records }, null, 2)], { type: "application/json" });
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
