import { sendEmailVerification } from "firebase/auth";
import { Headset, Send } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { useLanguage } from "@/i18n/language";
import { apiFetch, firebaseClient, preview } from "@/lib/firebase/client";

export default function Support() {
  const { language } = useLanguage();
  const t = (pt: string, en: string, es: string) => (language === "en" ? en : language === "es" ? es : pt);
  const [status, report] = useState("");
  const [busy, wait] = useState(false);
  const [verify, ask] = useState(false);
  const [size, count] = useState(0);
  const id = useRef("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const fields = new FormData(form);
    const subject = String(fields.get("subject")).trim();
    const message = String(fields.get("message")).trim();
    if (subject.length < 3 || message.length < 10)
      return report(
        t(
          "Use ao menos 3 caracteres no assunto e 10 na mensagem.",
          "Use at least 3 characters for the subject and 10 for the message.",
          "Usa al menos 3 caracteres en el asunto y 10 en el mensaje.",
        ),
      );
    wait(true);
    report("");
    ask(false);
    try {
      const user = preview ? null : firebaseClient().auth.currentUser;
      if (!user) return report(t("Entre na sua conta para enviar.", "Sign in to send.", "Inicia sesión para enviar."));
      if (!user.emailVerified) await user.reload();
      if (!user.emailVerified) {
        ask(true);
        return report(t("Confirme o e-mail da sua conta antes de enviar.", "Verify your account email before sending.", "Verifica tu correo antes de enviar."));
      }
      id.current ||= crypto.randomUUID();
      const response = await apiFetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ id: id.current, kind: fields.get("kind"), subject, message }),
        signal: AbortSignal.timeout(25000),
      });
      if (response.status === 429)
        return report(
          t("Aguarde 30 segundos antes de tentar novamente.", "Wait 30 seconds before trying again.", "Espera 30 segundos antes de volver a intentarlo."),
        );
      if (response.status === 401) return report(t("Entre novamente na sua conta.", "Please sign in again.", "Vuelve a iniciar sesión."));
      if (!response.ok) throw Error();
      const { ticket } = await response.json();
      if (!ticket) throw Error();
      report(t("Mensagem enviada. Guarde o protocolo ", "Message sent. Save your reference ", "Mensaje enviado. Guarda el protocolo ") + ticket + ".");
      form.reset();
      count(0);
      id.current = "";
    } catch {
      report(
        t(
          "Não consegui confirmar o envio. Sua mensagem continua aqui. Tente novamente em instantes.",
          "Could not confirm delivery. Your draft is still here. Try again shortly.",
          "No se pudo confirmar el envío. Tu mensaje sigue aquí. Inténtalo de nuevo.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="ax-support">
      <h3>
        <Headset aria-hidden="true" /> {t("Fale com a equipe", "Contact the team", "Contacta al equipo")}
      </h3>
      <p>
        {t(
          "Enviaremos sua mensagem por e-mail. A equipe poderá responder pelo endereço da sua conta.",
          "We'll email your message. The team can reply to your account email.",
          "Enviaremos tu mensaje por correo. El equipo podrá responder al correo de tu cuenta.",
        )}
      </p>
      <form
        onSubmit={submit}
        onChange={() => {
          report("");
          id.current = "";
        }}
      >
        <label>
          {t("Tipo de solicitação", "Request type", "Tipo de solicitud")}
          <select name="kind" disabled={busy}>
            <option value="problem">{t("Relatar problema", "Report a problem", "Reportar un problema")}</option>
            <option value="suggestion">{t("Sugerir melhoria", "Suggest an improvement", "Sugerir una mejora")}</option>
            <option value="ticket">{t("Abrir chamado", "Open a ticket", "Abrir un caso")}</option>
          </select>
        </label>
        <label>
          {t("Assunto", "Subject", "Asunto")}
          <input name="subject" required minLength={3} maxLength={100} disabled={busy} />
        </label>
        <label>
          {t("Mensagem", "Message", "Mensaje")}
          <textarea
            name="message"
            rows={6}
            minLength={10}
            maxLength={2000}
            required
            disabled={busy}
            onChange={(e) => count(e.target.value.length)}
            placeholder={t(
              "Conte o que aconteceu ou como podemos melhorar.",
              "Tell us what happened or how we can improve.",
              "Cuéntanos qué pasó o cómo podemos mejorar.",
            )}
          />
          <small>
            {size}/2000 ·{" "}
            {t(
              "Não inclua senhas, códigos ou dados bancários.",
              "Never include passwords, codes or bank details.",
              "No incluyas contraseñas, códigos ni datos bancarios.",
            )}
          </small>
        </label>
        <button type="submit" className="new" disabled={busy}>
          <Send aria-hidden="true" />
          {busy ? t("Enviando…", "Sending…", "Enviando…") : t("Enviar mensagem", "Send message", "Enviar mensaje")}
        </button>
        <output aria-live="polite">{status}</output>
        {verify && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              const user = firebaseClient().auth.currentUser;
              if (!user) return;
              wait(true);
              try {
                await sendEmailVerification(user);
                ask(false);
                report(
                  t(
                    "Abra o link recebido por e-mail e tente enviar novamente.",
                    "Follow the email link and try again.",
                    "Abre el enlace del correo y vuelve a intentarlo.",
                  ),
                );
              } catch {
                report(t("Não foi possível enviar a verificação.", "Could not send verification.", "No se pudo enviar la verificación."));
              } finally {
                wait(false);
              }
            }}
          >
            {t("Enviar verificação", "Send verification", "Enviar verificación")}
          </button>
        )}
      </form>
    </section>
  );
}
