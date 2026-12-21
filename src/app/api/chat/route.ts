import { behavior, focuses, tones } from "@/features/configuracoes/profile";
import { askGroq } from "@/server/ai/groq";
import { checkApp } from "@/server/security/appCheck";

const limits = new Map<string, number>();
const fail = (status: number) => Response.json({ error: true }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (request.headers.get("sec-fetch-site") === "cross-site" || request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return fail(403);
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!key || !token) return fail(401);
  if (Number(request.headers.get("content-length")) > 48000) return fail(413);
  const body = await request.text();
  if (body.length > 32000) return fail(413);
  let messages: unknown;
  let style = "";
  let language = "pt-BR";
  try {
    const input = JSON.parse(body);
    messages = input?.messages;
    const pref = behavior.parse(input?.behavior ?? {});
    style =
      "Estilo de resposta: " +
      tones[pref.tone] +
      ". " +
      (pref.focus === "custom" ? "" : `Foco quando pertinente: ${focuses[pref.focus]}. `) +
      "Priorize a pergunta explícita. Não faça suposições sobre valores.";
    if (input?.language === "en" || input?.language === "es") language = input.language;
  } catch {
    return fail(400);
  }
  if (
    !Array.isArray(messages) ||
    !messages.length ||
    messages.length > 5 ||
    messages.length % 2 === 0 ||
    messages.some(
      (m, i) => m?.role !== (i % 2 ? "assistant" : "user") || typeof m.content !== "string" || !m.content.trim() || m.content.length > (i % 2 ? 3000 : 6000),
    )
  )
    return fail(400);
  const attestation = await checkApp(request);
  if (attestation.blocked) return attestation.blocked;
  try {
    const auth = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { ...attestation.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!auth.ok) return fail(auth.status === 400 ? 401 : 503);
    const user = (await auth.json()).users?.[0];
    if (!user?.localId || user.disabled) return fail(401);
    const now = Date.now();
    for (const [id, end] of limits) if (end <= now) limits.delete(id);
    if (limits.has(user.localId)) return fail(429);
    limits.set(user.localId, now + 3000);
    return Response.json(
      await askGroq(
        messages.map(({ role, content }) => ({ role, content })),
        language,
        style,
      ),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return fail(503);
  }
}
