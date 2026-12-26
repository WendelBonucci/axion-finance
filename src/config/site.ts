const officialUrl = "https://www.axionfinance.ia.br/";
export const site = new URL(
  process.env.VERCEL_ENV === "production" ? officialUrl : process.env.SITE_URL || officialUrl,
);
export const title = "Axion Finance | Controle financeiro e tarefas pessoais";
export const description =
  "Organize suas finanças pessoais com o Axion. Consulte saldos por banco, acompanhe gastos, contas a pagar e a receber e planeje tarefas com o assistente Steve.";
