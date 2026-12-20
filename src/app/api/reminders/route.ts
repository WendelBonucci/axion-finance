import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Entry } from "@/features/financeiro/domain/ledger";
import { marker, recordId } from "@/lib/firebase/records";
import { type EmailContent, reminderEmail, verificationEmail } from "@/server/email/template";
import { checkApp } from "@/server/security/appCheck";

const attempts = new Map<string, number>();
const fail = (status: number) => Response.json({ ok: false }, { status });
const success = (data: Record<string, unknown> = {}) => Response.json({ ok: true, ...data }, { headers: { "Cache-Control": "no-store" } });
function same(a: unknown, b: string) {
  if (typeof a !== "string" || a.length !== b.length) return false;
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site" || request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return fail(403);
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return fail(401);
  const api = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.REMINDER_FROM?.trim();
  if (!api || !project || !key || !from) return fail(503);
  if (Number(request.headers.get("content-length")) > 4096) return fail(413);
  const attestation = await checkApp(request);
  if (attestation.blocked) return attestation.blocked;
  const body = await request.text();
  if (body.length > 4096) return fail(413);
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(body);
  } catch {
    return fail(400);
  }
  if (!data || typeof data.email !== "string" || !z.email().safeParse(data.email).success) return fail(400);
  const email = data.email.toLowerCase(),
    now = Date.now();
  try {
    const auth = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(api)}`, {
      method: "POST",
      headers: { ...attestation.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!auth.ok) return fail(401);
    const user = (await auth.json()).users?.[0];
    if (!user?.localId || user.disabled) return fail(401);
    if (!user.emailVerified || !user.email) return fail(403);
    const uid = user.localId;
    const own = user.email.toLowerCase() === email;
    const sign = (...parts: unknown[]) =>
      createHmac("sha256", key)
        .update(JSON.stringify(["axion-email-v1", uid, email, ...parts]))
        .digest("hex");
    const proof = sign("verified");
    const lang = data.lang === "en" ? 1 : data.lang === "es" ? 2 : 0;
    for (const [id, expires] of attempts) if (expires <= now) attempts.delete(id);
    async function deliver(content: EmailContent, scheduled_at?: string) {
      const payload = JSON.stringify({ from, to: [email], ...content, scheduled_at });
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, "Idempotency-Key": createHash("sha256").update(payload).digest("hex") },
        body: payload,
        signal: AbortSignal.timeout(12000),
      });
      return res.ok && !!(await res.json()).id;
    }
    if (data.action === "verify") {
      if (attempts.has(`verify:${uid}`)) return fail(429);
      attempts.set(`verify:${uid}`, now + 2000);
      if (!own) {
        if (
          typeof data.expires !== "number" ||
          data.expires < now ||
          typeof data.code !== "string" ||
          !/^\d{8}$/.test(data.code) ||
          !same(data.challenge, sign("code", data.expires, data.code))
        )
          return fail(422);
      }
      return success({ proof });
    }
    if (data.action === "code") {
      if (own) return success({ proof });
      if (attempts.has(`code:${uid}`) || attempts.has(`email:${email}`)) return fail(429);
      attempts.set(`code:${uid}`, now + 60000);
      attempts.set(`email:${email}`, now + 60000);
      const code = String(randomInt(10000000, 100000000)),
        expires = now + 600000;
      if (!(await deliver(verificationEmail(lang, code)))) return fail(502);
      return success({ expires, challenge: sign("code", expires, code) });
    }
    if (
      data.action !== "schedule" ||
      typeof data.billId !== "string" ||
      typeof data.at !== "string" ||
      typeof data.title !== "string" ||
      !data.title.trim() ||
      data.title.length > 150
    )
      return fail(400);
    if (!own && !same(data.proof, proof)) return fail(403);
    const when = Date.parse(data.at);
    if (!Number.isFinite(when) || when <= now || when - now > 30 * 86400000) return fail(400);
    if (attempts.has(uid)) return fail(429);
    const root = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`;
    const read = (path: string) =>
      fetch(`${root}/${path}`, { headers: { ...attestation.headers, Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    const version = await read(`axion/${marker}`);
    let bill: Pick<Entry, "due"> | undefined;
    if (version.ok) {
      if ((await version.json()).fields?.state?.stringValue !== "ready") return fail(409);
      const result = await read(`bills/${encodeURIComponent(recordId(data.billId))}`);
      if (!result.ok) return fail(409);
      const item = (await result.json()).fields?.item?.mapValue?.fields;
      if (item?.id?.stringValue !== data.billId || !(Number(item.cents?.integerValue) < 0) || item.settled?.booleanValue) return fail(409);
      bill = { due: item.due?.stringValue };
    } else if (version.status === 404) {
      const ledger = await read("axion/valtrenza-ledger-v1");
      if (!ledger.ok) return fail(409);
      const stored = JSON.parse((await ledger.json()).fields.value.stringValue);
      const rows: Entry[] = Array.isArray(stored) ? stored : stored.entries;
      bill = rows.find((e) => e.id === data.billId && e.due && e.cents < 0 && !e.settled);
    } else return fail(409);
    if (!bill?.due) return fail(409);
    attempts.set(uid, now + 5000);
    return (await deliver(reminderEmail(lang, data.title.trim(), bill.due), new Date(when).toISOString())) ? success() : fail(502);
  } catch {
    return fail(502);
  }
}
