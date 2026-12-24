import { useRef, useState } from "react";
import { compressImage } from "@/lib/compressImage";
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
              const blob = await compressImage(file, 374970);
              const result = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = reject;
                reader.readAsDataURL(blob);
              });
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
