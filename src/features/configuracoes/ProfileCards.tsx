import { CalendarDays, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { avatars, currencies, focuses, mascots, type Profile, tones } from "./profile";
import { Avatar } from "./useProfile";

export type Props = { p: Profile; edit: (change: Partial<Profile>) => void };
export function IdentityCards({ p, edit }: Props) {
  const [error, warn] = useState(false);
  const serial = useRef(0);
  async function upload(file: File) {
    const ticket = ++serial.current;
    try {
      if (file.size > 5242880 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw Error();
      const bitmap = await createImageBitmap(file);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 144;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw Error();
        const size = Math.min(bitmap.width, bitmap.height);
        ctx.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 144, 144);
        if (ticket === serial.current) {
          edit({ photo: canvas.toDataURL("image/jpeg", 0.82) });
          warn(false);
        }
      } finally {
        bitmap.close();
      }
    } catch {
      if (ticket === serial.current) warn(true);
    }
  }
  return (
    <>
      <section>
        <h3>
          <UserRound />
          Meu perfil
        </h3>
        <div className="ax-person">
          <Avatar value={p} />
          <label>
            Nome de exibição
            <input value={p.displayName} placeholder="Como quer ser chamado?" maxLength={48} onChange={(e) => edit({ displayName: e.target.value })} />
          </label>
        </div>
        <label>
          Foto · JPG, PNG ou WebP até 5 MB
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
              e.target.value = "";
            }}
          />
        </label>
        {error && <small role="alert">Não foi possível abrir a foto. Confira o tamanho e o formato.</small>}
        <fieldset>
          <legend>Ou escolha um avatar para as saudações</legend>
          <div className="ax-avatars">
            {avatars.map((avatar) => (
              <button
                type="button"
                key={avatar}
                aria-pressed={!p.photo && p.avatar === avatar}
                onClick={() => {
                  serial.current++;
                  edit({ avatar, photo: "" });
                  warn(false);
                }}
              >
                {avatar}
              </button>
            ))}
          </div>
        </fieldset>
      </section>
      <section>
        <h3>
          <CalendarDays />
          Finanças e agenda
        </h3>
        <label>
          Moeda principal dos novos lançamentos
          <select value={p.currency} onChange={(e) => edit({ currency: e.target.value as Profile["currency"] })}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <small>Saldos em BRL. Para compras internacionais, informe a cotação da operação.</small>
        <div className="ax-choices">
          <label>
            Data
            <select value={p.date} onChange={(e) => edit({ date: e.target.value as Profile["date"] })}>
              {["DD/MM/AAAA", "MM/DD/AAAA", "AAAA-MM-DD"].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            Hora
            <select value={p.clock} onChange={(e) => edit({ clock: e.target.value as Profile["clock"] })}>
              <option>24h</option>
              <option>12h</option>
            </select>
          </label>
        </div>
        <label>
          Início da semana
          <select value={p.week} onChange={(e) => edit({ week: e.target.value === "1" ? 1 : 0 })}>
            <option value="0">Domingo</option>
            <option value="1">Segunda-feira</option>
          </select>
        </label>
      </section>
    </>
  );
}
export function BotCard({ p, edit }: Props) {
  return (
    <section className="ax-assistant">
      <h3>{p.mascot} Assistente de IA</h3>
      <label>
        Nome do chat
        <input maxLength={24} value={p.name} placeholder="Escolha um nome" onChange={(e) => edit({ name: e.target.value })} />
      </label>
      <fieldset>
        <legend>Mascote do chat</legend>
        <div>
          {mascots.map((m) => (
            <button type="button" key={m} aria-pressed={m === p.mascot} onClick={() => edit({ mascot: m })}>
              {m}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        Estilo de resposta
        <select value={p.tone} onChange={(e) => edit({ tone: e.target.value as Profile["tone"] })}>
          {Object.entries(tones).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label>
        Foco do momento
        <select value={p.focus} onChange={(e) => edit({ focus: e.target.value as Profile["focus"] })}>
          {Object.entries(focuses).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      {p.focus === "custom" && (
        <label style={{ gridColumn: "1/-1" }}>
          Meu foco
          <input value={p.custom} maxLength={100} placeholder="Ex.: guardar para uma viagem" onChange={(e) => edit({ custom: e.target.value })} />
        </label>
      )}
      <small>O foco personalizado fica no Axion. O Groq recebe apenas o estilo e a opção de foco selecionada.</small>
    </section>
  );
}
export function Alerts({ p, edit }: Props) {
  const labels = { bills: "Contas e faturas · agendamento manual", goals: "Metas próximas do limite", tasks: "Tarefas atrasadas", weekly: "Resumo semanal" };
  return (
    <>
      {Object.entries(labels).map(([key, label]) => (
        <label className="ax-toggle" key={key}>
          <input
            type="checkbox"
            checked={p.alerts[key as keyof Profile["alerts"]]}
            onChange={(e) => edit({ alerts: { ...p.alerts, [key]: e.target.checked } })}
          />
          {label}
        </label>
      ))}
      <small>
        Metas a partir de 90%, atrasos e movimentações da semana anterior são agrupados em até um e-mail por semana, ao abrir o painel. A semana de envio começa
        na segunda-feira. Desativar contas mantém os avisos já programados.
      </small>
    </>
  );
}
