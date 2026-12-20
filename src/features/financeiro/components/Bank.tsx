import { useState } from "react";
import { useLanguage } from "@/i18n/language";

const brands: [RegExp, string][] = [
  [/\bmercado ?pago\b/, "#ffdc48"],
  [/\binter\b/, "#ff9a45"],
  [/\b(nubank|nu bank|nu)\b/, "#c58aff"],
  [/\b(itau)\b/, "#ffad60"],
  [/\b(bradesco|santander|banco do nordeste)\b/, "#ff7581"],
  [/\b(bb|banco do brasil|pagbank|pagseguro)\b/, "#ffe45a"],
  [/\b(caixa|cef|neon|paypal|btg)\b/, "#65beff"],
  [/\b(picpay|original|sicredi|sicoob|next|stone)\b/, "#58e4a7"],
  [/\b(c6|xp|carteira|sem conta)\b/, "#c0c9d8"],
  [/\b(will bank)\b/, "#f9d553"],
];
export function bankColor(name: string) {
  if (!name) return "#54e2ac";
  const key = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[-_.\s]+/g, " ");
  const match = brands.find(([pattern]) => pattern.test(key));
  if (match) return match[1];
  const hash = Array.from(key).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 0);
  return `hsl(${hash} 78% 74%)`;
}
function bankInk(name: string) {
  const color = bankColor(name);
  return `light-dark(color-mix(in srgb, ${color} 46%, #10191e), ${color})`;
}

export function Bank({ name = "Sem conta" }: { name?: string }) {
  return (
    <span className="bank-tag" style={{ color: bankInk(name) }}>
      {name}
    </span>
  );
}
export function AccountSelect({ id, value = "", accounts, filter }: { id: string; value?: string; accounts: string[]; filter?: (v: string) => void }) {
  const { t: tr } = useLanguage();

  const [selection, set] = useState(value);
  const current = filter ? value : selection;
  return (
    <span className="bank-choice" style={{ color: bankInk(current || "Sem conta") }}>
      <select id={id} name={filter ? undefined : "account"} value={current} onChange={(e) => (filter || set)(e.target.value)}>
        <option value="">{filter ? tr("Todas as contas") : tr("Sem conta")}</option>
        {(filter ? [...accounts, "Sem conta"] : accounts).map((a) => (
          <option value={a} style={{ color: bankInk(a) }} key={a}>
            {a}
          </option>
        ))}
      </select>
    </span>
  );
}
