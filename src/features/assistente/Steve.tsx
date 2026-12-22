import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { mascots } from "../configuracoes/profile";
import { applyAppearance } from "../configuracoes/wallpaper";
import s from "./Chat.module.css";

const initial: { name: string; mascot: string } = { name: "", mascot: "" };
const Identity = createContext({ profile: initial, uid: "" });
export const useAssistant = () => useContext(Identity);

export function AssistantProvider({ uid, children }: { uid: string; children: ReactNode }) {
  useLayoutEffect(() => applyAppearance(uid), [uid]);
  const key = `ax-chat:${uid}`;

  const [profile] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      return {
        name: typeof saved?.name === "string" && saved.name.trim() ? saved.name.trim().slice(0, 24) : initial.name,
        mascot: mascots.find((m) => m === saved?.mascot) ?? initial.mascot,
      };
    } catch {
      return initial;
    }
  });
  return <Identity.Provider value={{ profile, uid }}>{children}</Identity.Provider>;
}

export function SteveReply({ text }: { text: string }) {
  const [length, reveal] = useState(0);
  const cursor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const chars =
      typeof Intl.Segmenter === "function" ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (x) => x.index) : [];
    const start = performance.now();
    const duration = Math.min(4200, chars.length * 19);
    let frame = 0;
    function tick() {
      const progress = (performance.now() - start) / duration;
      const next = motion.matches || progress >= 1 ? text.length : (chars[Math.ceil(chars.length * progress)] ?? text.length);
      const log = cursor.current?.closest('[role="log"]');
      if (log && log.scrollHeight - log.scrollTop - log.clientHeight < 42) log.scrollTop = log.scrollHeight;
      reveal(next);
      if (next < text.length) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text]);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={cursor} aria-hidden="true" className={length < text.length ? s.typing : undefined}>
        {text.slice(0, length)}
      </span>
    </>
  );
}
