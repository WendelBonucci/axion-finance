"use client";

import { useEffect, useRef, useState } from "react";
import { finishSetup, pendingSetup, takeWelcome } from "@/features/auth/firstAccess";
import { useAssistant } from "@/features/assistente/Steve";
import { logout } from "@/providers/Session";
import { images, MascotPicker } from "./Mascot";
import { useProfile } from "./useProfile";
import "./welcome.css";

export default function Welcome() {
  const { uid } = useAssistant();
  const { profile, save } = useProfile();
  const dialog = useRef<HTMLDialogElement>(null);
  const [displayName, display] = useState(profile.displayName);
  const [name, rename] = useState(profile.name);
  const [mascot, choose] = useState(profile.mascot);
  const [busy, lock] = useState(false);
  const [error, fail] = useState(false);
  const valid = displayName.trim() && name.trim() && images.includes(mascot);
  useEffect(() => {
    if (!uid || !(takeWelcome(uid) || pendingSetup(uid))) return;
    if (profile.name && profile.displayName && profile.mascot) {
      finishSetup(uid);
      return;
    }
    if (!dialog.current?.open) dialog.current?.showModal();
  }, [uid, profile.name, profile.displayName, profile.mascot]);

  async function submit() {
    if (!valid || busy) return;
    lock(true);
    fail(false);
    try {
      if (!(await save({ ...profile, displayName: displayName.trim(), name: name.trim(), mascot }))) throw Error();
      finishSetup(uid);
      dialog.current?.close();
    } catch {
      fail(true);
    } finally {
      lock(false);
    }
  }

  return (
    <dialog className="vt-editor ax-dialog ax-welcome" ref={dialog} aria-labelledby="ax-welcome-title" onCancel={event => event.preventDefault()}>
      <h2 id="ax-welcome-title">Boas-vindas ao Axion!</h2>
      <p>Preencha os três campos para começar. Você pode alterar tudo depois em Configurações.</p>
      <form onSubmit={event => { event.preventDefault(); void submit(); }}>
        <label>Nome de exibição<input required maxLength={48} placeholder="Como quer ser chamado?" value={displayName} onChange={e => display(e.target.value)} /></label>
        <label>Nome do chat<input required maxLength={24} placeholder="Ex. Steve" value={name} onChange={e => rename(e.target.value)} /></label>
        <MascotPicker value={mascot} choose={choose} />
        {error && <p role="alert">Não foi possível salvar o perfil. Confira sua conexão e tente novamente.</p>}
        <div className="ax-welcome-actions">
          <button type="button" disabled={busy} onClick={logout}>Sair da conta</button>
          <button className="new" type="submit" disabled={!valid || busy}>{busy ? "Salvando…" : "Salvar e continuar"}</button>
        </div>
      </form>
    </dialog>
  );
}
