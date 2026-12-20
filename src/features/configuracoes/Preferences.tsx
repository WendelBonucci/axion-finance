"use client";
import { Database, ImageIcon, Mail, Palette, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { mascots, useAssistant } from "@/features/assistente/Steve";
import { DestinationForm } from "@/features/notificacoes/Email";

import { useLanguage } from "@/i18n/language";
import Backup from "./Backup";
import "./preferences.css";

function wallpaper(value: string) {
  const el = document.documentElement;
  if (value && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)) return;
  if (value.startsWith("data:image/jpeg;base64,")) el.style.setProperty("--ax-wall", `url("${value}")`);
  else el.style.removeProperty("--ax-wall");
  el.classList.toggle("has-wall", !!value);
}
export default function Preferences() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { profile, update, temporary } = useAssistant();
  const [font, setFont] = useState("0");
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
      setFont(document.documentElement.dataset.font || "0");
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
    <dialog className="vt-editor ax-dialog ax-settings-panel" ref={dialog} aria-label={t("Configurações")}>
      <div className="vd-between">
        <h2>{t("Configurações")}</h2>
        <button type="button" aria-label={t("Fechar")} onClick={() => dialog.current?.close()}>
          <X />
        </button>
      </div>
      <p>{t("O Axion-finance é um sistema de gestão financeira e tarefas pessoais para ajudar você a controlar seus gastos e organizar a rotina.")}</p>
      <div className="ax-prefs-grid">
        <section>
          <h3>
            <Palette />
            {t("Aparência e idioma")}
          </h3>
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
            {t("Fonte do sistema")}
            <select
              value={font}
              onChange={(e) => {
                const n = e.target.value;
                document.documentElement.dataset.font = n;
                setFont(n);
                try {
                  localStorage.setItem("ax-font", n);
                } catch {}
              }}
            >
              {["Poppins", "Inter", "Roboto", "Manrope", "Montserrat", "Nunito", "Lora"].map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className="ax-sample">Axion Finance · R$ 1.234,56</div>
        </section>
        <section>
          <h3>
            <ImageIcon />
            {t("Imagem de fundo")}
          </h3>
          <label>
            JPG, PNG, WebP · 12 MB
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
        </section>
        <section className="ax-assistant">
          <h3>
            <span aria-hidden="true">{profile.mascot}</span>
            {t("Assistente de IA")}
          </h3>
          <label>
            {t("Nome do chat")}
            <input
              maxLength={24}
              value={profile.name}
              placeholder="Steve"
              autoComplete="off"
              onChange={(e) => update({ ...profile, name: e.target.value })}
              onBlur={() => update({ ...profile, name: profile.name.trim() || "Steve" })}
            />
          </label>
          <fieldset>
            <legend>{t("Mascote")}</legend>
            <div>
              {mascots.map((m) => (
                <button key={m} type="button" aria-pressed={m === profile.mascot} onClick={() => update({ ...profile, mascot: m })}>
                  {m}
                </button>
              ))}
            </div>
          </fieldset>
          {temporary && <small role="alert">{t("Preferência temporária. O armazenamento está bloqueado.")}</small>}
        </section>
        <section>
          <h3>
            <Mail />
            {t("Notificações")}
          </h3>
          <DestinationForm />
        </section>
        <section>
          <h3>
            <Database />
            {t("Dados pessoais")}
          </h3>
          <Backup />
        </section>
      </div>
    </dialog>
  );
}
