"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { takeWelcome } from "@/features/auth/firstAccess";
import { useLanguage } from "@/i18n/language";
import { firebaseClient } from "@/lib/firebase/client";
import "./welcome.css";

export default function Welcome() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const { t } = useLanguage();
  useEffect(() => {
    const uid = firebaseClient().auth.currentUser?.uid;
    if (uid && dialog.current && takeWelcome(uid)) dialog.current.showModal();
  }, []);
  function close() {
    dialog.current?.close();
  }
  function configure() {
    close();
    router.push("/configuracoes");
  }
  return (
    <dialog className="vt-editor ax-dialog ax-welcome" ref={dialog} aria-labelledby="ax-welcome-title" aria-describedby="ax-welcome-text">
      <div className="vd-between">
        <h2 id="ax-welcome-title">{t("Boas-vindas ao Axion!")}</h2>
        <button type="button" aria-label={t("Fechar")} onClick={close}>
          <X />
        </button>
      </div>
      <div className="ax-welcome-card" id="ax-welcome-text">
        <SlidersHorizontal size={21} aria-hidden="true" />
        <strong>{t("Antes de começar, que tal deixar o Axion do seu jeito?")}</strong>
        <p>{t("Nas Configurações, escolha seu nome e avatar, ajuste a moeda e personalize o assistente. Você pode mudar tudo depois.")}</p>
      </div>
      <div className="ax-welcome-actions">
        <button type="button" onClick={close}>
          {t("Continuar agora")}
        </button>
        <button className="new" type="button" onClick={configure}>
          {t("Ir para Configurações")}
        </button>
      </div>
    </dialog>
  );
}
