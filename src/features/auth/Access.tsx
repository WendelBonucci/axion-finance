"use client";

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  getAdditionalUserInfo,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import Landscape from "@/components/layout/Landscape";
import Startup from "@/components/layout/Startup";
import { useLanguage } from "@/i18n/language";
import { firebaseClient, preview } from "@/lib/firebase/client";
import { registerAccess } from "./firstAccess";
import "./access.css";

export default function Access() {
  const { t: tr } = useLanguage();

  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [visible, setVisible] = useState(false);
  const [notice, setNotice] = useState("");
  const signup = mode === "signup";
  const reset = mode === "reset";
  const [busy, wait] = useState(false);
  async function access(data?: FormData) {
    if (busy || preview) return;
    wait(true);
    let navigating = false;
    setNotice("");
    try {
      const { auth } = firebaseClient();
      const email = String(data?.get("email") ?? "").trim();
      const password = String(data?.get("password") ?? "");
      if (!data) {
        const result = await signInWithPopup(auth, new GoogleAuthProvider());
        registerAccess(result.user.uid, getAdditionalUserInfo(result)?.isNewUser === true);
      } else if (reset) {
        await sendPasswordResetEmail(auth, email);
        setNotice("Se houver uma conta, confira sua caixa de entrada e o spam.");
        return;
      } else if (signup) {
        const { user } = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(user, { displayName: String(data.get("name") ?? "").trim() });
        registerAccess(user.uid, true);
      } else {
        const { user } = await signInWithEmailAndPassword(auth, email, password);
        registerAccess(user.uid, false);
      }
      window.location.replace("/home");
      navigating = true;
    } catch (err) {
      const code = err instanceof Error && "code" in err ? String(err.code) : "";
      const messages: Record<string, string> = {
        "auth/unauthorized-domain": "Adicione este domínio aos domínios autorizados do Firebase.",
        "auth/popup-blocked": "Permita pop-ups para continuar com o Google.",
        "auth/popup-closed-by-user": "Acesso cancelado.",
        "auth/invalid-credential": "Confira o e-mail e a senha.",
        "auth/email-already-in-use": "Tente entrar ou recuperar sua senha.",
        "auth/too-many-requests": "Aguarde alguns minutos antes de tentar novamente.",
        "auth/weak-password": "Escolha uma senha mais forte.",
      };
      setNotice(messages[code] ?? "Não foi possível concluir. Verifique a conexão e a configuração do Firebase.");
    } finally {
      if (!navigating) wait(false);
    }
  }
  function change(next: typeof mode) {
    setMode(next);
    setVisible(false);
    setNotice("");
  }

  const opening = busy && !reset;
  return (
    <>
    {opening && <Startup />}
    <main className="vt-access" inert={opening}>
      <section className="vt-art">
        <div className="vt-brand">
          <span style={{ transform: "rotate(180deg)" }} aria-hidden="true" />
          Axion
        </div>
        <h2>
          {tr("Suas finanças,")}
          <br />
          <em>{tr("no seu ritmo.")}</em>
        </h2>
        <p>{tr("Controle gastos por banco, acompanhe contas a pagar e a receber e organize suas tarefas pessoais com o Axion.")}</p>
        <Landscape />
      </section>
      <section className="vt-panel">
        <form
          key={mode}
          onSubmit={(event) => {
            event.preventDefault();
            void access(new FormData(event.currentTarget));
          }}
        >
          <h1>{reset ? tr("Recuperar senha") : signup ? tr("Crie sua conta") : tr("Boas-vindas!")}</h1>
          <p>
            {reset
              ? tr("Informe o e-mail cadastrado para receber o link de recuperação.")
              : signup
                ? tr("Comece com o Google ou use seu e-mail.")
                : tr("Entre na sua conta Axion.")}
          </p>
          {!reset && (
            <>
              <button type="button" className="vt-google" disabled={busy || preview} onClick={() => access()}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.1 5.1 0 0 1-2.2 3.34v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.11Z" />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.64l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
                  />
                  <path fill="#FBBC05" d="M5.84 14.12a6.6 6.6 0 0 1 0-4.24V7.04H2.15a11 11 0 0 0 0 9.92Z" />
                  <path
                    fill="#EA4335"
                    d="M12 5.35c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.58 10.58 0 0 0 12 1a11 11 0 0 0-9.85 6.04l3.69 2.84C6.71 7.28 9.14 5.35 12 5.35Z"
                  />
                </svg>
                {tr("Continuar com Google")}
              </button>
              <div className="vt-or">{tr("ou use seu e-mail")}</div>
            </>
          )}
          {signup && (
            <label>
              {tr("Nome")}
              <span className="vt-field">
                <UserRound size={17} aria-hidden="true" />
                <input name="name" required autoComplete="name" pattern=".*\S.*" placeholder={tr("Seu nome")} />
              </span>
            </label>
          )}
          <label>
            E-mail
            <span className="vt-field">
              <Mail size={17} aria-hidden="true" />
              <input name="email" type="email" required autoComplete="email" placeholder="voce@exemplo.com" />
            </span>
          </label>
          {!reset && (
            <>
              <div className="vt-row">
                <label htmlFor="password">{tr("Senha")}</label>
                {!signup && (
                  <button type="button" onClick={() => change("reset")}>
                    {tr("Esqueci minha senha")}
                  </button>
                )}
              </div>
              <div className="vt-field vt-password">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  id="password"
                  name="password"
                  type={visible ? "text" : "password"}
                  required
                  minLength={signup ? 8 : undefined}
                  autoComplete={signup ? "new-password" : "current-password"}
                  placeholder={signup ? tr("Mínimo de 8 caracteres") : tr("Digite sua senha")}
                />
                <button type="button" aria-label={visible ? "Ocultar senha" : "Mostrar senha"} onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </>
          )}
          <button className="vt-submit" aria-busy={busy} type="submit" disabled={busy || preview}>
            {reset ? tr("Enviar link") : signup ? tr("Criar conta") : tr("Entrar")}
            <ArrowRight size={20} />
          </button>
          <div className="vt-switch">
            {reset ? "" : signup ? "Já tem uma conta? " : "Ainda não tem conta? "}
            <button type="button" onClick={() => change(mode === "login" ? "signup" : "login")}>
              {reset ? tr("Voltar ao login") : signup ? tr("Entrar") : tr("Criar conta")}
            </button>
          </div>
          <output>{notice || (busy ? "Aguarde…" : preview ? "Prévia sem autenticação. Use apenas dados fictícios." : "")}</output>
          {preview && mode === "login" && (
            <Link className="vt-demo" href="/home">
              Explorar demonstração <ArrowRight size={16} />
            </Link>
          )}
        </form>
      </section>
      <footer className="ax-credit">desenvolvido por Wendell Bonucci</footer>
    </main>
    </>
  );
}
