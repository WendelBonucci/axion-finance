import { createHash } from "node:crypto";
import { z } from "zod";
import { checkApp } from "../../../server/security/appCheck";

const categories = { problem: "Problema", suggestion: "Sugestão", ticket: "Chamado" };
const schema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(["problem", "suggestion", "ticket"]),
  subject: z
    .string()
    .trim()
    .min(3)
    .max(100)
    .regex(/^[^\r\n]+$/),
  message: z.string().trim().min(10).max(2000),
});
const attempts = new Map<string, number>();
const respond = (status: number, ticket?: string) => Response.json({ ticket }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site" || request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return respond(403);
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return respond(401);
  const api = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.REMINDER_FROM?.trim();
  const to = z.email().safeParse(process.env.SUPPORT_TO?.trim()).data;
  if (!api || !key || !from || !to) return respond(503);
  if (Number(request.headers.get("content-length")) > 12000) return respond(413);
  const body = await request.text();
  if (body.length > 12000) return respond(413);
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return respond(400);
  }
  const data = schema.safeParse(input);
  if (!data.success) return respond(400);
  const attestation = await checkApp(request);
  if (attestation.blocked) return attestation.blocked;
  try {
    const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(api)}`, {
      method: "POST",
      headers: { ...attestation.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!lookup.ok) return respond(lookup.status === 400 ? 401 : 503);
    const account = (await lookup.json()).users?.[0];
    if (!account?.localId || account.disabled) return respond(401);
    const email = z.email().safeParse(account.email).data;
    if (!email || !account.emailVerified) return respond(403);
    const now = Date.now();
    for (const [uid, expiry] of attempts) if (expiry <= now) attempts.delete(uid);
    if (attempts.has(account.localId)) return respond(429);
    attempts.set(account.localId, now + 30000);
    const { kind, id, subject, message } = data.data;
    const hash = createHash("sha256")
      .update(JSON.stringify([account.localId, id, kind, subject, message]))
      .digest("hex");
    const ticket = "AX-" + hash.slice(0, 12).toUpperCase();
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, "Idempotency-Key": "support-" + hash },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject: `[Axion] [${ticket}] ${categories[kind]} — ${subject}`,
        text: `Protocolo ${ticket}\n${categories[kind]} · ${subject}\nContato: ${email}\n\n${message}`,
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!result.ok || !z.uuid().safeParse((await result.json()).id).success) return respond(502);
    return respond(200, ticket);
  } catch {
    return respond(502);
  }
}
