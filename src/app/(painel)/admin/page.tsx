"use client";
import { collection, getDocsFromServer, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { authorized } from "@/features/admin/Tracking";
import { day, summarize, type Visit } from "@/features/admin/usage";
import { useAssistant } from "@/features/assistente/Steve";
import { firebaseClient, preview } from "@/lib/firebase/client";

export default function Admin() {
  const [refresh, update] = useState(0);
  return <Dashboard key={refresh} reload={() => update((n) => n + 1)} />;
}
function Dashboard({ reload }: { reload: () => void }) {
  const { uid } = useAssistant();
  const [access, allow] = useState(false);

  const [state, set] = useState<{ error?: string; data?: ReturnType<typeof summarize>; time?: number }>({});
  useEffect(() => {
    let current = true;
    async function load() {
      if (preview || !(await authorized(uid))) {
        if (current) {
          allow(false);
          set({ error: "Acesso restrito." });
        }
        return;
      }
      if (!current) return;
      allow(true);
      const now = Date.now();
      const snapshot = await getDocsFromServer(query(collection(firebaseClient().db, "usageDays"), where("date", ">=", day(now - 29 * 86400000))));
      const rows = snapshot.docs.map((d) => ({ ...d.data(), last: d.data().last.toMillis() }) as Visit);
      if (current && firebaseClient().auth.currentUser?.uid === uid) set({ data: summarize(rows, now), time: now });
    }
    load().catch(() => {
      if (current) set({ error: "Não foi possível consultar as métricas. Confira a conexão e as regras do Firestore." });
    });
    return () => {
      current = false;
    };
  }, [uid]);
  const { data, error, time } = state;
  const sources = access && (
    <div className="ax-sources">
      <a href="https://vercel.com/wendell-bonuccis-projects/axion-finance/analytics" target="_blank" rel="noreferrer">
        Vercel Analytics ↗
      </a>
      <a
        target="_blank"
        rel="noreferrer"
        href={`https://console.firebase.google.com/project/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/authentication/users`}
      >
        Contas cadastradas ↗
      </a>
      {process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ? (
        <a target="_blank" rel="noreferrer" href={`https://console.firebase.google.com/project/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/analytics`}>
          Firebase Analytics ↗
        </a>
      ) : (
        <small>Firebase Analytics aguarda o ID de medição.</small>
      )}
    </div>
  );
  if (!data || !time)
    return (
      <section className="ax-box">
        {sources}
        <output>{error || "Validando acesso…"}</output>
        {error && (
          <button type="button" onClick={reload}>
            Tentar novamente
          </button>
        )}
      </section>
    );
  const date = (n: number) => new Date(n).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Fortaleza" });
  return (
    <div className="ax-admin">
      <section className="banner">
        <h1>Administração</h1>
        <p>Atividade das contas que permitiram a coleta. Horário de Fortaleza.</p>
      </section>
      <div className="vd-between">
        <small>Atualizado em {date(time)}</small>
        <button type="button" className="pos" onClick={reload}>
          Atualizar
        </button>
      </div>
      {sources}
      <div className="ax-metrics">
        {[
          ["Últimos 5 minutos", data.online],
          ["Hoje", data.today],
          ["Últimos 7 dias", data.week],
          ["Últimos 30 dias", data.month],
          ["Retorno semanal", data.retention === null ? "—" : data.retention + "%"],
          ["Tempo médio estimado", data.average === null ? "—" : data.average + " min"],
        ].map(([label, value]) => (
          <section key={label} className="ax-box">
            <small>{label}</small>
            <strong>{value}</strong>
          </section>
        ))}
      </div>
      <div className="ax-breakdown">
        <section className="ax-box">
          <h2>Páginas · 30 dias</h2>
          {data.ranking.map((p) => (
            <div key={p.name}>
              <div className="vd-between">
                <span>{p.name}</span>
                <b>{p.views}</b>
              </div>
              <progress value={p.views} max={data.ranking[0].views} />
            </div>
          ))}
          {!data.ranking.length && <p>Aguardando visitas.</p>}
        </section>
        <section className="ax-box">
          <h2>Última atividade · 30 dias</h2>
          {data.users.map((u) => (
            <div className="vd-between" key={u.uid}>
              <span>Conta · {u.uid.slice(0, 6)}</span>
              <time>{date(u.last)}</time>
            </div>
          ))}
          {!data.users.length && <p>Nenhum acesso registrado.</p>}
        </section>
      </div>
      <small>
        Retorno semanal compara os últimos 7 dias com os 7 anteriores. O tempo é estimado por aba ativa. As métricas não incluem acessos anteriores à coleta.
      </small>
    </div>
  );
}
