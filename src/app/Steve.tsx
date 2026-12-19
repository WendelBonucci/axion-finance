import { useEffect, useRef, useState } from "react";
import s from "./Chat.module.css";

export function Owl({ size = 30 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" fill="none">
      <path d="M4 4Q10 4 16 8Q22 4 28 4L26 11Q31 26 16 29Q1 26 6 11Z" fill="currentColor" />
      <g fill="#f0fff7">
        <circle cx="11" cy="15" r="5" />
        <circle cx="21" cy="15" r="5" />
      </g>
      <g fill="#11271f">
        <circle cx="12" cy="15" r="2.4" />
        <circle cx="20" cy="15" r="2.4" />
      </g>
      <path d="M13 20L16 24L19 20L16 18Z" fill="#ffbd59" />
    </svg>
  );
}

export function SteveReply({ text }: { text: string }) {
  const [length, reveal] = useState(0);
  const cursor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const chars = typeof Intl.Segmenter === "function" ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (x) => x.index) : [];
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
