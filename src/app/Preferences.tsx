"use client";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Backup from "./Backup";
import { DestinationForm } from "./Email";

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
  const [imageError, fail] = useState(false);
  const { language, select, t } = useLanguage();
  useEffect(() => {
    try {
      wallpaper(localStorage.getItem("ax-wall") || "");
    } catch {
      fail(true);
    }
    function open() {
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
  return (
    <dialog className="vt-editor ax-dialog" ref={dialog} aria-label={t("Configurações")}>
      <div className="vd-between">
        <h2>{t("Configurações")}</h2>
        <button type="button" aria-label={t("Fechar")} onClick={() => dialog.current?.close()}>
          <X />
        </button>
      </div>
      <p>{t("O Axion-finance é um sistema de gestão financeira e tarefas pessoais para ajudar você a controlar seus gastos e organizar a rotina.")}</p>
      <div className="ax-choices">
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
      </div>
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
      <DestinationForm />
      <Backup />
    </dialog>
  );
}
