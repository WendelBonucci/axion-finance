import assert from "node:assert/strict";
import test from "node:test";
import { deleteApp, initializeApp } from "firebase/app";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDocsFromServer,
  getFirestore,
  increment,
  serverTimestamp,
  setDoc,
  setLogLevel,
} from "firebase/firestore";

setLogLevel("silent");
test("Somente titular verificado pode consultar uso", async (t) => {
  const owner = process.env.TEST_OWNER_EMAIL;
  assert.ok(owner);
  function client(email, verified, uid) {
    const app = initializeApp({ projectId: "demo-axion" }, uid);
    t.after(() => deleteApp(app));
    const db = getFirestore(app);
    connectFirestoreEmulator(db, "127.0.0.1", 8787, { mockUserToken: { sub: uid, email, email_verified: verified } });
    return collection(db, "usageDays");
  }
  const user = client("user@example.com", true, "one");
  const admin = client(owner, true, "owner");
  const fake = client(owner, false, "no");
  const data = { uid: "one", date: "2026-12-24", last: serverTimestamp(), views: { home: increment(1) }, minutes: increment(0), sessions: increment(1) };
  const row = doc(user, "one_2026-12-24");
  await setDoc(row, data, { merge: true });
  await setDoc(row, data, { merge: true });
  const denied = (e) => e.code === "permission-denied";
  await assert.rejects(setDoc(doc(user, "owner_2026-12-24"), { ...data, uid: "owner" }), denied);
  await assert.rejects(getDocsFromServer(user), denied);
  await assert.rejects(getDocsFromServer(fake), denied);
  assert.ok((await getDocsFromServer(admin)).size > 0);
});
