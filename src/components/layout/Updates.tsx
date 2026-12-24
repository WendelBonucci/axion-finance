"use client";

import { Bell, X } from "lucide-react";
import { useRef, useSyncExternalStore } from "react";
import { useAssistant } from "@/features/assistente/Steve";
import { useLanguage } from "@/i18n/language";

const releases = [
  {
    id: "2026-12-24.2",
    date: "2026-12-24",
    title: ["Notas com data, formatação e listas", "Note dates, formatting and lists", "Notas con fecha, formato y listas"],
  },
  {
    id: "2026-12-24.1",
    date: "2026-12-24",
    title: ["Histórico por páginas e anexos mais leves", "Paged history and smaller attachments", "Historial por páginas y adjuntos más ligeros"],
  },
  {
    id: "2026-12-23.5",
    date: "2026-12-23",
    title: ["Suporte por e-mail em Configurações", "Email support in Settings", "Soporte por correo en Configuración"],
  },
  { id: "2026-12-23.4", date: "2026-12-23", title: ["Conquistas e câmbio no chat", "Achievements and exchange rates in chat", "Logros y cambio en el chat"] },
  {
    id: "2026-12-23.3",
    date: "2026-12-23",
    title: ["Ajustes na importação de PDFs e extratos", "Improved PDF and statement imports", "Mejoras al importar PDF y extractos"],
  },
  { id: "2026-12-22.2", date: "2026-12-22", title: ["Novos mascotes e avisos de atualização", "New mascots and update alerts", "Nuevas mascotas y avisos"] },
  { id: "2026-12-22.1", date: "2026-12-22", title: ["Novos temas e opções de perfil", "New themes and profile options", "Nuevos temas y opciones de perfil"] },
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
          </article>
        ))}
      </dialog>
    </>
  );
}
