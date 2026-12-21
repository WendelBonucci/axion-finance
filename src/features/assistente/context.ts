import { period } from "../financeiro/domain/ledger";
import type { Lookup } from "../financeiro/domain/lookup";
import { normalize, simpleLookup } from "../financeiro/domain/lookup";
import { indexOfMonth } from "../financeiro/domain/planning";
import { readLedger } from "../financeiro/domain/proposals";

export type Question = Omit<Lookup, "kind"> & {
  kind: Lookup["kind"] | "agenda" | "tasks" | "goals" | "cards" | "budget" | "ranking" | "compare" | "savings";
  status?: "open" | "done" | "all";
};
const months = "janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");
const detailWords =
  /\b(detalhes?|detalhad[ao]s?|detalhe|detalhar|liste|listar|lista|extrato|discrimine|quais|uma por uma|um por um|details?|list|detalles|desglose)\b/;
export function replyStyle(text: string, query: Question, previous?: Question): Question {
  const q = normalize(text);
  const amount = /\b(quanto|total|soma|valor total|how much|cuanto)\b/.test(q);
  const continuation = query.totalOnly !== false && /^e\s/.test(q) && previous?.kind === query.kind && previous.totalOnly;
  const totalOnly = !query.largest && !detailWords.test(q) && (amount || !!continuation);
  return { ...query, totalOnly };
}

const blank = { from: "", to: "", account: "", category: "", search: "", largest: false };
export function fullMonth(month: number) {
  return { from: `${period(month)}-01`, to: new Date(Date.UTC(Math.floor(month / 12), (month % 12) + 1, 0)).toISOString().slice(0, 10) };
}
function when(q: string, today: string) {
  const current = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  const named = months.findIndex((m) => q.split(" ").includes(m));
  if (named !== -1) return fullMonth(Number(q.match(/\b(?:19|2\d)\d{2}\b/)?.[0] ?? today.slice(0, 4)) * 12 + named);
  if (/\b(mes passado|mes anterior|ultimo mes)\b/.test(q)) return fullMonth(current - 1);
  if (/\b(proximo mes|mes que vem)\b/.test(q)) return fullMonth(current + 1);
  if (/\b(mes atual|este mes|esse mes|nesse mes|neste mes)\b/.test(q)) return fullMonth(current);
  if (q.includes("amanha")) {
    const date = new Date(Date.parse(today) + 86400000).toISOString().slice(0, 10);
    return { from: date, to: date };
  }
  const value = q.match(/\b(hoje|ontem|anteontem|\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d\d-\d\d)\b/)?.[0];
  const result = value && simpleLookup(`extrato ${value}`, today);
  return result ? { from: result.from, to: result.to } : undefined;
}
export function contextual(text: string, raw: string, previous?: Question, today = new Date().toLocaleDateString("sv-SE")): Question | null {
  const q = normalize(text)
    .replace(/[?!.]+$/, "")
    .replace(/\s+/g, " ");
  if (
    text.length > 200 ||
    /[\n;$]/.test(text) ||
    /^(como (?:usar|faco|criar|cadastrar|registrar|importar|funciona)|onde (fica|encontro))|\b(adicion\w*|cadast\w*|crie|marque|registre|lance|salve|exclua|anote|agende|importe|apague|altere|cancelar|paguei|comprei)\b/.test(
      q,
    )
  )
    return null;
  if (
    previous &&
    /^(?:e )?(?:por favor,? )?(?:me )?(?:(?:mostr[ae]|liste|ver|quero ver|quero|exiba) )?(?:(?:os|as) )?(?:detalhes|detalhe|detalhar|lista|extrato|quais foram|lancamentos|movimentacoes|corridas|transacoes)(?:,? por favor)?$/.test(
      q,
    )
  )
    return { ...previous, totalOnly: false };
  const follow = previous && /^e (?:em |n[oa] |d[oea] |para |com |as |os |por categoria|quanto |qual |a maior|o maior|mes |hoje|ontem|amanha|\d)/.test(q);
  let range = when(q, today);
  if (follow && previous.from && q.includes("mes anterior")) range = fullMonth(indexOfMonth(previous.from) - 1);
  const comparison = /\b(compare|comparar|comparacao|comparado|gastei mais|gastei menos)\b/.test(q) && /gasto|despesa|gastei/.test(q);
  if (comparison && /\b(com|que) (?:o |no )?mes (passado|anterior)\b/.test(q))
    range = when(q.replace(/mes (passado|anterior)/, ""), today) ?? when("este mes", today);

  const explicit = q.match(
    /\b(?:hoje|ontem|anteontem|amanha|\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d\d-\d\d|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/g,
  );
  if (comparison && explicit?.length === 2 && explicit.every((m) => months.includes(m)) && !/\d/.test(q)) {
    const newer = Math.max(...explicit.map((m) => months.indexOf(m)));
    if (newer - Math.min(...explicit.map((m) => months.indexOf(m))) !== 1) return null;
    range = fullMonth(Number(today.slice(0, 4)) * 12 + newer);
  } else if (
    (explicit?.length ?? 0) > 1 ||
    /\b(semana|ontem e|entre|ate|ultimos|ano passado|amanha e|trimestre|semestre|desde|media|menor)\b/.test(q) ||
    (!range && /\d/.test(q))
  )
    return null;
  const { catalog } = readLedger(raw);
  const match = (options: string[]) =>
    options
      .slice()
      .sort((a, b) => b.length - a.length)
      .find((v) => v && ` ${q} `.includes(` ${normalize(v)} `)) ?? "";
  const bank = match([...catalog.account, "Sem conta"]);
  const category = match(
    [...catalog.expense, ...catalog.income].filter(
      (c) => !["saida", "entrada", "saldo", "despesa", "receita"].includes(normalize(c)) || q.includes(`categoria ${normalize(c)}`),
    ),
  );
  let kind: Question["kind"] | undefined;
  if (/\b(orcamento|orcar|limites? de gastos|ainda posso gastar)\b/.test(q)) kind = "budget";
  else if (/\b(agenda|compromissos?|reunioes|reuniao|lembretes?|eventos?)\b/.test(q)) kind = "agenda";
  else if (/\b(tarefas?|atividades?)\b/.test(q)) kind = "tasks";
  else if (/\b(metas?|objetivos?)\b/.test(q)) kind = "goals";
  else if (/\b(cartoes|cartao|faturas?)\b/.test(q) && !range && !/\b(gastei|compras|despesas)\b/.test(q)) kind = "cards";
  else if (/\b(por categoria|onde (?:eu )?mais gastei|onde (?:eu )?gastei mais|categorias mais caras|mais gastei em que)\b/.test(q)) kind = "ranking";
  else if (comparison) kind = "compare";
  else if (/\b(economizei|sobrou|economia)\b/.test(q)) kind = "savings";
  else if (/\b(a pagar|a receber)\b/.test(q)) kind = q.includes("a receber") ? "receivable" : "payable";
  else if (/\bsaldo\b/.test(q)) kind = "balance";
  else if (/\b(gastei|gastos?|despesas?|saidas?)\b/.test(q)) kind = "expense";
  else if (/\b(receitas?|entradas?)\b/.test(q)) kind = "income";
  else if (/\b(extrato|lancamentos?|movimentacoes)\b/.test(q)) kind = "all";
  if (!kind && follow && previous.kind === "expense" && q.includes("por categoria")) kind = "ranking";
  if (!kind && follow && (range || category || bank || /concluid|pendente|maior/.test(q))) kind = previous.kind;
  if (!kind) return null;
  if (/^como (crio|defino|adiciono|registro|importo|configuro|uso|posso|fazer)/.test(q)) return null;
  if (kind === "ranking" && /receitas|entradas|recebi/.test(q)) return null;
  if (kind === "compare" && range && range.from === range.to) return null;
  if (kind === "agenda" && /\b(reunioes|reuniao)\b/.test(q) && /\b(com|de|do|da) /.test(q)) return null;
  if (kind === "balance" && /projetado|futuro/.test(q)) return null;
  if (/\b(vencid\w*|atrasad\w*|proxim\w*|vence\w*|prioridade|por dia|por banco|por mes|estatistica|projecao|previsao)\b/.test(q) && !q.includes("proximo mes"))
    return null;
  if (
    /\b(quanto|quais|qual|onde|liste|mostr\w+|tenho|como|ver|meus?|minhas?|falt\w+|compare|ainda|gastei|sobrou|economizei|saldo|agenda|orcamento|tarefas|objetivos|metas|despesas|gastos|extrato|compromissos|contas)\b/.test(
      q,
    ) === false &&
    !follow
  )
    return null;
  const prev = follow && previous.kind === kind ? previous : undefined;
  const inheritRange = follow && previous.kind === "expense" && ["ranking", "budget", "compare"].includes(kind);
  const query: Question = {
    ...blank,
    ...(inheritRange ? { from: previous.from, to: previous.to } : {}),
    ...prev,
    kind,
    ...range,
    account: bank || prev?.account || "",
    largest: /\b(maior|maiores)\b/.test(q) || !!prev?.largest,
  };
  if (category) {
    query.category = category;
    query.search = "";
  }
  if (/\b(agenda|tasks|goals|cards)\b/.test(kind)) {
    query.status = /concluid|finalizad/.test(q) ? "done" : /todas|todos/.test(q) ? "all" : "open";
    if (kind === "goals" || kind === "cards") query.status = "all";
    if (kind === "agenda" && /\b(reunioes|reuniao)\b/.test(q)) query.category = "meeting";
    if (kind === "agenda" && /\blembretes?\b/.test(q)) query.category = "reminder";
    if (kind === "cards") query.search = bank;
    if (kind === "goals" && /\b(meta|objetivo) (?:d[aoe]|para) /.test(q)) return null;
    if (/\b(sobre|chamad[ao]|de nome|com o cliente|da meta|do objetivo|da reuniao)\b/.test(q)) return null;
    if (kind === "agenda" && !query.from && !query.to && query.status === "open") query.from = today;
    return query;
  }
  const term = q.match(/\b(?:com|gastei de) (.+?)(?= (?:em |n[ao] |hoje|ontem|este |esse |mes |neste |nesse |de janeiro|de fevereiro)|$)/)?.[1];
  if (!category && term && kind === "expense" && term.length < 60) {
    query.search = term;
    query.category = "";
    return query;
  }
  if (!category && !bank && /\b(com|no banco|na conta|da conta|na categoria|do banco|em) [a-z]/.test(q) && !range && !q.includes("em aberto")) return null;
  if (!category && /\b(com|na categoria|de categoria)\s/.test(q) && !comparison) return null;
  if (!bank && /\b(no banco|na conta|da conta|do banco)\b/.test(q)) return null;
  if (!range && !follow && !category && !bank && ["expense", "income", "balance", "all"].includes(kind)) return null;
  if (["expense", "income", "all", "balance", "payable", "receivable"].includes(kind)) {
    let rest = q;
    for (const word of [bank, category, ...months]) if (word) rest = ` ${rest} `.replace(` ${normalize(word)} `, " ");
    rest = rest
      .replace(/\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d\d-\d\d|\b\d{4}\b/g, "")
      .replace(
        /\b(e|o|a|os|as|no|na|em|de|do|da|com|gostaria|quero|saber|quanto|eu|gastei|gastos?|despesas?|receitas?|entradas?|saidas?|saldo|qual|quais|foi|foram|meu|minha|minhas|meus|mes|ano|passado|anterior|atual|este|esse|neste|nesse|hoje|ontem|anteontem|amanha|dia|total|por|favor|mostre|me|detalhe|detalhes|liste|maior|maiores|extrato|lancamentos?|movimentacoes|contas?|banco|pagar|receber|aberto|pendentes?|categoria|proximo|tenho|para)\b/g,
        "",
      )
      .trim();
    if (rest) return null;
  }
  return query;
}
