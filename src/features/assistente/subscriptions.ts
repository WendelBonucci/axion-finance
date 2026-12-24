import { billingDate, subscription } from "../planejamento/model";

const months = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[?!. ,]+/g, " ")
    .trim();
const topic = /\b(assinaturas?|servicos (ativos|recorrentes|cadastrados))\b/;
const count = /\b(quantas|quantos|quantidade|numero de)\b/;
const price = /\b(quanto|valor|custo|custam|gasto|gastarei|gastaria|vou gastar|vou pagar|total em reais)\b/;
const list = /\b(quais|liste|listar|mostre|mostrar|ver|nomes|lista|me mostra)\b/;
const nextYear = /proximo ano|ano (que vem|seguinte)|ano q vem/;
const nextMonth = /proximo mes|mes (que vem|seguinte)/;

export function subscriptionReply(message: string, previous: string, read: () => unknown, today: Date) {
  const q = normalize(message);
  const prior = normalize(previous);
  const follow =
    !topic.test(q) &&
    topic.test(prior) &&
    /^(e )?((para |pro |em |no |na |o )?(proximo (ano|mes)|ano que vem|mes que vem|20\d\d)|quais( sao elas| sao)?|quanto (custa|custam|vou pagar|vou gastar|da|fica|isso da)|quantas( sao)?)$/.test(
      q,
    );
  if (!follow && !topic.test(q)) return null;
  const context = follow ? prior : q;
  if (
    /\b(como|onde|criar|editar|cancele|cancelar|registrar|adicione|excluir|paguei|gastei|pago ontem|pagas|pagamentos|transacoes|lancamentos|compras|recebi|suporte)\b/.test(
      q,
    )
  )
    return null;
  const periodOnly = follow && !list.test(q) && !price.test(q) && !count.test(q);
  const intent = periodOnly ? prior : q;
  const quantity = count.test(intent);
  const cost = price.test(intent);
  const names = list.test(intent);
  if (!quantity && !cost && !names && !/^(as )?(minhas )?assinaturas( ativas)?$/.test(q)) return null;
  if (
    /\b(inativas?|pausadas?|desativadas?|canceladas?|excluidas?|gratuitas?|pendentes?|mais caras?|mais baratas?|acima|abaixo|maior|menor|cartao|pix|banco|streaming|exceto|sem contar)\b/.test(
      context,
    )
  )
    return "Posso consultar as assinaturas ativas por mês, ano ou frequência. Esse filtro ainda não está disponível no chat.";
  if (
    /\b(passado|passada|anterior|tinha|tive|foram|canceladas|semana|ontem|amanha|dias|entre|ate|desde|trimestre|semestre|proximos|vencidas|atrasadas)\b/.test(
      q,
    ) ||
    (q.match(/\b20\d\d\b/g)?.length ?? 0) > 1
  )
    return "Consigo consultar os serviços ativos e projetar cobranças por mês ou ano. Qual período você quer conferir?";
  const period = follow && !periodOnly ? prior : q;
  const current = today.getFullYear();
  const explicit = period.match(/\b(20\d\d)\b/)?.[1];
  let year = explicit ? Number(explicit) : current + Number(nextYear.test(period));
  const selected = months.filter((m) => period.split(" ").includes(normalize(m)));
  if (selected.length > 1) return "Consigo conferir um mês de cada vez. Qual deles você prefere?";
  let month = selected.length ? months.indexOf(selected[0]) : -1;
  if (nextMonth.test(period)) {
    month = (today.getMonth() + 1) % 12;
    if (!month && !explicit) year = current + 1;
  } else if (/(este|esse|neste|nesse|deste|desse) mes|mes atual/.test(period)) month = today.getMonth();
  else if (month >= 0 && month < today.getMonth() && !explicit && !/\bano\b/.test(period)) year++;
  const dated = !!explicit || month >= 0 || nextYear.test(period) || /\b(este|esse|neste|nesse|deste|desse) ano|ano atual\b/.test(period);
  if (year < current || (year === current && month >= 0 && month < today.getMonth()))
    return "Só consigo projetar cobranças com as assinaturas atuais. Não tenho o histórico de assinaturas desse período.";
  const label = month < 0 ? String(year) : `${months[month]} de ${year}`;
  const annual = /\b(anuais|anual)\b/.test(context) && !/custo anual|valor anual/.test(context);
  const monthly = /\bmensais\b/.test(context);
  const all = subscription.array().parse(read());
  const named = all.filter((r) => ` ${context} `.includes(` ${normalize(r.name)} `));
  if (
    !named.length &&
    /\bassinaturas? (da|do|de) (?!20\d\d|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)/.test(context)
  )
    return "Não identifiquei o serviço. Qual é o nome que aparece em Assinaturas?";
  const plans = (named.length ? named : all).filter((r) => r.active && (!annual || r.cycle === 12) && (!monthly || r.cycle === 1));
  const range = month < 0 ? Array.from({ length: 12 }, (_, i) => i) : [month];
  const rows = plans
    .map((plan) => ({ plan, times: dated ? range.filter((i) => billingDate(plan, `${year}-${String(i + 1).padStart(2, "0")}`)).length : 12 / plan.cycle }))
    .filter((row) => row.times > 0);
  const n = rows.length;
  const suffix = dated ? ` com cobrança prevista para ${label}` : "";
  if (!n) return `Você não tem assinaturas${dated ? suffix : " ativas"}.`;
  const total = rows.reduce((sum, r) => sum + r.plan.cents * r.times, 0);
  const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const description = `${rows.map((r) => r.plan.name).join(", ")}.`;
  const result = [];
  if (quantity) result.push(`Você tem ${n}${n === 1 ? " assinatura" : " assinaturas"}${dated ? suffix : n === 1 ? " ativa" : " ativas"}.`);
  if (cost)
    result.push(
      dated && month < 0 && /por mes|mensal|em media/.test(intent)
        ? `A média mensal prevista para ${label} é de ${money(total / 12)}.`
        : dated
          ? `O custo previsto para ${label} é de ${money(total)}.`
          : /por ano|ao ano|anual/.test(intent)
            ? `O custo anual estimado é de ${money(total)}.`
            : `Em média, ${money(total / 12)} por mês.`,
    );
  if (names) result.push(description);
  return result.join(" ") || `Em média, ${money(total / 12)} por mês em assinaturas ativas. ${description}`;
}
