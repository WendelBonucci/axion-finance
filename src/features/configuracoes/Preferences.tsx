"use client";
import { Database, ImageIcon, Mail, Palette, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DestinationForm } from "@/features/notificacoes/Email";
import { useLanguage } from "@/i18n/language";
import Backup from "./Backup";
import { Alerts, BotCard, IdentityCards } from "./ProfileCards";
import { type Profile, schema } from "./profile";
import { useProfile } from "./useProfile";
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
  const { profile, save } = useProfile();
  const [draft, setDraft] = useState<Profile | null>(null);
  const [page, show] = useState(0);
  const [message, report] = useState("");
  const [busy, lock] = useState(false);
  const p = draft ?? profile;
  function edit(change: Partial<Profile>) {
    setDraft((old) => ({ ...(old ?? profile), ...change }));
    report("");
  }
  async function commit() {
    if (!draft || busy) return;
    const check = schema.safeParse(draft);
    if (!check.success) {
      show(0);
      report("Confira o perfil e preencha o foco personalizado.");
      return;
    }
    lock(true);
    try {
      if (!(await save(check.data))) throw Error();
      setDraft(null);
      report("Preferências salvas.");
    } catch {
      report("Não foi possível salvar. Tente novamente.");
    } finally {
      lock(false);
    }
  }
  const [font, setFont] = useState("4");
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
      setFont(document.documentElement.dataset.font || "4");
      theme(document.documentElement.classList.contains("dark"));
      setDraft(null);
      report("");
      show(0);
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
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
      <div className="ax-tabs">
        {["Perfil e IA", "Aparência", "E-mails", "Dados"].map((label, index) => (
          <button key={label} type="button" aria-pressed={page === index} onClick={() => show(index)}>
            {label}
          </button>
        ))}
      </div>
      <div className="ax-prefs-grid" hidden={page !== 0}>
        <IdentityCards p={p} edit={edit} />
        <BotCard p={p} edit={edit} />
      </div>
      <div className="ax-prefs-grid" hidden={page !== 1}>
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
      </div>
      <div className="ax-prefs-grid" hidden={page !== 2}>
        <section>
          <h3>
            <Mail /> Eventos por e-mail
          </h3>
          <Alerts p={p} edit={edit} />
        </section>
        <section>
          <h3>
            <Mail />
            {t("Notificações")}
          </h3>
          <DestinationForm />
        </section>
      </div>
      <div className="ax-prefs-grid" hidden={page !== 3}>
        <section style={{ gridColumn: "1/-1" }}>
          <h3>
            <Database />
            {t("Dados pessoais")}
          </h3>
          {page === 3 && (draft ? <p>Salve ou descarte as alterações antes de usar o backup.</p> : <Backup />)}
        </section>
      </div>
      {(draft || message) && (
        <div className="ax-save">
          <output>{message}</output>
          {draft && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDraft(null);
                  report("");
                }}
              >
                Descartar
              </button>
              <button className="new" type="button" disabled={busy} onClick={commit}>
                {busy ? "Salvando…" : "Salvar preferências"}
              </button>
            </>
          )}
        </div>
      )}
    </dialog>
  );
}
