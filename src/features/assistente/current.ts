import { dayKey } from "../agenda/model";
import { accountLedger, totals } from "../financeiro/domain/ledger";
import { readLedger } from "../financeiro/domain/proposals";
import { badgesFor } from "../planejamento/badges";
import { netWorth, note, subscription, wealth } from "../planejamento/model";
import { supportRequest, verifiedReply } from "./steveGuide";

type Source = Parameters<typeof badgesFor>[0];
export function currentReply(message: string, language: string, store: Source, raw: string, locked: boolean, previous = "") {
  const q = message
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  if (supportRequest(message)) return verifiedReply("support", language);
  const t = (pt: string, en: string, es: string) => (language === "en" ? en : language === "es" ? es : pt);
  if (/^(paguei|recebi|registre|lance|gastei|adicione|quanto gastei|quanto paguei)\b/.test(q)) return null;
  const awards = /\b(conquistas?|achievements?|logros|medalhas)\b/.test(q);
  const follow = /^(e |mas |agora )?(nes[st]e |des[st]e |em |no |do )?(ano|mes|20\d\d)\b/.test(q) && /conquistas?|achievements?|logros/i.test(previous);
  if (awards || follow) {
    const period =
      follow ||
      /\b(ano|anual|mes|semana|hoje|ontem|periodo|year|month|week|filtro|filtrar|quando|20\d\d|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/.test(
        q,
      );
    if (!period && /^(como|onde|what is|how|where|o que)/.test(q)) return verifiedReply("achievements", language);
    try {
      if (locked) throw Error();
      const { entries, catalog } = readLedger(raw);
      const badges = badgesFor(store, { all: entries, catalog });
      const earned = badges.filter(([, , n, target]) => n >= target).map(([name]) => name);
      if (language === "pt-BR" && !period && /faltam|faltando|pendentes|restam/.test(q)) {
        const missing = badges.filter(([, , n, target]) => n < target);
        return missing.length
          ? missing.map(([name, hint, n, target]) => `${name} (${n}/${target}) — ${hint}.`).join(" ")
          : "Você já desbloqueou todas as conquistas.";
      }
      const summary = t(
        `Você tem ${earned.length} de ${badges.length} conquistas`,
        `You have ${earned.length} of ${badges.length} achievements`,
        `Tienes ${earned.length} de ${badges.length} logros`,
      );
      return (period ? verifiedReply("history", language) + " " : "") + summary + (earned.length ? " — " + earned.join(", ") : "") + ".";
    } catch {
      return t("Não consegui conferir suas conquistas agora.", "I couldn't check your achievements.", "No pude consultar tus logros.");
    }
  }
  if (language !== "pt-BR") return null;
  const money = (n: number) => (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  try {
    const records = (key: string) => JSON.parse(store.getItem(key) ?? "[]");
    if (/^(?:quais (?:sao )?|mostre |listar |ver )?(?:as )?minhas notas(?: fixadas)?[?!.]*$/.test(q)) {
      const list = note
        .array()
        .parse(records("ax-notes"))
        .filter((n) => !q.includes("fixadas") || n.pinned);
      return list.length
        ? `Encontrei ${list.length}. ${list
            .slice(0, 5)
            .map((n) => n.name)
            .join(" · ")}${list.length > 5 ? "…" : ""}`
        : "Não encontrei notas com esse filtro.";
    }
    if (/^(?:quais (?:sao )?|mostre |listar |ver |quanto custam )?(?:as )?minhas assinaturas(?: ativas)?[?!.]*$/.test(q)) {
      const active = subscription
        .array()
        .parse(records("ax-subscriptions"))
        .filter((r) => r.active);
      const annual = active.reduce((n, r) => n + (r.cents * 12) / r.cycle, 0);
      return active.length
        ? `Em média, ${money(Math.round(annual / 12))} por mês em assinaturas ativas. ${active.map((r) => r.name).join(", ")}.`
        : "Você não tem assinaturas ativas.";
    }
    if (/^(?:(?:qual|quanto) (?:e )?|mostre |ver )?(?:o )?meu patrimonio(?: liquido)?(?: hoje)?[?!.]*$/.test(q)) {
      if (locked) throw Error();
      const { entries, catalog } = readLedger(raw);
      const l = accountLedger(entries, catalog.openings ?? [], "");
      const today = dayKey(new Date());
      const balance = totals(
        l.entries.filter((e) => e.date <= today),
        null,
        l.offsets.filter((o) => o.date <= today),
      ).balance;
      return `Seu patrimônio líquido é de ${money(netWorth(wealth.array().parse(records("ax-wealth")), balance).net)}.`;
    }
  } catch {
    return "Não consegui consultar esses dados agora.";
  }
  return null;
}

export function rateRequest(message: string, previous: string) {
  const q = message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const graph =
    /grafico de evolucao em reais|grafico de cambio/.test(q) ||
    (/d[oó]lar|euro|usd|eur|câmbio/i.test(previous) && /^(e |nos |nos ultimos |ultimos )*\d+ dias?[?!.]*$/.test(q));
  const currency = /\b(dolar|euro|usd|eur)\b/.test(q);
  if ((!graph && !currency) || /\b(gastei|gasto|paguei|recebi|lance|registre|despesa|compras?|alertas?|converter|converta|saldo)\b/.test(q)) return null;
  if (!graph && !/cotacao|hoje|evolucao|grafico|quanto (esta|vale|ta)|variacao|^e (o )?(euro|dolar)|^(dolar|euro)[?!.]*$/.test(q)) return null;
  const pair = currency ? q : previous.toLowerCase();
  return { q, usd: /d[oó]lar|usd/.test(pair), eur: /euro|eur/.test(pair) };
}
export function rateReply(request: NonNullable<ReturnType<typeof rateRequest>>, data: unknown) {
  const { q, usd, eur } = request;
  const invalid = "Não consegui consultar a cotação agora. Tente novamente em instantes.";
  if (
    !Array.isArray(data) ||
    data.length < 2 ||
    data.some((r) => !r || !/^\d{4}-\d\d-\d\d$/.test(r.date) || ![r.USD, r.EUR].every((n) => Number.isFinite(n) && n > 0))
  )
    return invalid;
  const last = data.at(-1);
  const days = q.match(/(\d+) dias?\b/)?.[1];
  if (
    /ontem|semana|mes\b|ano\b|amanha|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|\d/.test(
      q.replace(/\d+ dias?\b/, ""),
    )
  )
    return "Consigo comparar a última referência com a anterior ou com um período em dias. Quer ver os últimos 30 dias?";
  const start = days ? Date.parse(last.date) - Number(days) * 86400000 : 0;
  if (days && (!Number(days) || start < Date.parse(data[0].date))) return "Esse intervalo não está disponível na série de câmbio.";
  const first = days ? data.find((r) => Date.parse(r.date) >= start) : data.at(-2);
  if (first === last) return "Só encontrei uma referência nesse intervalo. Preciso de duas para comparar.";
  const date = (d: string) => d.split("-").reverse().join("/");
  return (
    [usd || !eur ? "USD" : "", eur || !usd ? "EUR" : ""]
      .filter(Boolean)
      .map((code) => {
        const price = last[code].toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 4 });
        const delta = (last[code] / first[code] - 1).toLocaleString("pt-BR", { style: "percent", signDisplay: "exceptZero", minimumFractionDigits: 2 });
        return `${code === "USD" ? "Dólar" : "Euro"} a ${price} em ${date(last.date)} (${delta} em relação a ${date(first.date)}).`;
      })
      .join(" ") + " Referência diária do BCE."
  );
}
