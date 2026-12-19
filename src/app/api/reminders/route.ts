import { createHash } from "node:crypto";

const attempts = new Map<string, number>();
const fail = (status: number) => Response.json({ ok: false }, { status });
export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return fail(401);
  const api = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.REMINDER_FROM?.trim();
  if (!api || !key || !from) return fail(503);
  if (Number(request.headers.get("content-length")) > 4096) return fail(413);
  const data = await request.json().catch(() => null);
  if (typeof data?.title !== "string" || !data.title.trim() || data.title.length > 150 || typeof data.at !== "string") return fail(400);
  const now = Date.now(),
    when = Date.parse(data.at);
  if (!Number.isFinite(when) || when <= now || when - now > 30 * 86400000) return fail(400);
  try {
    const auth = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(api), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!auth.ok) return fail(401);
    const user = (await auth.json()).users?.[0];
    if (!user?.localId || user.disabled) return fail(401);
    if (!user.emailVerified || !user.email) return fail(403);
    for (const [uid, until] of attempts) if (until <= now) attempts.delete(uid);
    if (attempts.has(user.localId)) return fail(429);
    attempts.set(user.localId, now + 5000);
    const title = data.title.trim();
    const subject = data.lang === "en" ? "Axion reminder" : data.lang === "es" ? "Recordatorio de Axion" : "Lembrete do Axion";
    const payload = JSON.stringify({ from, to: [user.email], subject, text: subject + "\n\n" + title, scheduled_at: new Date(when).toISOString() });
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, "Idempotency-Key": createHash("sha256").update(payload).digest("hex") },
      body: payload,
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok || !(await response.json()).id) return fail(502);
    return Response.json({ ok: true });
  } catch {
    return fail(502);
  }
}
