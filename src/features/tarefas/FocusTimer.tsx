import { useEffect, useState } from "react";
import { useAssistant } from "../assistente/Steve";

function readTimer(key: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (typeof saved?.rest === "boolean" && [saved.left, saved.until, saved.sessions].every((n) => Number.isSafeInteger(n) && n >= 0))
      return { rest: Boolean(saved.rest), left: Number(saved.left), until: Number(saved.until), sessions: Number(saved.sessions) };
  } catch {}
  return { rest: false, left: 1500, until: 0, sessions: 0 };
}
export default function FocusTimer() {
  const { uid } = useAssistant();
  const key = `ax:focus:${uid}`;
  const [initial] = useState(() => readTimer(key));
  const [rest, breakTime] = useState(initial.rest);
  const [left, set] = useState(initial.left);
  const [until, run] = useState(initial.until);
  const [sessions, finish] = useState(initial.sessions);
  const paused = until ? 0 : left;
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify({ rest, left: paused, until, sessions }));
    } catch {}
  }, [key, rest, paused, until, sessions]);
  useEffect(() => {
    if (!until) return;
    function refresh() {
      const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      set(remaining);
      if (!remaining) {
        run(0);
        if (!rest) finish((n) => n + 1);
      }
    }
    refresh();
    const id = setInterval(refresh, 500);
    return () => clearInterval(id);
  }, [until, rest]);
  function reset(pause: boolean) {
    run(0);
    breakTime(pause);
    set(pause ? 300 : 1500);
  }
  return (
    <section className="ax-box">
      <div className="ax-line">
        <h2>Pomodoro</h2>
        <small>
          {rest ? "Pausa" : "Foco"} · {sessions} ciclos nesta sessão
        </small>
        <b role="timer" style={{ fontSize: 24, fontVariantNumeric: "tabular-nums" }}>
          {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
        </b>
      </div>
      <div className="ax-line">
        {left > 0 && (
          <button type="button" aria-pressed={!!until} onClick={() => run(until ? 0 : Date.now() + left * 1000)}>
            {until ? "Pausar" : left === (rest ? 300 : 1500) ? "Iniciar" : "Retomar"}
          </button>
        )}
        <button type="button" onClick={() => reset(rest)}>
          Reiniciar
        </button>
        <button type="button" onClick={() => reset(!rest)}>
          {rest ? "Foco · 25 min" : "Pausa · 5 min"}
        </button>
      </div>
      {!left && <output>{rest ? "Pausa concluída. Pronto para o próximo ciclo?" : "Ciclo concluído. Faça uma pausa de cinco minutos."}</output>}
    </section>
  );
}
