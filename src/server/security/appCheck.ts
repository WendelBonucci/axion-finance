import { createPublicKey, type JsonWebKey, verify } from "node:crypto";

type PublicKey = JsonWebKey & { kid: string };
let cached: { expires: number; keys: PublicKey[] } | undefined;
let pending: Promise<PublicKey[]> | undefined;

async function refresh() {
  const response = await fetch("https://firebaseappcheck.googleapis.com/v1/jwks", { cache: "no-store", signal: AbortSignal.timeout(3500) });
  if (!response.ok) throw Error("App Check JWKS");
  const { keys } = await response.json();
  if (!Array.isArray(keys) || !keys.length) throw Error("App Check JWKS");
  cached = { keys, expires: Date.now() + 3600000 };
  return cached.keys;
}

async function publicKeys() {
  if (cached && Date.now() < cached.expires) return cached.keys;
  pending ??= refresh().finally(() => {
    pending = undefined;
  });
  return pending;
}

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
async function validate(token: string) {
  if (!token) return "missing";
  if (token.length > 8192 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return "invalid";
  const [header, payload, signature] = token.split(".");
  const project = process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim();
  const app = process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim();
  if (!project || !app) return "unavailable";
  let kid: string;
  try {
    const h = decode(header);
    const data = decode(payload);
    if (h.alg !== "RS256" || h.typ !== "JWT" || typeof h.kid !== "string" || h.crit) return "invalid";
    kid = h.kid;
    const now = Date.now() / 1000;
    const audience = Array.isArray(data.aud) ? data.aud : [data.aud];
    if (
      data.iss !== `https://firebaseappcheck.googleapis.com/${project}` ||
      data.sub !== app ||
      !audience.includes(`projects/${project}`) ||
      !Number.isSafeInteger(data.exp) ||
      data.exp <= now ||
      (data.nbf !== undefined && (!Number.isSafeInteger(data.nbf) || data.nbf > now))
    )
      return "invalid";
  } catch {
    return "invalid";
  }
  try {
    const jwk = (await publicKeys()).find((k) => k.kid === kid && k.kty === "RSA");
    if (!jwk) return "invalid";
    const key = createPublicKey({ key: jwk, format: "jwk" });
    return verify("RSA-SHA256", Buffer.from(`${header}.${payload}`), key, Buffer.from(signature, "base64url")) ? "valid" : "invalid";
  } catch {
    return "unavailable";
  }
}

export async function checkApp(request: Request) {
  const enforce = process.env.APP_CHECK_ENFORCE === "true";
  const token = request.headers.get("X-Firebase-AppCheck") ?? "";
  const status = await validate(token);
  if (status !== "valid" && (enforce || process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY)) {
    console.warn("App Check", new URL(request.url).pathname, status);
  }
  if (enforce && status !== "valid")
    return {
      blocked: Response.json(
        { error: true },
        { status: status === "unavailable" ? 503 : 403, headers: { "Cache-Control": "no-store", "X-Axion-App-Check": "failed" } },
      ),
      headers: {} as Record<string, string>,
    };
  const headers: Record<string, string> = {};
  if (status === "valid") headers["X-Firebase-AppCheck"] = token;
  return { blocked: null, headers };
}
