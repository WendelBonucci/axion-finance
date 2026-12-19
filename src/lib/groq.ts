import "server-only";

export async function askGroq(messages: { role: "user" | "assistant"; content: string }[]) {
  const key = process.env.GROQ_API_KEY?.trim();
  const model = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
  if (!key || key.includes(":web:")) throw new Error("Verifique a chave da Groq no servidor.");
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      max_completion_tokens: 1600,
      messages: [
        {
          role: "system",
          content:
            "Você é o assistente do Axion. Responda em português brasileiro, de forma breve e em texto simples. Ajude com orçamento, contas, câmbio e tarefas. Não tem acesso aos dados do usuário e não executa ações. Nunca peça senhas ou dados bancários. Para lançar receitas e despesas, oriente a abrir Financeiro e Novo lançamento. Visão geral é somente leitura.",
        },
        ...messages,
      ],
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Groq indisponível (${response.status}).`);
  const text = (await response.json()).choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("Resposta inválida da Groq.");
  return text;
}
