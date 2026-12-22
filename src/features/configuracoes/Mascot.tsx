import { mascots } from "./profile";

export const images: string[] = JSON.parse(process.env.NEXT_PUBLIC_AX_MASCOTS || '["Coruja.webp","Fada.webp","Unicornio.webp","Samurai.webp","Bruxa.webp","Gato.webp","Gladiador.webp","Romano.webp","Capivara.webp"]');

export function mascotName(value: string) {
  if (images.includes(value)) return value.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ").replace("Unicornio", "Unicórnio");
  return mascots.find(m => m === value) || "💬";
}

export function Mascot({ value }: { value: string }) {
  return images.includes(value) ? (
    <img src={`/Avata/${encodeURIComponent(value)}`} alt="" width={48} height={48} style={{width:"100%",height:"100%",objectFit:"contain",borderRadius:"inherit"}} />
  ) : <>{mascotName(value)}</>;
}

export function MascotPicker({ value, choose }: { value: string; choose: (value: string) => void }) {
  return (
    <fieldset className="ax-mascots">
      <legend>Mascote do chat</legend>
      <div>
        {images.map(file => (
          <button type="button" key={file} title={mascotName(file)} aria-label={mascotName(file)} aria-pressed={file === value} onClick={() => choose(file)}>
            <Mascot value={file} />
          </button>
        ))}
      </div>
    </fieldset>
  );
}
