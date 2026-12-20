import { useId } from "react";
import { useLanguage } from "@/i18n/language";

const defaults = ["#9caebf", "#739acc", "#dcb875", "#41c987"];
const tau = Math.PI * 2;
function point(angle: number, depth = 0) {
  return [100 + 90 * Math.cos(angle), 68 + 58 * Math.sin(angle) + depth].join(" ");
}

export default function Pie3D({ counts, labels, colors = defaults, caption }: { counts: number[]; labels: string[]; colors?: string[]; caption?: string }) {
  const { t: tr } = useLanguage();

  const id = useId();
  const total = counts.reduce((sum, count) => sum + count, 0);
  let offset = 0;
  const slices = (total ? counts : [1])
    .map((count, i) => {
      const start = (tau * offset) / (total || 1);
      offset += count;
      const end = (tau * offset) / (total || 1);
      const mid = (start + end) / 2;
      const edge = Math.min(end, Math.PI);
      return {
        count,
        color: total ? colors[i % colors.length] : "var(--border)",
        label: total ? (caption ? labels[i] : `${labels[i]}: ${count}`) : "Sem tarefas",
        top: `${count === total ? "M" : "M100 68 L"}${point(start)} A90 58 0 0 1 ${point(mid)} A90 58 0 0 1 ${point(end)} Z`,
        side: start < edge ? `M${point(start)} A90 58 0 0 1 ${point(edge)} L${point(edge, 17)} A90 58 0 0 0 ${point(start, 17)} Z` : "",
      };
    })
    .filter((slice) => slice.count);

  return (
    <div className="task-pie">
      <svg viewBox="0 0 200 156" role="img" aria-label={slices.map((s) => s.label).join(", ")}>
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="white" stopOpacity=".24" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g style={{ filter: "brightness(.66)" }}>{slices.map((s) => s.side && <path key={s.label} fill={s.color} d={s.side} />)}</g>
        {slices.map((s) => (
          <path key={s.label} fill={s.color} d={s.top} stroke="var(--card)" strokeWidth="1.2">
            <title>{s.label}</title>
          </path>
        ))}
        <ellipse cx="100" cy="68" rx="89" ry="57" fill={`url(#${id})`} pointerEvents="none" />
      </svg>
      <small>{caption ?? `${total} ${total === 1 ? tr("tarefa") : tr("tarefas")}`}</small>
    </div>
  );
}
