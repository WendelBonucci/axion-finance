import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";
import { checkApp } from "../src/server/security/appCheck.ts";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const app = "1:123:web:test";
const encode = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
function token(extra = {}) {
  const payload = { iss: "https://firebaseappcheck.googleapis.com/123", aud: ["projects/123"], sub: app, exp: Math.floor(Date.now() / 1000) + 600, ...extra };
  const input = [encode({ typ: "JWT", alg: "RS256", kid: "test" }), encode(payload)].join(".");
  return [input, sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")].join(".");
}
const run = (value) => checkApp(new Request("https://example.org/api/chat", { headers: { "X-Firebase-AppCheck": value } }));
process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = "123";
process.env.NEXT_PUBLIC_FIREBASE_APP_ID = app;
test("Monitoramento preserva acesso sem encaminhar tokens inválidos", async () => {
  process.env.APP_CHECK_ENFORCE = "false";
  for (const value of ["", "invalid"]) {
    assert.deepEqual(await run(value), { blocked: null, headers: {} });
  }
});
test("Bloqueio exige token válido e trata falha do provedor", async (t) => {
  process.env.APP_CHECK_ENFORCE = "true";
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  const good = token();
  assert.equal((await run(good)).blocked.status, 503);
  fetchMock.mock.mockImplementation(async () => Response.json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "test" }] }));
  assert.deepEqual(await run(good), { blocked: null, headers: { "X-Firebase-AppCheck": good } });
  for (const value of [
    "",
    "invalid",
    token({ exp: 1 }),
    token({ sub: "another" }),
    token({ aud: ["projects/999"] }),
    token({ iss: "wrong" }),
    `${good.slice(0, -6)}abc`,
  ]) {
    assert.equal((await run(value)).blocked.status, 403);
  }
  assert.equal(fetchMock.mock.callCount(), 2);
});
