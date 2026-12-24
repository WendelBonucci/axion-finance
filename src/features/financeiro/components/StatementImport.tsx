import { useState } from "react";
import { decodeStatement, duplicates, extract } from "../domain/import";
import type { Entry, Opening } from "../domain/ledger";
import { isPdf, readPdf } from "../domain/pdf";
import { reconcile, type StatementBalance } from "../domain/reconcile";
import type { Plan } from "./Tools";
import "./planning.css";

type Review = { info?: StatementBalance; source: Entry[]; batch: Entry[]; skip: Set<string>; possible: Set<string> };
export default function StatementImport({ all, catalog, format, save }: Omit<Plan, "write"> & { save: (rows: Entry[], openings?: Opening[]) => boolean }) {
  const [review, set] = useState<Review | null>(null);
  const [busy, wait] = useState(false);
  const [error, tell] = useState("");
  const selected = review?.batch.filter((r) => !review.skip.has(r.id)) ?? [];
  const check = review?.info && reconcile(review.info, [...selected, ...all], catalog.openings ?? []);
  const categories = (r: Entry) => [...new Set([...(r.cents > 0 ? catalog.income : catalog.expense).filter((c) => c !== "Transferência"), "Outros"])];
  const sum = (sign: number) => format(selected.filter((r) => Math.sign(r.cents) === sign).reduce((v, r) => v + Math.abs(r.cents), 0));
  return (
    <>
      <small>
        PDF do Mercado Pago com texto selecionável, sem senha e até 50 páginas. Uma conta em reais por arquivo · até 2 MB e 500 lançamentos. CSV com Data,
        Descrição e Valor (saídas negativas) ou Débito e Crédito. O arquivo é lido no navegador.
      </small>
      <form
        className="ax-fields"
        onChange={() => {
          set(null);
          tell("");
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const file = data.get("file") as File;
          set(null);
          tell("");
          wait(true);
          try {
            if (file.size > 2000000) throw Error("Limite de 2 MB.");
            const account = String(data.get("bank") ?? "");
            if (!isPdf(file) && !/\.(ofx|csv)$/i.test(file.name)) throw Error("Escolha um PDF, OFX ou CSV.");
            let info: StatementBalance | undefined;
            const batch = isPdf(file)
              ? await readPdf(file, account, (value) => {
                  info = value;
                })
              : extract(decodeStatement(await file.arrayBuffer()), account);
            const possible = duplicates(all, batch);
            for (const r of batch) r.category = categories(r).find((c) => c.localeCompare(r.category, "pt-BR", { sensitivity: "base" }) === 0) ?? "Outros";
            set({ info, source: all, batch, skip: new Set(possible), possible });
          } catch (err) {
            tell(err instanceof Error ? err.message : "Arquivo inválido.");
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Conta
          <select name="bank" required disabled={busy}>
            <option value="">Escolha a conta</option>
            {catalog.account.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          Arquivo
          <input type="file" name="file" required disabled={busy} accept=".csv,.ofx,.pdf,application/pdf,text/csv,application/x-ofx" />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? "Lendo extrato…" : "Conferir extrato"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {review && (
        <>
          <div className="ax-line">
            <b>
              {review.batch[0].account} · {selected.length} de {review.batch.length}
            </b>
            <span className="pos">Entradas {sum(1)}</span>
            <span className="neg">Saídas {sum(-1)}</span>
          </div>
          <small>{review.possible.size} possíveis duplicatas. Confira a classificação e desmarque transferências internas antes de importar.</small>
          {check && review.info && (
            <div className="ax-box">
              <strong>
                {review.info.account} · Saldo inicial de {review.info.start.split("-").reverse().join("/")}
              </strong>
              <p>
                Axion {format(check.before)} · Extrato {format(review.info.initial)} · Diferença {format(check.delta)}
              </p>
              <p>
                Saldo final do extrato em {review.info.end.split("-").reverse().join("/")} · {format(review.info.final)}
              </p>
              {!check.matches ? (
                <p role="alert">
                  Mesmo com o saldo inicial, o fechamento seria {format(check.projected)}. Confira as movimentações e duplicatas do período antes de conciliar.
                </p>
              ) : check.delta ? (
                <>
                  <small>
                    O ajuste vale apenas para esta conta a partir do início do extrato. Não conta como receita ou despesa e pode ser removido no histórico.
                  </small>
                  <button
                    className="new"
                    type="button"
                    disabled={review.source !== all}
                    onClick={() => {
                      if (save(selected, check.openings)) set(null);
                    }}
                  >
                    {selected.length ? `Importar ${selected.length} e conciliar saldo` : "Conciliar saldo sem importar novamente"}
                  </button>
                </>
              ) : (
                <small>Saldo inicial já conciliado.</small>
              )}
            </div>
          )}
          <div className="ax-scroll ax-review">
            {review.batch.map((r) => (
              <div key={r.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={!review.skip.has(r.id)}
                    onChange={(e) => {
                      const skip = new Set(review.skip);
                      if (e.target.checked) skip.delete(r.id);
                      else skip.add(r.id);
                      set({ ...review, skip });
                    }}
                  />
                  <span>
                    {r.title}
                    <br />
                    <small>
                      {r.date.split("-").reverse().join("/")}
                      {review.possible.has(r.id) ? " · Possível duplicata" : ""}
                    </small>
                  </span>
                </label>
                <span className={r.cents < 0 ? "neg" : "pos"}>{format(r.cents)}</span>
                <select
                  aria-label={`Categoria de ${r.title}`}
                  value={r.category}
                  onChange={(e) => set({ ...review, batch: review.batch.map((v) => (v === r ? { ...v, category: e.target.value } : v)) })}
                >
                  {categories(r).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          {review.source !== all && <p role="alert">O histórico mudou. Confira o extrato novamente.</p>}
          <div className="ax-line">
            <button
              className="new"
              type="button"
              disabled={!selected.length || review.source !== all}
              onClick={() => {
                if (save(selected)) set(null);
              }}
            >
              {check?.delta ? `Importar ${selected.length} sem ajuste` : `Importar ${selected.length}`}
            </button>
            <button type="button" onClick={() => set(null)}>
              Cancelar
            </button>
          </div>
        </>
      )}
    </>
  );
}
