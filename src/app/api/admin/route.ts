import { createHash } from "node:crypto";
import { checkApp } from "@/server/security/appCheck";

export async function GET(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const deny = (status: number) => new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
  if (!token || !key) return deny(401);
  const check = await checkApp(request);
  if (check.blocked) return check.blocked;
  try {
    const result = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { ...check.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!result.ok) return deny(401);
    const user = (await result.json()).users?.[0];
    if (
      !user?.localId ||
      user.disabled ||
      user.emailVerified !== true ||
      !user.email ||
      createHash("sha256").update(user.email.toLowerCase()).digest("hex") !== "fd7cbfbf3b4bb771db7b0cc467aff7c76ed779ee7db4b089097973d665cd4a25"
    )
      return deny(403);
    return Response.json({ uid: user.localId }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return deny(503);
  }
}
