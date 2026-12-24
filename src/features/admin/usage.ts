export const pages = [
  "home",
  "financeiro",
  "minhas-contas",
  "contas",
  "cartoes",
  "assinaturas",
  "orcamento",
  "calendario",
  "patrimonio",
  "relatorios",
  "tarefas",
  "agenda",
  "objetivos",
  "notas",
  "conquistas",
  "cambio",
  "configuracoes",
] as const;
export const names = [
  "Visão geral",
  "Financeiro",
  "Minhas contas",
  "Contas a pagar",
  "Cartões",
  "Assinaturas",
  "Orçamento",
  "Calendário financeiro",
  "Patrimônio",
  "Relatórios",
  "Atividades",
  "Agenda",
  "Objetivos",
  "Notas",
  "Conquistas",
  "Câmbio",
  "Configurações",
];
export const day = (time: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Fortaleza" }).format(time);
export type Visit = { uid: string; date: string; last: number; views: Record<string, number>; minutes: number; sessions: number };
export function summarize(rows: Visit[], now: number) {
  const today = day(now);
  const since = (n: number) => day(now - (n - 1) * 86400000);
  const month = rows.filter((r) => r.date >= since(30) && r.date <= today);
  const active = (n: number) => new Set(month.filter((r) => r.date >= since(n)).map((r) => r.uid));
  const week = active(7);
  const previous = new Set(month.filter((r) => r.date >= since(14) && r.date < since(7)).map((r) => r.uid));
  const latest = new Map<string, number>();
  for (const r of month) latest.set(r.uid, Math.max(latest.get(r.uid) ?? 0, r.last));
  const users = Array.from(latest, ([uid, last]) => ({ uid, last })).sort((a, b) => b.last - a.last);
  const sessions = month.reduce((sum, r) => sum + r.sessions, 0);
  return {
    users,
    online: users.filter((r) => r.last >= now - 300000).length,
    today: active(1).size,
    week: week.size,
    month: users.length,
    retention: previous.size ? Math.round(([...previous].filter((id) => week.has(id)).length * 100) / previous.size) : null,
    average: sessions ? Math.round(month.reduce((sum, r) => sum + r.minutes, 0) / sessions) : null,
    ranking: pages
      .map((key, i) => ({ name: names[i], views: month.reduce((sum, r) => sum + (typeof r.views[key] === "number" ? r.views[key] : 0), 0) }))
      .filter((r) => r.views > 0)
      .sort((a, b) => b.views - a.views),
  };
}
