export type Format = "bold" | "italic" | "heading" | "subheading" | "bullet" | "check";
const prefix = /^(#{1,2} |[-•] |\[[ xX]\] )/;
export function formatNote(value: string, start: number, end: number, action: Format) {
  const replace = (a: number, b: number, text: string, left = a, right = a + text.length) => ({
    value: value.slice(0, a) + text + value.slice(b),
    start: left,
    end: right,
  });
  if (action === "bold" || action === "italic") {
    const mark = action === "bold" ? "**" : "_";
    const size = mark.length;
    const selected = value.slice(start, end);
    if (start >= size && value.slice(start - size, start) === mark && value.slice(end, end + size) === mark) return replace(start - size, end + size, selected);
    const lines = selected.split("\n").map((line, index) => {
      const head = index === 0 && start > 0 && value[start - 1] !== "\n" ? "" : (line.match(prefix)?.[0] ?? "");
      return { head, content: line.slice(head.length) };
    });
    const remove = !!selected && lines.every(({ content }) => !content || (content.startsWith(mark) && content.endsWith(mark) && content.length >= 2 * size));
    const text = lines.map(({ head, content }) => head + (!content && selected ? "" : remove ? content.slice(size, -size) : mark + content + mark)).join("\n");
    const margin = lines.length === 1 && !remove ? size : 0;
    return replace(start, end, text, start + margin + (lines.length === 1 ? lines[0].head.length : 0), start + text.length - margin);
  }
  const a = start === 0 ? 0 : value.lastIndexOf("\n", start - 1) + 1;
  const pos = value.indexOf("\n", end > start && value[end - 1] === "\n" ? end - 1 : end);
  const b = pos < 0 ? value.length : pos;
  const lines = value.slice(a, b).split("\n");
  const marker = { heading: "# ", subheading: "## ", bullet: "• ", check: "[ ] " }[action];
  const remove = lines.every((line) => line.startsWith(marker) || (action === "check" && /^\[x\] /i.test(line)));
  const text = lines.map((line) => (!line && lines.length > 1 ? "" : (remove ? "" : marker) + line.replace(prefix, ""))).join("\n");
  return replace(a, b, text, start === end ? a + text.length : a);
}
export function nextLine(value: string, caret: number) {
  const start = value.lastIndexOf("\n", caret - 1) + 1;
  const line = value.slice(start, caret);
  const mark = line.match(/^(• |\[[ xX]\] )/)?.[0];
  if (!mark) return;
  const addition = mark === "• " ? mark : "[ ] ";
  if (line === mark && (!value[caret] || value[caret] === "\n")) return { value: value.slice(0, start) + value.slice(caret), start, end: start };
  const end = caret + 1 + addition.length;
  return { value: value.slice(0, caret) + "\n" + addition + value.slice(caret), start: end, end };
}
export function parts(text: string) {
  return text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((segment, index) => {
    if (index % 2 === 0) return { text: segment, bold: false, italic: false };
    const bold = segment.startsWith("**");
    const inner = bold ? segment.slice(2, -2) : segment.slice(1, -1);
    const both = bold ? /^_.+_$/.test(inner) : /^\*\*.+\*\*$/.test(inner);
    return { text: both ? (bold ? inner.slice(1, -1) : inner.slice(2, -2)) : inner, bold: bold || both, italic: !bold || both };
  });
}
