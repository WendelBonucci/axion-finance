"use client";
import { sendEmailVerification } from "firebase/auth";
import { Settings, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { firebaseClient, preview } from "@/lib/firebase";
import { useLanguage } from "./language";
import "./preferences.css";

function wallpaper(value: string) {
  const el = document.documentElement;
  if (value.startsWith("data:image/jpeg;base64,")) el.style.setProperty("--ax-wall", `url("${value}")`);
  else el.style.removeProperty("--ax-wall");
  el.classList.toggle("has-wall", !!value);
}
export default function Preferences() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [dark, theme] = useState(true);
  const [status, report] = useState("");
  const [busy, wait] = useState(false);
  const [imageError, fail] = useState(false);
  const [verify, ask] = useState(false);
  const [title, setTitle] = useState("");
  const { language, select, t } = useLanguage();
  useEffect(() => {
    try {
      wallpaper(localStorage.getItem("ax-wall") || "");
    } catch {
      fail(true);
    }
    function open(event: Event) {
      const name = (event as CustomEvent<string>).detail;
      setTitle(name || "");
      report("");
      theme(document.documentElement.classList.contains("dark"));
      dialog.current?.showModal();
    }
    window.addEventListener("ax-settings", open);
    return () => window.removeEventListener("ax-settings", open);
  }, []);
  async function image(file?: File) {
    try {
      let value = "";
      if (file) {
        if (file.size > 12 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw Error();
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) throw Error();
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        value = canvas.toDataURL("image/jpeg", 0.8);
      }
      localStorage.setItem("ax-wall", value);
      wallpaper(value);
      fail(false);
    } catch {
      fail(true);
    }
  }
  async function schedule(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const at = new Date(String(new FormData(form).get("at")));
    if (!Number.isFinite(+at) || +at <= Date.now() || +at > Date.now() + 30 * 86400000) return report("Escolha uma data futura em até 30 dias.");
    wait(true);
    report("");
    ask(false);
    try {
      const user = preview ? null : firebaseClient().auth.currentUser;
      if (!user) return report("Entre na sua conta.");
      await user.reload();
      if (!user.emailVerified) {
        ask(true);
        return report("Verifique seu e-mail antes de agendar.");
      }
      const token = await user.getIdToken();
      const response = await fetch("/api/reminders", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ title, at: at.toISOString(), lang: language }),
      });
      if (!response.ok)
        return report(
          response.status === 503
            ? "Envio de e-mail ainda não configurado."
            : response.status === 429
              ? "Aguarde alguns segundos."
              : "Não foi possível confirmar o agendamento.",
        );
      report("Lembrete agendado.");
      setTitle("");
      form.reset();
    } catch {
      report("Não foi possível confirmar o agendamento.");
    } finally {
      wait(false);
    }
  }
  const trigger = () => window.dispatchEvent(new CustomEvent("ax-settings"));
  return (
    <>
      <button className="ax-floating" type="button" aria-label={t("Configurações")} title={t("Configurações")} onClick={trigger}>
        <Settings />
      </button>
      <dialog className="vt-editor ax-dialog" ref={dialog} aria-label={t("Configurações")}>
        <div className="vd-between">
          <h2>{t("Configurações")}</h2>
          <button type="button" aria-label={t("Fechar")} onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <label>
          {t("Tema")}
          <select
            value={dark ? "dark" : "light"}
            onChange={(e) => {
              const on = e.target.value === "dark";
              theme(on);
              document.documentElement.classList.toggle("dark", on);
              localStorage.setItem("vt-theme", e.target.value);
            }}
          >
            <option value="light">{t("Claro")}</option>
            <option value="dark">{t("Escuro")}</option>
          </select>
        </label>
        <label>
          {t("Idioma")}
          <select value={language} onChange={(e) => select(e.target.value)}>
            <option value="pt-BR">Português</option>
            <option value="en">English</option>
            <option value="es">Español</option>
          </select>
        </label>
        <label>
          {t("Imagem de fundo")}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void image(file);
              e.target.value = "";
            }}
          />
        </label>
        <button type="button" className="pos" onClick={() => image()}>
          {t("Remover imagem")}
        </button>
        {imageError && <small>{t("Use JPG, PNG ou WebP de até 12 MB.")}</small>}
        <form onSubmit={schedule}>
          <h2>{t("Lembrete por e-mail")}</h2>
          <small>
            {t("Envio único ao seu e-mail verificado. Horário local, até 30 dias.")} {Intl.DateTimeFormat().resolvedOptions().timeZone}
          </small>
          <label>
            {t("Mensagem")}
            <input required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            {t("Data e horário")}
            <input type="datetime-local" name="at" required />
          </label>
          <button className="new" type="submit" disabled={busy || !title.trim()}>
            {t("Agendar envio")}
          </button>
          {verify && (
            <button
              type="button"
              onClick={async () => {
                const user = firebaseClient().auth.currentUser;
                if (user)
                  try {
                    await sendEmailVerification(user);
                    report("Confira sua caixa de entrada.");
                    ask(false);
                  } catch {
                    report("Tente novamente mais tarde.");
                  }
              }}
            >
              {t("Enviar verificação")}
            </button>
          )}
          <output>{t(status)}</output>
        </form>
      </dialog>
    </>
  );
}
