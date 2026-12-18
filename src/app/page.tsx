"use client";

import { useState } from "react";
import "./access.css";

function Landscape() {
  return (
    <svg className="vt-land" viewBox="0 0 720 560" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#c9ffdd" />
          <stop offset="1" stopColor="#22cf91" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hill" x2="0" y2="1">
          <stop stopColor="#084a37" /><stop offset="1" stopColor="#041610" />
        </linearGradient>
      </defs>
      <circle cx="468" cy="226" r="114" fill="url(#sun)" />
      {[0,1,2,3].map((layer) => (
        <g key={layer}>
          {Array.from({length: 48}, (_, i) => {
            const y = 221 + layer * 64 + i * 4;
            const slope = (layer % 2 ? -1 : 1) * (105 - i);
            return <path key={i} d={`M-5 ${y+slope} C190 ${y-slope*1.7} 320 ${y+slope*1.7} 530 ${y-slope*.25} S710 ${y-slope} 780 ${y-slope} V700 H-5Z`}
              fill={i ? "none" : "url(#hill)"} stroke="#54ffc0" strokeWidth=".85" strokeOpacity={i ? .52/(1+i*.12) : .85} />;
          })}
        </g>
      ))}
    </svg>
  );
}

export default function Home() {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [visible, setVisible] = useState(false);
  const [notice, setNotice] = useState("");
  const signup = mode === "signup";
  const reset = mode === "reset";
  function change(next: typeof mode) {
    setMode(next);
    setVisible(false);
    setNotice("");
  }

  return (
    <main className="vt-access">
      <section className="vt-art">
        <div className="vt-brand"><span aria-hidden="true" />Valtrenza</div>
        <h2>Suas finanças,<br /><em>no seu ritmo.</em></h2>
        <p>Acompanhe seus gastos e planeje seus próximos passos em um só lugar.</p>
        <Landscape />
      </section>
      <section className="vt-panel">
        <form key={mode} onSubmit={event => {
          event.preventDefault();
          setNotice(reset ? "Envio indisponível na prévia. Nenhum e-mail foi enviado." : signup ? "Cadastro em demonstração. Nenhuma conta foi criada." : "Login em demonstração. Nenhum dado foi enviado.");
        }}>
          <h1>{reset ? "Recuperar senha" : signup ? "Crie sua conta" : "Boas-vindas!"}</h1>
          <p>{reset ? "Informe o e-mail cadastrado para receber o link de recuperação." : signup ? "Comece com o Google ou use seu e-mail." : "Entre na sua conta Valtrenza."}</p>
          {!reset && <>
            <button type="button" className="vt-google" onClick={() => setNotice("O acesso com Google estará disponível após a integração com o Firebase.")}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.1 5.1 0 0 1-2.2 3.34v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.11Z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.64l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"/>
                <path fill="#FBBC05" d="M5.84 14.12a6.6 6.6 0 0 1 0-4.24V7.04H2.15a11 11 0 0 0 0 9.92Z"/>
                <path fill="#EA4335" d="M12 5.35c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.58 10.58 0 0 0 12 1a11 11 0 0 0-9.85 6.04l3.69 2.84C6.71 7.28 9.14 5.35 12 5.35Z"/>
              </svg>Continuar com Google
            </button>
            <div className="vt-or">ou use seu e-mail</div>
          </>}
          {signup && <label>Nome<input required autoComplete="name" pattern=".*\S.*" placeholder="Seu nome" /></label>}
          <label>E-mail<input type="email" required autoComplete="email" placeholder="voce@exemplo.com" /></label>
          {!reset && <>
            <div className="vt-row"><label htmlFor="password">Senha</label>
              {!signup && <button type="button" onClick={() => change("reset")}>Esqueci minha senha</button>}
            </div>
            <div className="vt-password">
              <input id="password" type={visible ? "text" : "password"} required minLength={signup ? 8 : undefined} autoComplete={signup ? "new-password" : "current-password"} placeholder={signup ? "Mínimo de 8 caracteres" : "Digite sua senha"} />
              <button type="button" aria-label={visible ? "Ocultar senha" : "Mostrar senha"} onClick={() => setVisible(!visible)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>{visible && <path d="M3 3L21 21"/>}</svg>
              </button>
            </div>
          </>}
          <button className="vt-submit" type="submit">{reset ? "Enviar link" : signup ? "Criar conta" : "Entrar"}<span aria-hidden="true">→</span></button>
          <div className="vt-switch">{reset ? "" : signup ? "Já tem uma conta? " : "Ainda não tem conta? "}
            <button type="button" onClick={() => change(mode === "login" ? "signup" : "login")}>{reset ? "Voltar ao login" : signup ? "Entrar" : "Criar conta"}</button>
          </div>
          <small role="status">{notice || "Prévia sem autenticação. Use apenas dados fictícios."}</small>
        </form>
      </section>
    </main>
  );
}
