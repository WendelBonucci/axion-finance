"use client";
import { Bell, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Circle, Mail, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import Landscape from "@/components/layout/Landscape";
import ConfirmAction from "@/components/ui/ConfirmAction";
import { dateLabel } from "@/features/configuracoes/profile";
import { Greeting, useProfile } from "@/features/configuracoes/useProfile";
import { useEmail } from "@/features/notificacoes/Email";
import { useLanguage } from "@/i18n/language";
import { preview } from "@/lib/firebase/client";
import Editor from "./Editor";
import { alertTime, dayKey, type EventItem, key, monthDays, weekBounds } from "./model";
import "./agenda.css";

export default function AgendaScreen() {
  const [ready, mount] = useState(false);
  useEffect(() => mount(true), []);
  return ready ? <Calendar /> : null;
}
function Calendar() {
  const { profile } = useProfile();
  const time = (d: Date) =>
    d.toLocaleTimeString(profile.clock === "12h" ? "en-US" : "pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: profile.clock === "12h" ? "h12" : "h23",
    });
  const stamp = (d: Date) => `${dateLabel(dayKey(d), profile.date)} · ${time(d)}`;
  const { language, t } = useLanguage();
  const { store, request, saved, busy, feedback, report } = useEmail();
  const [now, tick] = useState(() => new Date());
  const [month, show] = useState(() => new Date());
  const [day, pick] = useState("");
  const [weekly, weekView] = useState(false);
  const [filter, choose] = useState("pending");
  const [draft, edit] = useState<EventItem | null>(null);
  const [withoutAlert, flag] = useState(false);
  const [saving, lock] = useState(false);
  useEffect(() => {
    const id = setInterval(() => tick(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  const raw = store.getItem(key) ?? "[]";
  let events: EventItem[];
  try {
    events = JSON.parse(raw);
    if (!Array.isArray(events) || !events.every((e) => e && typeof e.id === "string" && typeof e.title === "string" && Number.isFinite(Date.parse(e.starts))))
      throw Error();
  } catch {
    return <p role="alert">{t("Erro ao ler a agenda.")}</p>;
  }
  const today = dayKey(now);
  const days = monthDays(month, profile.week);
  const groups = new Map<string, EventItem[]>();
  for (const event of events.slice().sort((a, b) => a.starts.localeCompare(b.starts))) {
    const date = dayKey(new Date(event.starts));
    if ((filter === "pending" && event.done) || (filter === "done" && !event.done)) continue;
    const list = groups.get(date) ?? [];
    list.push(event);
    groups.set(date, list);
  }
  const anchor = day || (dayKey(month).slice(0, 7) === today.slice(0, 7) ? today : dayKey(month));
  const week = weekBounds(anchor, profile.week);
  const visible = [...groups].filter(([date]) =>
    weekly ? date >= week.start && date <= week.end : day ? date === day : date.startsWith(dayKey(month).slice(0, 7)),
  );
  const count = visible.reduce((n, [, items]) => n + items.length, 0);
  const fmt = (d: Date, options: Intl.DateTimeFormatOptions) => d.toLocaleDateString(language, options);
  function focus(d: Date) {
    pick(dayKey(d));
    show(d);
  }
  function start() {
    const date = day || (dayKey(month).slice(0, 7) === today.slice(0, 7) ? today : dayKey(new Date(month.getFullYear(), month.getMonth(), 1)));
    const d = new Date(`${date}T09:00`);
    if (date === today && d <= now) d.setTime(now.getTime() + 3600000);
    flag(false);
    report("");
    edit({ id: crypto.randomUUID(), kind: "reminder", title: "", notes: "", starts: d.toISOString(), done: false });
  }
  async function change(item: EventItem, minutes: number | null, remove = false) {
    if (saving || busy) return;
    lock(true);
    flag(false);
    report("");
    const previous = events.find((e) => e.id === item.id);
    const old = previous?.alert;
    const active = previous && old && alertTime(previous.starts, old.minutes) > Date.now();
    const keep =
      active &&
      !remove &&
      !item.done &&
      minutes === old.minutes &&
      previous.title === item.title &&
      previous.starts === item.starts &&
      previous.kind === item.kind &&
      old.email === saved.email;
    async function cancel(alert: NonNullable<EventItem["alert"]>) {
      let ok = false;
      await request({ action: "cancelAgenda", email: alert.email, receipt: alert.receipt }, async () => {
        ok = true;
      });
      return ok;
    }
    try {
      const next = { ...item };
      if (!keep) delete next.alert;
      if (active && !keep && !(await cancel(old))) return;
      let failed = false;
      if (!remove && !item.done && !keep && minutes !== null) {
        await request(
          {
            action: "scheduleAgenda",
            email: saved.email,
            proof: saved.proof,
            at: new Date(alertTime(item.starts, minutes)).toISOString(),
            starts: item.starts,
            title: item.title,
            kind: item.kind,
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            requestId: crypto.randomUUID(),
          },
          async ({ receipt }) => {
            if (receipt) next.alert = { email: saved.email, minutes, receipt };
          },
        );
        failed = !next.alert;
      }
      const updated = events.filter((e) => e.id !== item.id);
      if (!remove) updated.push(next);
      if (!(await store.setMany(new Map([[key, JSON.stringify(updated)]])))) {
        if (next.alert && !keep) await cancel(next.alert);
        report("Não foi possível salvar. Confira a agenda antes de tentar novamente.");
        return;
      }
      if (draft) {
        focus(new Date(next.starts));
        choose(next.done ? "done" : "pending");
        edit(null);
      }
      tick(new Date());
      if (!failed) report(remove ? "Evento excluído." : next.alert ? "Evento salvo com aviso por e-mail." : "Evento salvo.");
      else flag(true);
    } finally {
      lock(false);
    }
  }
  const disabled = busy || saving;
  return (
    <>
      <div className="banner">
        <Landscape />
        <small>
          <CalendarDays />
          {fmt(now, { dateStyle: "full" })}
        </small>
        <Greeting />
        <h1>{t("Agenda")}</h1>
        <p>{t("Organize seus compromissos e receba lembretes por e-mail. Alterne entre dia, semana e mês para planejar sua rotina ou reagendar um evento.")}</p>
      </div>
      <div className="tools vd-between">
        <h2>{t("Calendário")}</h2>
        <button type="button" className="new" disabled={disabled || !!draft} onClick={start}>
          <Plus />
          {t("Novo evento")}
        </button>
      </div>
      <div className="ax-line" style={{ marginBottom: 16 }}>
        <button
          type="button"
          disabled={disabled || !!draft}
          aria-pressed={!!day && !weekly}
          onClick={() => {
            weekView(false);
            pick(anchor);
          }}
        >
          Dia
        </button>
        <button
          type="button"
          disabled={disabled || !!draft}
          aria-pressed={weekly}
          onClick={() => {
            weekView(true);
            pick(anchor);
          }}
        >
          Semana
        </button>
        <button
          type="button"
          disabled={disabled || !!draft}
          aria-pressed={!weekly && !day}
          onClick={() => {
            weekView(false);
            pick("");
          }}
        >
          Mês
        </button>
        {weekly && (
          <small>
            {dateLabel(week.start, profile.date)} a {dateLabel(week.end, profile.date)}
          </small>
        )}
      </div>
      <div className="ax-agenda">
        <section className="ag-calendar">
          <div className="vd-between">
            <h2>{fmt(month, { month: "long", year: "numeric" })}</h2>
            <div className="ag-actions">
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={
                    weekly
                      ? n < 0
                        ? "Semana anterior"
                        : "Próxima semana"
                      : day
                        ? n < 0
                          ? "Dia anterior"
                          : "Próximo dia"
                        : t(n < 0 ? "Mês anterior" : "Próximo mês")
                  }
                  disabled={!!draft || disabled}
                  onClick={() => {
                    if (weekly || day) {
                      const next = new Date(`${anchor}T12:00`);
                      next.setDate(next.getDate() + n * (weekly ? 7 : 1));
                      return focus(next);
                    }
                    show(new Date(month.getFullYear(), month.getMonth() + n, 1));
                    pick("");
                  }}
                >
                  {n < 0 ? <ChevronLeft /> : <ChevronRight />}
                </button>
              ))}
            </div>
          </div>
          <div className="ag-days">
            {days.slice(0, 7).map((d) => (
              <small key={d.getDay()}>{fmt(d, { weekday: "short" }).replace(".", "")}</small>
            ))}
            {days.map((d) => {
              const date = dayKey(d);
              const list = groups.get(date);
              return (
                <button
                  key={date}
                  type="button"
                  disabled={!!draft || disabled}
                  data-out={month.getMonth() !== d.getMonth()}
                  aria-current={date === today ? "date" : undefined}
                  aria-pressed={weekly ? date >= week.start && date <= week.end : date === day}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes("application/x-axion-event")) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("application/x-axion-event");
                    const item = events.find((v) => v.id === id);
                    if (!item || disabled || draft) return;
                    const moved = new Date(item.starts);
                    if (dayKey(moved) === date) return;
                    moved.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
                    edit({ ...item, starts: moved.toISOString() });
                  }}
                  aria-label={`${fmt(d, { dateStyle: "full" })} · ${list?.length ?? 0}`}
                  onClick={() => (date === day && !weekly ? pick("") : focus(d))}
                >
                  {d.getDate()}
                  <span>
                    {list?.slice(0, 3).map((e) => (
                      <i key={e.id} data-kind={e.kind} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="vd-between">
            <button type="button" disabled={!!draft || disabled} onClick={() => focus(new Date())}>
              {t("Hoje")}
            </button>
            <button
              type="button"
              disabled={!!draft || disabled}
              onClick={() => {
                weekView(false);
                pick("");
              }}
            >
              {t("Ver mês inteiro")}
            </button>
          </div>
        </section>
        <section className="ag-events">
          {draft ? (
            <Editor
              initial={draft}
              email={saved.email}
              disabled={disabled}
              preview={preview}
              close={() => {
                edit(null);
                flag(false);
                report("");
              }}
              save={change}
            />
          ) : (
            <>
              <div className="vd-between">
                <h2>
                  {weekly ? "Eventos da semana" : day ? fmt(new Date(`${day}T12:00`), { day: "numeric", month: "long" }) : t("Eventos do mês")}{" "}
                  <small>({count})</small>
                </h2>
                <select aria-label={t("Status")} value={filter} onChange={(e) => choose(e.target.value)}>
                  <option value="pending">{t("Pendentes")}</option>
                  <option value="done">{t("Concluídos")}</option>
                  <option value="all">{t("Todos")}</option>
                </select>
              </div>
              {!!count && <small>Arraste para outro dia e confirme ou use o lápis para editar a data.</small>}
              {!count && (
                <div className="ag-empty">
                  <CalendarDays />
                  <p>{t("Nenhum evento neste período.")}</p>
                </div>
              )}
              {visible.map(([date, list]) => (
                <div key={date}>
                  <h3>
                    {fmt(new Date(`${date}T12:00`), { weekday: "long" })} · {dateLabel(date, profile.date)}
                  </h3>
                  {list.map((e) => (
                    <article
                      key={e.id}
                      draggable={!disabled}
                      onDragStart={(ev) => {
                        ev.dataTransfer.setData("application/x-axion-event", e.id);
                        ev.dataTransfer.effectAllowed = "move";
                      }}
                      data-done={e.done}
                    >
                      <button
                        disabled={disabled}
                        type="button"
                        aria-label={`${t(e.done ? "Reabrir" : "Concluir")} ${e.title}`}
                        onClick={() => change({ ...e, done: !e.done }, null)}
                      >
                        {e.done ? <CheckCircle2 /> : <Circle />}
                      </button>
                      <div className="ag-info">
                        <small data-kind={e.kind}>
                          {e.kind === "meeting" ? <Users /> : <Bell />}
                          {t(e.kind === "meeting" ? "Compromisso" : "Lembrete")} · {time(new Date(e.starts))}
                          {!e.done && Date.parse(e.starts) < now.getTime() && <b>{t("Atrasado")}</b>}
                        </small>
                        <strong>{e.title}</strong>
                        {e.notes && <p>{e.notes}</p>}
                        {e.alert && alertTime(e.starts, e.alert.minutes) > now.getTime() && (
                          <small>
                            <Mail />
                            {stamp(new Date(alertTime(e.starts, e.alert.minutes)))}
                          </small>
                        )}
                      </div>
                      <div className="ag-actions">
                        <button
                          disabled={disabled}
                          type="button"
                          aria-label={`${t("Editar")} ${e.title}`}
                          onClick={() => {
                            flag(false);
                            report("");
                            edit(e);
                          }}
                        >
                          <Pencil />
                        </button>
                        <ConfirmAction
                          label={`${t("Excluir")} ${e.title}`}
                          title={t("Excluir evento?")}
                          item={e.title}
                          message={t("O aviso pendente também será cancelado.")}
                          onConfirm={() => void change(e, null, true)}
                        >
                          <Trash2 />
                        </ConfirmAction>
                      </div>
                    </article>
                  ))}
                </div>
              ))}
            </>
          )}
          <div className="ag-feedback">
            {withoutAlert && <p role="alert">{t("Evento salvo sem aviso.")}</p>}
            {feedback}
          </div>
        </section>
      </div>
    </>
  );
}
