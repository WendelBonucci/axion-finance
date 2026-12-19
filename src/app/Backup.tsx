import { useStore } from "./Session";
export default function Backup() {
  const store = useStore();
  function download() {
    const records = Object.fromEntries(
      store
        .keys()
        .filter((k) => k === "valtrenza-ledger-v1" || /^vt-board-\d+/.test(k) || k === "ax-rates" || k === "ax-goals")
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
      <small>Finanças, cartões, objetivos, alertas e tarefas com anexos. Guarde este arquivo privado em local seguro.</small>
    </div>
  );
}
