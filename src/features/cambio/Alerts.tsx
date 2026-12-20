import { useStore } from "@/providers/store";
export default function Alerts({ last }: { last: { USD: number; EUR: number } }) {
  const store = useStore();
  const key = "ax-rates";
  const limits: Record<string, number> = JSON.parse(store.getItem(key) || "{}");
  return (
    <details className="ax-box" open={Object.keys(limits).length > 0}>
      <summary>Alertas de cotação</summary>
      <small>Avisos visuais nesta página a cada atualização da referência diária. Apague um valor para desativar.</small>
      <form
        className="ax-fields"
        key={JSON.stringify(limits)}
        onSubmit={(e) => {
          e.preventDefault();
          const values: Record<string, number> = {};
          for (const [k, v] of new FormData(e.currentTarget)) if (Number(v) > 0) values[k] = Number(v);
          store.setItem(key, JSON.stringify(values));
        }}
      >
        {(["USD", "EUR"] as const).flatMap((c) =>
          ["min", "max"].map((dir) => {
            const name = c + dir;
            const lower = dir === "min";
            const hit = limits[name] && (lower ? last[c] <= limits[name] : last[c] >= limits[name]);
            return (
              <label key={name}>
                {c} {lower ? "até" : "a partir de"} (R$)
                <input name={name} type="number" step="0.0001" min="0.0001" defaultValue={limits[name]} />
                {!!hit && <output className="pos">Cotação atingida</output>}
              </label>
            );
          }),
        )}
        <button type="submit" className="new">
          Salvar alertas
        </button>
      </form>
    </details>
  );
}
