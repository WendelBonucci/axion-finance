"use client";
import { useEffect, useRef, useState } from "react";
import { useProfile } from "../configuracoes/useProfile";
import { digest } from "./digest";
import { useEmail } from "./Email";

export default function WeeklyAlerts({ locked }: { locked: boolean }) {
  const {
    profile: { alerts },
  } = useProfile();
  const { saved, store, request, busy, feedback, report } = useEmail();
  const attempted = useRef("");
  const [pending, confirm] = useState("");
  const writing = useRef(false);
  useEffect(() => {
    if (!pending || locked || writing.current) return;
    writing.current = true;
    void store
      .setMany(new Map([["ax-last-digest", JSON.stringify(pending)]]))
      .then((ok) => {
        if (!ok) report("Resumo enviado. Não foi possível salvar a confirmação.");
      })
      .finally(() => {
        writing.current = false;
        confirm("");
      });
  }, [pending, locked, store, report]);
  useEffect(() => {
    if (locked || busy || !saved.email || !(alerts.tasks || alerts.goals || alerts.weekly)) return;
    function check() {
      if (document.visibilityState !== "visible") return;
      try {
        const summary = digest(store, alerts, new Date());
        if (!summary || attempted.current === summary.week) return;
        attempted.current = summary.week;
        void request({ ...saved, action: "digest", ...summary }, async () => {
          confirm(summary.week);
        });
      } catch {
        report("Não foi possível preparar o resumo semanal.");
      }
    }
    const timer = setTimeout(check, 1200);
    window.addEventListener("focus", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", check);
    };
  }, [alerts, locked, busy, saved, store, request, report]);
  return alerts.tasks || alerts.goals || alerts.weekly ? feedback : null;
}
