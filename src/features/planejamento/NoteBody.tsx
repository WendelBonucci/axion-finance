import { parts } from "./noteFormat";
export function NoteBody({ body, formatted, change }: { body: string; formatted?: boolean; change?: (i: number) => void }) {
  const lines = body.split("\n");
  function inline(text: string) {
    if (!formatted) return text;
    let offset = 0;
    return parts(text).map(({ text, bold, italic }) => {
      const key = offset;
      offset += text.length + 1;
      if (bold) return <strong key={key}>{italic ? <em>{text}</em> : text}</strong>;
      return italic ? <em key={key}>{text}</em> : text;
    });
  }
  return (
    <div className="note-body">
      {lines.map((line, i) => {
        const key = i + "-" + line;
        if (/^\[[ x]\] /i.test(line))
          return (
            <label key={key}>
              <input type="checkbox" disabled={!change} checked={line[1] !== " "} onChange={() => change?.(i)} />
              <span>{inline(line.slice(4))}</span>
            </label>
          );
        if (formatted && line.startsWith("# ")) return <h3 key={key}>{inline(line.slice(2))}</h3>;
        if (formatted && line.startsWith("## ")) return <h4 key={key}>{inline(line.slice(3))}</h4>;
        if (line.startsWith("• "))
          return (
            <div className="note-point" key={key}>
              {inline(line.slice(2))}
            </div>
          );
        return <div key={key}>{inline(line || " ")}</div>;
      })}
    </div>
  );
}
