import { z } from "zod";

export const profileKey = "ax-profile";
export const avatars = ["👤", "🧑‍💻", "👩‍💻", "🧑‍🚀", "🐯", "🐨", "🌻", "⛰️"] as const;
export const mascots = ["🦉", "🐴", "🦄", "🦊", "🐼", "🐱", "🐶", "🐧"] as const;
export const currencies = ["BRL", "USD", "EUR", "GBP", "CAD", "ARS"] as const;
export const tones = { direct: "Direto e objetivo", analytical: "Detalhado e analítico", coach: "Motivacional" };
export const focuses = {
  general: "Sem foco específico",
  debt: "Quitar dívidas",
  reserve: "Criar reserva de emergência",
  routine: "Organizar a rotina",
  custom: "Personalizado",
};
export const behavior = z.object({
  tone: z.enum(["direct", "analytical", "coach"]).default("direct"),
  focus: z.enum(["general", "debt", "reserve", "routine", "custom"]).default("general"),
});
export const schema = behavior
  .extend({
    displayName: z.string().trim().max(48).default(""),
    avatar: z.enum([...avatars, ""]).default("👤"),
    photo: z
      .string()
      .max(64000)
      .regex(/^(?:data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*)?$/)
      .default(""),
    name: z.string().trim().max(24).default(""),
    mascot: z.union([z.enum([...mascots, ""]), z.string().max(255).regex(/^[\p{L}\p{N} _().-]+\.(png|webp|jpe?g)$/iu)]).default(""),
    custom: z.string().trim().max(100).default(""),
    currency: z.enum(currencies).default("BRL"),
    date: z.enum(["DD/MM/AAAA", "MM/DD/AAAA", "AAAA-MM-DD"]).default("DD/MM/AAAA"),
    clock: z.enum(["24h", "12h"]).default("24h"),
    week: z.union([z.literal(0), z.literal(1)]).default(0),
    alerts: z
      .object({ bills: z.boolean().default(true), goals: z.boolean().default(false), tasks: z.boolean().default(false), weekly: z.boolean().default(false) })
      .prefault({}),
  })
  .refine((v) => v.focus !== "custom" || !!v.custom);
export type Profile = z.output<typeof schema>;
export function restoreProfile(data: unknown) {
  const backup = z.object({ version: z.union([z.literal(1), z.literal(2)]), records: z.object({ [profileKey]: z.unknown().optional() }) }).parse(data);
  const item = backup.records[profileKey];
  if (item === undefined) return null;
  if (!item || typeof item !== "object" || !Object.keys(item).some((k) => Object.hasOwn(schema.shape, k))) throw Error();
  return schema.parse(item);
}
export function dateLabel(iso: string, format: Profile["date"]) {
  const [y, m, d] = iso.split("-");
  return format === "AAAA-MM-DD" ? iso : (format === "DD/MM/AAAA" ? [d, m, y] : [m, d, y]).join("/");
}
export function convert(cents: number, rate: string) {
  const normalized = rate.trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,6})?$/.test(normalized) || !Number.isSafeInteger(cents) || cents <= 0) return 0;
  const [whole, fraction = ""] = normalized.split(".");
  const scaled = BigInt(whole + fraction.padEnd(6, "0"));
  const result = Number((BigInt(cents) * scaled + BigInt(500000)) / BigInt(1000000));
  return result <= 99999999999 ? result : 0;
}
