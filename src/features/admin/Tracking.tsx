"use client";
import { Analytics } from "@vercel/analytics/react";
import { doc, increment, serverTimestamp, setDoc } from "firebase/firestore";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAssistant } from "@/features/assistente/Steve";
import { apiFetch, firebaseClient } from "@/lib/firebase/client";
import { day, pages } from "./usage";
import "./admin.css";

export async function authorized(uid: string) {
  const user = firebaseClient().auth.currentUser;
  if (!user || uid !== user.uid || !user.emailVerified) return false;
  const result = await apiFetch("/api/admin", { cache: "no-store", headers: { Authorization: "Bearer " + (await user.getIdToken()) } });
  return result.ok && (await result.json()).uid === uid && firebaseClient().auth.currentUser?.uid === uid;
}
export function AdminLink({ close }: { close: () => void }) {
  const { uid } = useAssistant();
  const [allowed, set] = useState(false);
  useEffect(() => {
    let active = true;
    authorized(uid)
      .then((ok) => {
        if (active) set(ok);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [uid]);
  return allowed ? (
    <Link className="ax-settings" href="/admin" prefetch={false} onClick={close}>
      <ShieldCheck />
      Administração
    </Link>
  ) : null;
}

const measurementId = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID;
let analytics: Promise<import("firebase/analytics").Analytics> | undefined;
async function recordPage(path: string) {
  if (!measurementId) return;
  const sdk = await import("firebase/analytics");
  if (!(await sdk.isSupported())) return;
  const app = firebaseClient().auth.app;
  analytics ??= Promise.resolve(
    sdk.initializeAnalytics(app, {
      config: {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: location.origin + path,
        page_referrer: location.origin,
      },
    }),
  );
  sdk.logEvent(await analytics, "page_view", { page_location: location.origin + path, page_title: path.slice(1), page_referrer: location.origin });
}
export function Tracking({ path }: { path: string }) {
  const { uid } = useAssistant();
  const key = "ax-usage-v1:" + uid;
  const [choice, set] = useState<string | null>(null);
  const session = useRef(false);
  const lastMinute = useRef(0);
  const slug = pages.find((item) => "/" + item === path);
  useEffect(() => {
    try {
      set(localStorage.getItem(key) || "ask");
    } catch {
      set("off");
    }
  }, [key]);
  function choose(next: string) {
    try {
      localStorage.setItem(key, next);
    } catch {}
    set(next);
    if (choice === "on" && next !== "on") {
      if (measurementId) Object.assign(window, { ["ga-disable-" + measurementId]: true });
      location.reload();
    }
  }
  useEffect(() => {
    if (choice !== "on" || !slug) return;
    const { auth, db } = firebaseClient();
    let stopped = false;
    let viewed = false;
    let lastAction = Date.now();
    function active() {
      lastAction = Date.now();
    }
    function ping() {
      if (stopped || auth.currentUser?.uid !== uid || document.hidden || Date.now() - lastAction > 300000) return;
      if (!lastMinute.current || Date.now() - lastMinute.current > 300000) lastMinute.current = Date.now();
      let minutes = 0;
      if (Date.now() - lastMinute.current >= 60000) {
        minutes = 1;
        lastMinute.current = Date.now();
      } else minutes = 0;
      if (viewed && !minutes) return;
      const date = day(Date.now());
      const views = viewed ? {} : { [slug as string]: increment(1) };
      const data = {
        uid,
        date,
        last: serverTimestamp(),
        minutes: increment(minutes),
        sessions: increment(session.current ? 0 : 1),
        ...(viewed ? {} : { views }),
      };
      session.current = true;
      viewed = true;
      void setDoc(doc(db, "usageDays", uid + "_" + date), data, { merge: true }).catch(() => {
        stopped = true;
      });
    }
    const first = setTimeout(() => {
      if (!document.hidden) void recordPage(path).catch(() => {});
      ping();
    }, 100);
    const timer = setInterval(() => {
      if (!document.hidden && Date.now() - lastMinute.current >= 60000) ping();
    }, 15000);
    for (const event of ["pointerdown", "keydown", "scroll", "focus"]) window.addEventListener(event, active, true);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      for (const event of ["pointerdown", "keydown", "scroll", "focus"]) window.removeEventListener(event, active, true);
    };
  }, [choice, slug, uid, path]);
  if (!slug || !choice) return null;
  return (
    <>
      {choice === "on" && (
        <Analytics
          path={path}
          route={path}
          beforeSend={(event) => {
            const url = new URL(event.url, location.origin);
            if (!pages.some((p) => "/" + p === url.pathname)) return null;
            return { ...event, url: url.origin + url.pathname };
          }}
        />
      )}
      {(choice === "ask" || path === "/configuracoes") && (
        <section className="ax-consent">
          <div>
            <b>Estatísticas de uso</b>
            <p>
              Permite registrar páginas, horários e tempo de uso no Firebase, vinculados ao identificador da conta, e medir visitas com a Vercel e o Google
              Analytics para Firebase, quando ativado. Sem valores, textos ou pesquisas. Você pode mudar a escolha em Configurações.
            </p>
          </div>
          <div>
            <button type="button" aria-pressed={choice === "off"} onClick={() => choose("off")}>
              Não permitir
            </button>
            <button type="button" aria-pressed={choice === "on"} onClick={() => choose("on")}>
              Permitir
            </button>
          </div>
        </section>
      )}
    </>
  );
}
