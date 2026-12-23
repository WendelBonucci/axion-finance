"use client";

import { Bell, X } from "lucide-react";
import { useRef, useSyncExternalStore } from "react";
import { useAssistant } from "@/features/assistente/Steve";
import { useLanguage } from "@/i18n/language";

const releases = [
  {
    id: "2026-12-23.4",
    date: "2026-12-23",
    title: ["Consultas no chat", "Chat queries", "Consultas en el chat"],
    notes: [
      [
        "Pergunte “Quais são minhas conquistas?” ou “Quanto está o dólar?”. O chat usa o progresso atual e a referência diária de Câmbio.",
        "Ask about your current achievements. Chat now uses the same progress as Achievements.",
        "Pregunta por tus logros actuales. El chat usa el mismo progreso que Logros.",
      ],
    ],
  },
  {
    id: "2026-12-23.3",
    date: "2026-12-23",
    title: ["Saldo inicial do Mercado Pago", "Mercado Pago opening balance", "Saldo inicial de Mercado Pago"],
    notes: [
      [
        "Confira novamente o PDF no Financeiro para conciliar o saldo inicial sem repetir as movimentações.",
        "Review your PDF again in Finance to reconcile the opening balance without adding the same entries twice.",
        "Revisa el PDF en Finanzas para conciliar el saldo inicial sin duplicar movimientos.",
      ],
    ],
  },
  {
    id: "2026-12-23.2",
    date: "2026-12-23",
    title: ["Extrato do Mercado Pago em PDF", "Mercado Pago PDF statements", "Extractos PDF de Mercado Pago"],
    notes: [
      [
        "Corrigimos a leitura de descrições em várias linhas e a identificação de estornos e compras repetidas.",
        "Improved multiline descriptions, refunds and repeat purchases.",
        "Corregimos las descripciones de varias líneas, los reembolsos y las compras repetidas.",
      ],
      [
        "Importe pelo Financeiro ou pelo clipe do chat. Use um PDF com texto, sem senha, de até 2 MB. Confira os valores antes de salvar.",
        "Select a text PDF up to 2 MB without a password in Finance or chat. Review before saving.",
        "Selecciona un PDF con texto sin contraseña de hasta 2 MB en Finanzas o en el chat. Revisa antes de guardar.",
      ],
    ],
  },
  {
    id: "2026-12-22.2",
    date: "2026-12-22",
    title: ["Três novos mascotes e avisos de atualização", "Three new mascots and release notes", "Tres mascotas nuevas y novedades"],
    notes: [
      [
        "Escolha Capivara, Gladiador ou Romano em Configurações → Perfil e IA.",
        "Choose Capybara, Gladiator or Roman under Settings → Profile and AI.",
        "Elige Capibara, Gladiador o Romano en Configuración → Perfil e IA.",
      ],
      [
        "O sino indica novidades. Abra este painel para conferir o que mudou.",
        "The bell indicates news. Open this panel to see what changed.",
        "La campana indica novedades. Abre este panel para ver los cambios.",
      ],
      [
        "O menu e a seleção de mascotes se adaptam melhor a telas pequenas.",
        "The menu and mascot picker fit smaller screens.",
        "El menú y las mascotas se adaptan a pantallas pequeñas.",
      ],
    ],
    images: ["Capivara", "Gladiador", "Romano"],
  },
  {
    id: "2026-12-22.1",
    date: "2026-12-22",
    title: ["Seu perfil e seu assistente", "Your profile and assistant", "Tu perfil y asistente"],
    notes: [
      [
        "Personalize seu nome, a foto da conta e a identidade do chat em Perfil e IA.",
        "Customize your name, photo and assistant in Profile and AI.",
        "Personaliza tu nombre, foto y asistente en Perfil e IA.",
      ],
      [
        "Em Aparência, experimente os temas Rosa, Dark Profundo e Cyberpunk.",
        "Try Pink, Deep Dark and Cyberpunk in Appearance.",
        "Prueba Rosa, Oscuro profundo y Cyberpunk en Apariencia.",
      ],
    ],
  },
];

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("ax-updates", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("ax-updates", refresh);
  };
}

export default function Updates() {
  const { uid } = useAssistant();
  const { language } = useLanguage();
  const index = language === "en" ? 1 : language === "es" ? 2 : 0;
  const label = ["Atualizações", "Updates", "Novedades"][index];
  const key = "ax:updates:" + (uid || "preview");
  const dialog = useRef<HTMLDialogElement>(null);
  const seen = useRef("");
  const latest = releases[0].id;
  const unread = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key) !== latest;
      } catch {
        return seen.current !== key;
      }
    },
    () => false,
  );

  function open() {
    if (!dialog.current) return;
    dialog.current.showModal();
    dialog.current.scrollTop = 0;
    seen.current = key;
    try {
      localStorage.setItem(key, latest);
    } catch {}
    window.dispatchEvent(new Event("ax-updates"));
  }

  return (
    <>
      <button type="button" className="ax-news" onClick={open} aria-haspopup="dialog">
        <Bell aria-hidden="true" />
        {label}
        {unread && <span aria-label={["Novidades", "Unread", "Sin leer"][index]} role="img" />}
      </button>
      <dialog className="ax-releases" ref={dialog} aria-labelledby="ax-release-title">
        <div className="ax-release-head">
          <h2 id="ax-release-title">
            <Bell aria-hidden="true" />
            {label}
          </h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label={["Fechar", "Close", "Cerrar"][index]}>
            <X />
          </button>
        </div>
        {releases.map((release) => (
          <article key={release.id}>
            <time dateTime={release.date}>{new Date(release.date + "T12:00:00").toLocaleDateString(language, { dateStyle: "long" })}</time>
            <h3>{release.title[index]}</h3>
            {release.images && (
              <div>
                {release.images.map((name) => (
                  <img key={name} alt={name} src={`/Avata/${name}.webp`} width={56} height={56} />
                ))}
              </div>
            )}
            <ul>
              {release.notes.map((note) => (
                <li key={note[0]}>{note[index]}</li>
              ))}
            </ul>
          </article>
        ))}
      </dialog>
    </>
  );
}
