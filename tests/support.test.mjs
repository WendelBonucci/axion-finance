import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const hooks = registerHooks({
  resolve(path, ctx, next) {
    return next(path.endsWith("/security/appCheck") ? path + ".ts" : path, ctx);
  },
});
const { POST } = await import("../src/app/api/support/route.ts");
hooks.deregister();
Object.assign(process.env, {
  APP_CHECK_ENFORCE: "false",
  NEXT_PUBLIC_FIREBASE_API_KEY: "test",
  RESEND_API_KEY: "test",
  REMINDER_FROM: "axion@example.org",
  SUPPORT_TO: "admin@example.org",
});
const form = { id: crypto.randomUUID(), kind: "ticket", subject: "Teste de envio", message: "Mensagem de teste" };
function send(data = form, auth = "Bearer test") {
  return POST(
    new Request("https://example.org/api/support", {
      method: "POST",
      headers: { authorization: auth, "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
}
test("Suporte rejeita campos inválidos, injeção e troca de destinatário antes do envio", async () => {
  assert.equal((await send(form, "")).status, 401);
  for (const extra of [{ message: " " }, { message: "a".repeat(2001) }, { subject: "abc\ncc: another" }, { kind: "evil" }, { to: "other@example.org" }])
    assert.equal((await send({ ...form, ...extra })).status, 400);
});
test("Apenas contas verificadas podem enviar mensagens para a caixa configurada", async (t) => {
  let verified = false;
  let uid = "test";
  let sent = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.startsWith("https://identitytoolkit.googleapis.com/"))
      return Response.json({ users: [{ localId: uid, email: "user@example.org", emailVerified: verified }] });
    assert.equal(url, "https://api.resend.com/emails");
    const body = JSON.parse(init.body);
    assert.deepEqual(body.to, ["admin@example.org"]);
    assert.equal(body.reply_to, "user@example.org");
    assert.match(body.subject, /AX-[A-F0-9]{12}/);
    assert.ok(body.text.includes(form.message));
    assert.ok(init.headers["Idempotency-Key"]);
    sent++;
    return uid === "fail" ? new Response(null, { status: 500 }) : Response.json({ id: crypto.randomUUID() });
  });
  assert.equal((await send()).status, 403);
  assert.equal(sent, 0);
  verified = true;
  for (const kind of ["problem", "suggestion", "ticket"]) {
    uid = kind;
    const result = await send({ ...form, kind });
    assert.equal(result.status, 200);
    assert.match((await result.json()).ticket, /^AX-[A-F0-9]{12}$/);
    assert.equal((await send()).status, 429);
  }
  assert.equal(sent, 3);
  uid = "fail";
  assert.equal((await send()).status, 502);
});
