import { sendEmailVerification } from "firebase/auth";
import { X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/i18n/language";
import { apiFetch, firebaseClient, preview } from "@/lib/firebase/client";
import { useStore } from "@/providers/store";

const key = "axion-reminder-email";
type Destination = { email: string; proof?: string };
type Challenge = { expires: number; challenge: string };
export function useEmail() {
  const store = useStore();
  const { t, language } = useLanguage();
  const user = preview ? null : firebaseClient().auth.currentUser;
  const saved: Destination = JSON.parse(store.getItem(key) || "null") ?? { email: user?.email || "" };
  const [busy, wait] = useState(false);
  const [status, report] = useState("");
  const [verify, ask] = useState(false);
  async function request(data: Record<string, unknown>, handle: (result: Challenge & { proof?: string; receipt?: string }) => Promise<void>) {
    if (busy) return;
    wait(true);
    report("");
    ask(false);
    try {
      if (!user) return report("Entre na sua conta.");
      await user.reload();
      if (!user.emailVerified && data.action !== "cancelAgenda") {
        ask(true);
        return report("Verifique seu e-mail antes de agendar.");
      }
      const token = await user.getIdToken();
      const res = await apiFetch("/api/reminders", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, lang: language }),
      });
      if (res.headers.get("X-Axion-App-Check") === "failed") return report("Não foi possível validar o navegador. Recarregue a página e tente novamente.");
      const errors: Record<number, string> = {
        403: "Confirme o destino nas configurações.",
        409: data.action === "cancelAgenda" ? "Não foi possível cancelar o aviso. Confira se ele ainda está agendado." : "Conta indisponível ou já paga.",
        422: "Código incorreto ou expirado.",
        429: "Aguarde alguns segundos.",
        502: "Confira o destinatário e a configuração do Resend.",
        503: "Envio de e-mail ainda não configurado.",
      };
      if (!res.ok) return report(errors[res.status] || "Não foi possível confirmar o agendamento.");
      await handle(await res.json());
    } catch {
      report("Tente novamente mais tarde.");
    } finally {
      wait(false);
    }
  }
  const feedback = (
    <>
      {verify && (
        <button
          type="button"
          onClick={async () => {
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
      <output aria-live="polite">{t(status)}</output>
    </>
  );
  return { saved, store, t, busy, report, request, feedback };
}

export function DestinationForm() {
  const { saved, store, t, busy, report, request, feedback } = useEmail();
  const [value, set] = useState<string | null>(null);
  const [challenge, challengeFor] = useState<Challenge | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = (value ?? saved.email).trim().toLowerCase();
    const code = new FormData(event.currentTarget).get("code");
    await request({ email, action: challenge ? "verify" : "code", ...challenge, code }, async (result) => {
      if (result.proof) {
        const ok = await store.setMany(new Map([[key, JSON.stringify({ email, proof: result.proof })]]));
        if (ok) {
          set(null);
          challengeFor(null);
          report("Destino salvo.");
        } else report("Tente novamente mais tarde.");
      } else {
        challengeFor(result);
        report("Confira sua caixa de entrada.");
      }
    });
  }
  return (
    <form onSubmit={submit}>
      <label>
        {t("E-mail de destino")}
        <input
          required
          type="email"
          maxLength={254}
          autoComplete="email"
          disabled={busy}
          value={value ?? saved.email}
          onChange={(e) => {
            set(e.target.value);
            challengeFor(null);
            report("");
          }}
        />
      </label>
      <small>{t("Para usar outro e-mail, confirme o código enviado ao novo endereço.")}</small>
      {challenge && (
        <>
          <label>
            {t("Código de confirmação")}
            <input name="code" autoComplete="one-time-code" inputMode="numeric" required pattern="[0-9]{8}" maxLength={8} />
          </label>
          <button
            type="button"
            onClick={() => {
              challengeFor(null);
              report("");
            }}
          >
            {t("Cancelar")}
          </button>
        </>
      )}
      <button type="submit" className="new" disabled={busy}>
        {t(challenge ? "Confirmar código" : "Salvar e-mail")}
      </button>
      {feedback}
    </form>
  );
}

export function Reminder({ id, initial, close }: { id: string; initial: string; close: () => void }) {
  const { t, saved, busy, report, request, feedback } = useEmail();
  const ref = useRef<HTMLDialogElement>(null);
  const [done, finish] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const at = new Date(String(form.get("at")));
    if (!Number.isFinite(+at) || +at <= Date.now() || +at > Date.now() + 30 * 86400000) return report("Escolha uma data futura em até 30 dias.");
    void request({ ...saved, action: "schedule", billId: id, title: form.get("title"), at: at.toISOString() }, async () => {
      report("Lembrete agendado.");
      finish(true);
    });
  }
  return (
    <dialog className="vt-editor ax-dialog" ref={ref} onCancel={close} aria-label={t("Lembrete por e-mail")}>
      <div className="vd-between">
        <h2>{t("Lembrete por e-mail")}</h2>
        <button type="button" onClick={close} aria-label={t("Fechar")}>
          <X />
        </button>
      </div>
      <small>
        {t("E-mail de destino")} · {saved.email}
      </small>
      <form onSubmit={schedule}>
        <small>
          {t("Envio único ao seu e-mail verificado. Horário local, até 30 dias.")} {Intl.DateTimeFormat().resolvedOptions().timeZone}
        </small>
        <label>
          {t("Mensagem")}
          <input required name="title" maxLength={150} defaultValue={initial} disabled={busy || done} />
        </label>
        <label>
          {t("Data e horário")}
          <input type="datetime-local" name="at" required disabled={busy || done} />
        </label>
        {!done && (
          <button type="submit" className="new" disabled={busy}>
            {t("Agendar envio")}
          </button>
        )}
        {feedback}
      </form>
    </dialog>
  );
}
