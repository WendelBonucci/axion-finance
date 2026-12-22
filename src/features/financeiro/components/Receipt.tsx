import { useRef, useState } from "react";
export default function Receipt({ value, change, busy }: { value: string; change: (s: string) => void; busy: (v: boolean) => void }) {
  const [error, report] = useState("");
  const token = useRef(0);
  return (
    <div>
      <label>
        Comprovante · JPG, PNG ou WebP até 5 MB
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            if (!file) return;
            e.currentTarget.value = "";
            const current = ++token.current;
            busy(true);
            report("");
            try {
              if (file.size > 5242880 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw Error();
              const img = await createImageBitmap(file);
              const canvas = document.createElement("canvas");
              const ratio = Math.min(1, 1600 / Math.max(img.width, img.height));
              canvas.width = Math.max(1, Math.round(img.width * ratio));
              canvas.height = Math.max(1, Math.round(img.height * ratio));
              const ctx = canvas.getContext("2d");
              if (!ctx) throw Error();
              ctx.fillStyle = "white";
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              img.close();
              const result = canvas.toDataURL("image/jpeg", 0.78);
              if (result.length > 500000) throw Error();
              if (current === token.current) change(result);
            } catch {
              if (current === token.current) report("Use uma imagem menor ou de menor resolução.");
            } finally {
              if (current === token.current) busy(false);
            }
          }}
        />
      </label>
      {value.startsWith("data:image/jpeg;base64,") && (
        <div className="ax-line">
          <a className="pos" href={value} download="comprovante.jpg">
            Baixar comprovante
          </a>
          <button
            type="button"
            onClick={() => {
              token.current++;
              busy(false);
              change("");
            }}
          >
            Remover
          </button>
        </div>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
