import { Bell, Mail, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/i18n/language";
import { alertTime, canSchedule, dayKey, type EventItem, offsets } from "./model";

type Props = {
  initial: EventItem;
  email: string;
  preview: boolean;
  disabled: boolean;
  close: () => void;
  save: (item: EventItem, minutes: number | null) => Promise<void>;
};
export default function Editor({ initial, email, disabled, preview, close, save }: Props) {
  const { t } = useLanguage();
  const [item, set] = useState(initial);
  const date = new Date(initial.starts);
  const [day, pick] = useState(dayKey(date));
  const [hour, at] = useState(date.toTimeString().slice(0, 5));
  const [minutes, select] = useState(initial.alert?.minutes ?? 15);
  const [notify, toggle] = useState(() => !!initial.alert && alertTime(initial.starts, initial.alert.minutes) > Date.now());
  const [error, warn] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  const local = `${day}T${hour}`;
  const eventTime = new Date(local);
  const valid = canSchedule(eventTime.getTime() - minutes * 60000, Date.now());
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!item.title.trim() || !Number.isFinite(eventTime.getTime()) || `${dayKey(eventTime)}T${eventTime.toTimeString().slice(0, 5)}` !== local)
          return warn("Confira o título, a data e a hora.");
        if (notify && !canSchedule(eventTime.getTime() - minutes * 60000, Date.now())) return warn("Escolha um envio nos próximos 30 dias.");
        warn("");
        void save({ ...item, title: item.title.trim(), notes: item.notes.trim(), starts: eventTime.toISOString() }, notify ? minutes : null);
      }}
    >
      <div className="vd-between">
        <h2>{t(initial.title ? "Editar evento" : "Novo evento")}</h2>
        <button disabled={disabled} type="button" onClick={close} aria-label={t("Fechar")}>
          <X />
        </button>
      </div>
      <fieldset disabled={disabled}>
        <div className="ag-pair">
          {(["reminder", "meeting"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={item.kind === k} onClick={() => set({ ...item, kind: k })}>
              {k === "meeting" ? <Users /> : <Bell />}
              {t(k === "meeting" ? "Compromisso" : "Lembrete")}
            </button>
          ))}
        </div>
        <label>
          {t("Título")}
          <input
            required
            ref={input}
            maxLength={120}
            value={item.title}
            onChange={(e) => set({ ...item, title: e.target.value })}
            placeholder={t(item.kind === "meeting" ? "Reunião com cliente" : "Cancelar assinatura da Disney")}
          />
        </label>
        <div className="ag-pair">
          <label>
            {t("Data")}
            <input type="date" required min="1900-01-01" max="2999-12-31" value={day} onChange={(e) => pick(e.target.value)} />
          </label>
          <label>
            {t("Hora")}
            <input type="time" required value={hour} onChange={(e) => at(e.target.value)} />
          </label>
        </div>
        <label>
          {t("Observações")}
          <textarea rows={2} maxLength={700} value={item.notes} onChange={(e) => set({ ...item, notes: e.target.value })} />
        </label>
        {!initial.done && (
          <div className="ag-email">
            <label>
              <input type="checkbox" disabled={preview} checked={notify} onChange={(e) => toggle(e.target.checked)} />
              <Mail />
              {t("Avisar por e-mail")}
            </label>
            {preview && <small>{t("Entre na sua conta.")}</small>}
            {notify && (
              <>
                <select aria-label={t("Antecedência")} value={minutes} onChange={(e) => select(Number(e.target.value))}>
                  {offsets.map((n, i) => (
                    <option key={n} value={n}>
                      {t(["Na hora", "15 minutos antes", "30 minutos antes", "1 hora antes", "1 dia antes", "1 semana antes"][i])}
                    </option>
                  ))}
                </select>
                <small>
                  {email} · {Intl.DateTimeFormat().resolvedOptions().timeZone}
                </small>
                {!valid && (
                  <p>
                    {t("Escolha um envio nos próximos 30 dias.")} {t("Você pode salvar sem aviso e ativá-lo depois.")}
                  </p>
                )}
              </>
            )}
          </div>
        )}
        {error && <p role="alert">{t(error)}</p>}
        <div className="ag-actions">
          <button type="button" onClick={close}>
            {t("Cancelar")}
          </button>
          <button className="new" type="submit" disabled={notify && !valid}>
            {t(disabled ? "Salvando…" : "Salvar evento")}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
