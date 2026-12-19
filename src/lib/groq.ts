import "server-only";

export async function askGroq(prompt: string) {
  const key = process.env.GROQ_API_KEY?.trim();
  const model = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
  if (!key || key.includes(":web:")) throw new Error("Verifique a chave da Groq no servidor.");
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }] }),
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Groq indisponível (${response.status}).`);
  const text = (await response.json()).choices?.[0]?.message?.content;
  if (typeof text !== "string") throw new Error("Resposta inválida da Groq.");
  return text;
}
